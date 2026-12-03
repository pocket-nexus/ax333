// Isolated deterministic PocketJS sim runner for eval bundles.
//
// Identical host contract to programs/sim/sim.ts (same wasm core, HostOps,
// touch hit facts, virtual clock, DevTools getTree, and RGBA framebuffer),
// except it loads any arbitrary (jsPath, pakPath) pair without touching the
// repository's dist/ directory.

import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  __packTouch,
  createTouchHitFacts,
  createWasmUi,
  fnv1a,
  normalizeHz,
  TICKS_PER_SECOND,
  treeHasText,
  unpack,
  type SimViewportOptions,
} from "@pocketjs/framework/bench-sdk";
import { POCKETJS_ROOT } from "./pocket-root.ts";

const REPO_ROOT = POCKETJS_ROOT;
const WASM_PATH = join(REPO_ROOT, "platforms/web/pocketjs.wasm");

let cachedWasmBytes: ArrayBuffer | null = null;

/** Spec prop ids of translateX and translateY (contracts/spec/spec.ts); translateY is +1. */
const TRANSLATE_X = 128;

export { treeHasText, fnv1a, __packTouch };

export interface EvalSimWorld {
  frame: (buttons: number, analog?: number, touches?: readonly number[]) => void;
  tick: () => void;
  render: () => Uint8Array;
  ticksPerFrame: number;
  hz: number;
  getTree: () => unknown;
  /** Parent-relative [x, y, w, h] box: the core's layout box plus the node's own
   *  translateX/Y, so summing it along an ancestor path gives screen position. */
  getLayoutOf: (nodeId: number) => readonly [number, number, number, number] | null;
  /** Number of HostOps calls recorded since last resetOpCounts(). */
  getOpCounts: () => Record<string, number>;
  resetOpCounts: () => void;
  dispose: () => void;
}

export interface BootBundleOptions {
  jsPath: string;
  pakPath?: string;
  hz?: number;
  viewport?: SimViewportOptions;
}

/**
 * Boot an arbitrary compiled PocketJS bundle on a fresh deterministic WASM
 * core. Tracks per-frame HostOps counts so the benchmark can measure runtime
 * tree-mutation overhead alongside agent authoring metrics.
 */
