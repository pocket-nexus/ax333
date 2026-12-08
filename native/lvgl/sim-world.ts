// bun:ffi EvalSimWorld for C + LVGL apps: the same interface the PocketJS WASM
// sim-runner gives the graders (frame/tick/render/getTree/getLayoutOf/op counts).
//
// Every boot loads a private copy of app.dylib so each world starts from fresh
// static state (LVGL globals, the app's globals), like a fresh WASM core.

import { CString, dlopen, FFIType, ptr } from "bun:ffi";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { EvalSimWorld } from "../../lib/sim-runner.ts";

const SYMBOLS = {
  sim_boot: { args: [FFIType.i32, FFIType.i32], returns: FFIType.i32 },
  sim_dispose: { args: [], returns: FFIType.void },
  sim_frame: { args: [FFIType.u32, FFIType.i32, FFIType.ptr], returns: FFIType.void },
  sim_render_rgba: { args: [FFIType.ptr], returns: FFIType.void },
  sim_ops: { args: [FFIType.ptr], returns: FFIType.void },
  sim_reset_ops: { args: [], returns: FFIType.void },
  sim_tree_json: { args: [], returns: FFIType.ptr },
  sim_layout_of: { args: [FFIType.i32, FFIType.ptr], returns: FFIType.i32 },
} as const;

let seq = 0;

export interface BootLvglOptions {
  dylibPath: string;
  viewport?: { width: number; height: number; rasterDensity?: number };
}

export async function bootLvglApp(opts: BootLvglOptions): Promise<EvalSimWorld> {
  const width = opts.viewport?.width ?? 320;
  const height = opts.viewport?.height ?? 480;
  const dir = join(tmpdir(), "ax333-lvgl-worlds");
  mkdirSync(dir, { recursive: true });
  const copy = join(dir, `world-${process.pid}-${Date.now()}-${seq++}.dylib`);
  copyFileSync(opts.dylibPath, copy);
  const lib = dlopen(copy, SYMBOLS);
  const s = lib.symbols;

  const rc = s.sim_boot(width, height);
  if (rc !== 0) {
    lib.close();
    rmSync(copy, { force: true });
    throw new Error(`LVGL sim_boot failed (${rc})`);
  }

  const touchBuf = new Uint32Array(8);
  const opsBuf = new Uint32Array(4);
  const layoutBuf = new Float32Array(4);
  const rgba = new Uint8Array(width * height * 4);
  let disposed = false;

  const frame = (buttons: number, _analog?: number, touches?: readonly number[]) => {
    const n = touches ? Math.min(touches.length, touchBuf.length) : 0;
    for (let i = 0; i < n; i++) touchBuf[i] = touches![i]! >>> 0;
    s.sim_frame(buttons >>> 0, n, ptr(touchBuf));
  };

  return {
    frame,
    tick: () => {},
    render: () => {
      s.sim_render_rgba(ptr(rgba));
      return new Uint8Array(rgba);
    },
    ticksPerFrame: 1,
    hz: 60,
    getTree: () => {
      // Parity with the PocketJS sim: a DevTools getTree round-trip costs one frame.
      frame(0);
      const p = s.sim_tree_json();
      if (!p) return null;
      return JSON.parse(new CString(p).toString());
    },
    getLayoutOf: (nodeId: number) => {
      const ok = s.sim_layout_of(nodeId, ptr(layoutBuf));
      if (!ok) return null;
      return [layoutBuf[0]!, layoutBuf[1]!, layoutBuf[2]!, layoutBuf[3]!] as const;
    },
    getOpCounts: () => {
      s.sim_ops(ptr(opsBuf));
      const total = opsBuf[0]!;
      const animate = opsBuf[1]!;
      // sumOps() adds every key, so split the total instead of double counting.
      const out: Record<string, number> = {};
      if (total - animate > 0) out.ui = total - animate;
      if (animate > 0) out.animate = animate;
      return out;
    },
    resetOpCounts: () => s.sim_reset_ops(),
    dispose: () => {
      if (disposed) return;
      disposed = true;
      try {
        s.sim_dispose();
      } finally {
        lib.close();
        rmSync(copy, { force: true });
      }
    },
  };
}
