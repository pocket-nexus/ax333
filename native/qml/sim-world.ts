// bun:ffi EvalSimWorld for QML (Qt Quick) apps: the same interface the PocketJS
// WASM sim-runner and the C + LVGL sim give the graders.
//
// Qt allows one QGuiApplication per process, so the host library is loaded once
// and every boot creates a fresh QQmlEngine + QQuickView (a fresh QML world with
// its own singletons and module state). Several worlds may be alive at once.

import { CString, dlopen, FFIType, ptr } from "bun:ffi";
import { appendFileSync } from "node:fs";
import type { EvalSimWorld } from "../../lib/sim-runner.ts";
import { ensureQmlHost, QML_IMPORT_DIR } from "./build.ts";

const SYMBOLS = {
  qh_boot: { args: [FFIType.i32, FFIType.i32, FFIType.ptr, FFIType.ptr], returns: FFIType.i32 },
  qh_dispose: { args: [FFIType.i32], returns: FFIType.void },
  qh_frame: { args: [FFIType.i32, FFIType.u32, FFIType.i32, FFIType.ptr], returns: FFIType.void },
  qh_render_rgba: { args: [FFIType.i32, FFIType.ptr], returns: FFIType.void },
  qh_ops: { args: [FFIType.i32, FFIType.ptr], returns: FFIType.void },
  qh_reset_ops: { args: [FFIType.i32], returns: FFIType.void },
  qh_tree_json: { args: [FFIType.i32], returns: FFIType.ptr },
  qh_layout_of: { args: [FFIType.i32, FFIType.i32, FFIType.ptr], returns: FFIType.i32 },
  qh_take_log: { args: [], returns: FFIType.ptr },
  qh_qt_version: { args: [], returns: FFIType.ptr },
} as const;

type HostLib = ReturnType<typeof dlopen<typeof SYMBOLS>>;
let hostLib: HostLib | null = null;

async function host(): Promise<HostLib> {
  if (hostLib) return hostLib;
  const path = await ensureQmlHost();
  hostLib = dlopen(path, SYMBOLS);
  return hostLib;
}

function cstr(s: string): Uint8Array {
  return new TextEncoder().encode(`${s}\0`);
}

/** Returns and clears the host's captured Qt / QML log. */
export async function takeQmlLog(): Promise<string> {
  const s = (await host()).symbols;
  const p = s.qh_take_log();
  return p ? new CString(p).toString() : "";
}

export interface QmlWorld extends EvalSimWorld {
  /** Returns and clears the captured Qt / QML log (errors, warnings, console.*). */
  takeLog: () => string;
}

export interface BootQmlOptions {
  /** Path to the app's main.qml. */
  mainPath: string;
  viewport?: { width: number; height: number; rasterDensity?: number };
}

export async function bootQmlApp(opts: BootQmlOptions): Promise<QmlWorld> {
  const width = opts.viewport?.width ?? 320;
  const height = opts.viewport?.height ?? 480;
  const lib = await host();
  const s = lib.symbols;
  const file = cstr(opts.mainPath);
  const imports = cstr(QML_IMPORT_DIR);
  const handle = s.qh_boot(width, height, ptr(file), ptr(imports));
  const takeLog = () => {
    const p = s.qh_take_log();
    return p ? new CString(p).toString() : "";
  };
  if (handle <= 0) {
    throw new Error(`QML app failed to load:\n${takeLog().trim()}`);
  }

  const touchBuf = new Uint32Array(10);
  const opsBuf = new Uint32Array(4);
  const layoutBuf = new Float32Array(4);
  const rgba = new Uint8Array(width * height * 4);
  let disposed = false;

  const trace = process.env.AX333_QML_TRACE;
  let traceFrame = 0;
  const frame = (buttons: number, _analog?: number, touches?: readonly number[]) => {
    const n = touches ? Math.min(touches.length, touchBuf.length) : 0;
    for (let i = 0; i < n; i++) touchBuf[i] = touches![i]! >>> 0;
    s.qh_frame(handle, buttons >>> 0, n, ptr(touchBuf));
    if (trace) {
      // Debug aid: per-frame UI-tree digest for determinism investigations.
      const p = s.qh_tree_json(handle);
      const json = p ? new CString(p).toString() : "";
      appendFileSync(
        trace,
        `${handle} ${traceFrame++} b=${buttons} t=${n ? Array.from(touchBuf.slice(0, n)).join(",") : "-"} ${Bun.hash(json).toString(16)} ${json.length}\n${process.env.AX333_QML_TRACE_TREE ? json + "\n" : ""}`,
      );
      // AX333_QML_TRACE_LOG=1 also drains the app's console/warning log into the trace.
      if (process.env.AX333_QML_TRACE_LOG) {
        const lp = s.qh_take_log();
        const log = lp ? new CString(lp).toString() : "";
        if (log) appendFileSync(trace, log.endsWith("\n") ? log : log + "\n");
      }
    }
  };

  return {
    frame,
    tick: () => {},
    render: () => {
      s.qh_render_rgba(handle, ptr(rgba));
      return new Uint8Array(rgba);
    },
    ticksPerFrame: 1,
    hz: 60,
    getTree: () => {
      // Parity with the PocketJS sim: a DevTools getTree round-trip costs one frame.
      frame(0);
      const p = s.qh_tree_json(handle);
      if (!p) return null;
      return JSON.parse(new CString(p).toString());
    },
    getLayoutOf: (nodeId: number) => {
      const ok = s.qh_layout_of(handle, nodeId, ptr(layoutBuf));
      if (!ok) return null;
      return [layoutBuf[0]!, layoutBuf[1]!, layoutBuf[2]!, layoutBuf[3]!] as const;
    },
    getOpCounts: (): Record<string, number> => {
      s.qh_ops(handle, ptr(opsBuf));
      const total = opsBuf[0]!;
      return total > 0 ? { ui: total } : {};
    },
    resetOpCounts: () => s.qh_reset_ops(handle),
    takeLog,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      s.qh_dispose(handle);
    },
  };
}