export async function bootBundle(opts: BootBundleOptions): Promise<EvalSimWorld> {
  if (!existsSync(WASM_PATH)) {
    const p = Bun.spawnSync([process.execPath, "tools/wasm.ts"], {
      cwd: REPO_ROOT,
      stdout: "inherit",
      stderr: "inherit",
    });
    if (p.exitCode !== 0 || !existsSync(WASM_PATH)) {
      throw new Error(`sim-runner: failed to build ${WASM_PATH}`);
    }
  }
  if (!existsSync(opts.jsPath)) {
    throw new Error(`sim-runner: bundle not found at ${opts.jsPath}`);
  }
  if (!cachedWasmBytes) {
    cachedWasmBytes = await Bun.file(WASM_PATH).arrayBuffer();
  }

  const viewport = opts.viewport ?? { width: 320, height: 480, rasterDensity: 2 };
  const hz = normalizeHz(opts.hz ?? 60);
  const wasm = await createWasmUi(cachedWasmBytes, viewport);
  const renderScale = viewport.renderScale ?? 1;

  // Instrument ops for runtime efficiency telemetry (transparent pass-through).
  const opCounts: Record<string, number> = {};
  // The core's layoutOf() is the settled layout box and leaves out transforms,
  // so a card dragged by translateX/Y would read as unmoved. Record each node's
  // translate as the app sets it: setProp, a jump batch (setPropBatch records
  // of f64 [id, prop, value]), or an animation's target. An animation cancelled
  // midway stays recorded at its target.
  const translates = new Map<number, [number, number]>();
  const noteTranslate = (id: unknown, prop: unknown, value: unknown) => {
    const axis = Number(prop) - TRANSLATE_X;
    if (axis !== 0 && axis !== 1) return;
    const t = translates.get(Number(id)) ?? [0, 0];
    t[axis] = Number(value) || 0;
    translates.set(Number(id), t);
  };
  const recordTranslates = (op: string, args: unknown[]) => {
    if (op === "setProp" || op === "animate") noteTranslate(args[0], args[1], args[2]);
    else if (op === "setPropBatch") {
      const buf = args[0] as ArrayBuffer | ArrayBufferView;
      const records = ArrayBuffer.isView(buf)
        ? new Float64Array(buf.buffer, buf.byteOffset, Math.floor(buf.byteLength / 8))
        : new Float64Array(buf);
      for (let i = 0; i + 2 < records.length; i += 3) noteTranslate(records[i], records[i + 1], records[i + 2]);
    }
  };
  const rawOps = wasm.ops as Record<string, unknown>;
  const instrumentedOps = new Proxy(rawOps, {
    get(target, prop, receiver) {
      const val = Reflect.get(target, prop, receiver);
      if (typeof val === "function" && typeof prop === "string") {
        return (...args: unknown[]) => {
          opCounts[prop] = (opCounts[prop] ?? 0) + 1;
          recordTranslates(prop, args);
          return (val as (...a: unknown[]) => unknown).apply(target, args);
        };
      }
      return val;
    },
  });

  const g = globalThis as Record<string, unknown>;
  const inbox: string[] = [];
  const outbox: string[] = [];
  g.ui = instrumentedOps;
  g.__pak =
    opts.pakPath && existsSync(opts.pakPath)
      ? await Bun.file(opts.pakPath).arrayBuffer()
      : undefined;
  g.frame = undefined;
  g.__simHz = hz;
  g.__pocketEffectTrace = undefined;
  g.__pocketEffectDriver = undefined;
  g.__pocketDevtoolsTransport = {
    send: (msg: string) => outbox.push(msg),
    recv: () => (inbox.length ? inbox.shift() : null),
  };

  if (g.__pak) {
    for (const blob of unpack(new Uint8Array(g.__pak as ArrayBuffer))) {
      if (blob.key === "ui:styles") wasm.ops.loadStyles(blob.data);
      else if (blob.key.startsWith("ui:font.")) wasm.ops.loadFontAtlas(blob.data);
    }
  }

  const code = await Bun.file(opts.jsPath).text();
  (0, eval)(code);

  const frameFn = g.frame as
    | ((
        b: number,
        a: number,
        t?: readonly number[],
        hits?: readonly number[],
        surfaces?: readonly number[],
        rightAnalog?: number,
        axes?: unknown,
        motion?: unknown,
        text?: unknown,
        pointer?: unknown,
        touchPositions?: readonly number[],
      ) => void)
    | undefined;
  if (typeof frameFn !== "function") {
    throw new Error(`sim-runner: bundle ${opts.jsPath} did not register globalThis.frame`);
  }

  const ticksPerFrame = TICKS_PER_SECOND / hz;
  const ANALOG_CENTER = 0x8080;
  const hitFacts = createTouchHitFacts((x, y) => {
    const id = wasm.ops.hitTestBounds(x, y);
    return id < 0 ? 0 : id;
  });

  const stepFrame = (buttons: number, analog = ANALOG_CENTER, touches?: readonly number[]) => {
    const facts = hitFacts(touches);
    const surfaces = touches ? new Array<number>(touches.length).fill(0) : undefined;
    frameFn(buttons, analog, touches, facts, surfaces, ANALOG_CENTER);
  };

  return {
    frame: stepFrame,
    tick: wasm.tick,
    render: () => wasm.renderScaled(renderScale),
    ticksPerFrame,
    hz,
    getTree: () => {
      outbox.length = 0;
      inbox.push(JSON.stringify({ t: "getTree" }));
      stepFrame(0);
      for (let t = 0; t < ticksPerFrame; t++) wasm.tick();
      for (const line of outbox) {
        const msg = JSON.parse(line) as { t: string; root?: unknown };
        if (msg.t === "tree") return msg.root;
      }
      return null;
    },
    getLayoutOf: (nodeId: number) => {
      const buf = wasm.ops.layoutOf(nodeId);
      if (!buf || buf.byteLength < 16) return null;
      const f = new Float32Array(buf);
      const [tx, ty] = translates.get(nodeId) ?? [0, 0];
      return [f[0]! + tx, f[1]! + ty, f[2]!, f[3]!] as const;
    },
    getOpCounts: () => ({ ...opCounts }),
    resetOpCounts: () => {
      for (const k of Object.keys(opCounts)) delete opCounts[k];
    },
    dispose() {
      g.frame = undefined;
      g.__pak = undefined;
      g.__pocketDevtoolsTransport = undefined;
    },
  };
}
