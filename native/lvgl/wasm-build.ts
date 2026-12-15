// Build & PSP gate tooling for WASM-compiled AX333 tracks:
//   - hd-lang  (hd build --release --format wasm -> wasm2c -> Clang -> sim/PSP)
//   - MoonBit  (moon build --target wasm --release -> wasm2c -> Clang -> sim/PSP)
//
// Both languages compile to linear-memory WebAssembly, convert via wasm2c, and
// link against the same portable runtime (pk_wasm_rt.c) and handle-based LVGL
// 9.6 UI API (pk_ui_api.c, compiled with -include pk_ops.h on the host so every
// UI operation is counted identically to C + LVGL).

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative } from "node:path";
import type { PspGateLevel, PspGateResult } from "../../lib/psp-gate.ts";
import {
  commonIncludes,
  ensureHostLvglLib,
  ensureOpsHeaderDir,
  HOST_BASE,
  HOST_CC,
  NATIVE_DIR,
  type NativeBuildResult,
} from "./build.ts";
import {
  appStaticBytes,
  ensurePspLvglLib,
  ensureSdkLibs,
  PSP_CC,
  PSP_CFLAGS,
  PSP_SDK,
  pspIncludes,
  rustLld,
  writeLinkScript,
  type PspBuildResult,
} from "./psp-build.ts";
import { fixupImports } from "./psp/elf-tools.ts";
import { runLvglPspGate, runNativePspGate } from "./psp-gate.ts";

export type WasmGuestLang = "hd" | "moonbit";

const HD_BIN = process.env.AX333_HD_BIN || join(homedir(), ".local/hd/hd");
const MOON_BIN = process.env.AX333_MOON_BIN || join(homedir(), ".moon/bin/moon");
const WASM2C_BIN = process.env.AX333_WASM2C || "/opt/homebrew/bin/wasm2c";

function resolveWabtInclude(): string {
  if (process.env.AX333_WABT_INCLUDE && existsSync(join(process.env.AX333_WABT_INCLUDE, "wasm-rt.h"))) {
    return process.env.AX333_WABT_INCLUDE;
  }
  const opt = "/opt/homebrew/opt/wabt/include";
  if (existsSync(join(opt, "wasm-rt.h"))) return opt;
  const cellar = "/opt/homebrew/Cellar/wabt";
  if (existsSync(cellar)) {
    for (const ver of readdirSync(cellar).sort().reverse()) {
      const inc = join(cellar, ver, "include");
      if (existsSync(join(inc, "wasm-rt.h"))) return inc;
    }
  }
  throw new Error("wabt headers (wasm-rt.h) not found; install wabt or set AX333_WABT_INCLUDE");
}

function resolveSimdeInclude(): string | null {
  if (process.env.AX333_SIMDE_INCLUDE && existsSync(join(process.env.AX333_SIMDE_INCLUDE, "simde/wasm/simd128.h"))) {
    return process.env.AX333_SIMDE_INCLUDE;
  }
  const opt = "/opt/homebrew/opt/simde/include";
  if (existsSync(join(opt, "simde/wasm/simd128.h"))) return opt;
  const cellar = "/opt/homebrew/Cellar/simde";
  if (existsSync(cellar)) {
    for (const ver of readdirSync(cellar).sort().reverse()) {
      const inc = join(cellar, ver, "include");
      if (existsSync(join(inc, "simde/wasm/simd128.h"))) return inc;
    }
  }
  return null;
}

async function run(
  cmd: string[],
  cwd?: string,
  env?: Record<string, string>,
): Promise<{ code: number; stdout: string; stderr: string }> {
  const proc = Bun.spawn(cmd, {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
    env: env ? { ...process.env, ...env } : undefined,
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { code, stdout, stderr };
}

function moonEnv(): Record<string, string> {
  const binDir = dirname(MOON_BIN);
  return { PATH: `${binDir}:${process.env.PATH ?? ""}` };
}

function findFirstWasm(dir: string): string | null {
  if (!existsSync(dir)) return null;
  const found: string[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const full = join(d, name);
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else if (name.endsWith(".wasm")) found.push(full);
    }
  };
  walk(dir);
  found.sort();
  return found.find((f) => f.endsWith("/main.wasm") || f.endsWith("/app.wasm")) ?? found[0] ?? null;
}

/** Patch wasm2c 1.0.42 tail-call codegen bugs:
 *  1) Interleaved local & temp declarations (including multi-line wrapped lists):
 *       `  u32   u32 var_i0, ...;\n  u64 var_j1;\nvar_l2 = 0, ...,\n      var_l11 = 0;`
 *     -> `  u32 var_i0, ...;\n  u64 var_j1;\n  u32 var_l2 = 0, ...,\n      var_l11 = 0;`
 *  2) Uninitialized `void *instance_ptr_storage;` in tail-call trampolines,
 *     which otherwise passes stack garbage as `w2c_app* instance` (SIGSEGV / OOB trap). */
function patchWasm2cTailCallBug(src: string): string {
  return src
    .replace(
      /^  (u32|u64|f32|f64|v128)   ((?:(?:u32|u64|f32|f64|v128) var_[^;]+;\n)(?:  (?:u32|u64|f32|f64|v128) var_[^;]+;\n)*)(var_l[^;]+;)/gm,
      "  $2  $1 $3",
    )
    .replace(/void\s*\*\s*instance_ptr_storage;/g, "void *instance_ptr_storage = instance;");
}

interface BridgeConfig {
  bridgeSrc: string;
  defines: string[];
}

function parseInstantiateParams(header: string): string[] {
  const m = header.match(/void\s+wasm2c_app_instantiate\s*\(([^)]*)\)\s*;/s);
  if (!m) return [];
  const params = m[1]!
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  // Drop the first `w2c_app*` parameter; extract remaining `struct <name>*`.
  return params.slice(1).map((p) => {
    const sm = p.match(/struct\s+([A-Za-z0-9_]+)\s*\*/);
    return sm ? sm[1]! : p;
  });
}

function inspectGeneratedHeader(lang: WasmGuestLang, headerPath: string): { ok: true; cfg: BridgeConfig } | { ok: false; error: string } {
  const header = readFileSync(headerPath, "utf8");
  const importStructs = parseInstantiateParams(header);

  if (lang === "hd") {
    const defines: string[] = [];
    const args: string[] = ["&app_mod"];
    let pkgPrefix: string | null = null;
    for (const st of importStructs) {
      if (st === "w2c_hd0x3Art") args.push("&rt_inst");
      else if (st === "w2c_hd0x3AConsole") args.push("&con_inst");
      else if (st === "w2c_hd0x3AClock") args.push("&clk_inst");
      else if (st.startsWith("w2c_hd0x3Apkg0x3A")) {
        pkgPrefix = st;
        args.push("&ui_inst");
      } else {
        return { ok: false, error: `unsupported hd-lang host import module: ${st}` };
      }
    }
    if (pkgPrefix) defines.push(`-DHD_PKG_PREFIX=${pkgPrefix}`);
    if (header.includes("next_frame0x2Estart")) defines.push("-DHD_HAS_NEXT_FRAME");
    if (header.includes("w2c_app_hd0x2Eheap")) defines.push("-DHD_HAS_HD_HEAP");
    if (header.includes("w2c_app_hd0x2Ex")) defines.push("-DHD_HAS_HD_X");
    if (header.includes("w2c_app_hd0x2Ewake")) defines.push("-DHD_HAS_HD_WAKE");
    if (header.includes("w2c_app_hd0x2Epoll")) defines.push("-DHD_HAS_HD_POLL");
    if (header.includes("w2c_app_hd0x2Einit")) defines.push("-DHD_HAS_HD_INIT");
    defines.push(`-DHD_INSTANTIATE_CALL=wasm2c_app_instantiate(${args.join(", ")})`);
    return {
      ok: true,
      cfg: {
        bridgeSrc: join(NATIVE_DIR, "wasm/hd_bridge.c"),
        defines,
      },
    };
  }

  // MoonBit
  if (!header.includes("w2c_app_app_init")) {
    return { ok: false, error: "MoonBit build must export `pub fn app_init() -> Unit` (missing app_init in wasm exports)" };
  }
  if (!header.includes("w2c_app_app_frame")) {
    return { ok: false, error: "MoonBit build must export `pub fn app_frame(buttons : Int) -> Unit` (missing app_frame in wasm exports)" };
  }
  const args: string[] = ["&app_mod"];
  for (const st of importStructs) {
    if (st === "w2c_ui") args.push("&ui_inst");
    else if (st === "w2c_spectest") args.push("&spectest_inst");
    else return { ok: false, error: `unsupported MoonBit host import module: ${st}` };
  }
  return {
    ok: true,
    cfg: {
      bridgeSrc: join(NATIVE_DIR, "wasm/moonbit_bridge.c"),
      defines: [`-DMBT_INSTANTIATE_CALL=wasm2c_app_instantiate(${args.join(", ")})`],
    },
  };
}

/** Fast syntax / type check for hd-lang workspace. */
export async function checkHdApp(workspaceDir: string): Promise<{ ok: boolean; output: string }> {
  if (!existsSync(HD_BIN)) return { ok: false, output: `hd compiler not found at ${HD_BIN}` };
  const r = await run([HD_BIN, "check"], workspaceDir);
  const out = `${r.stdout}${r.stderr}`.trim();
  return { ok: r.code === 0, output: out };
}

/** Fast syntax / type check for MoonBit workspace. */
export async function checkMoonbitApp(workspaceDir: string): Promise<{ ok: boolean; output: string }> {
  if (!existsSync(MOON_BIN)) return { ok: false, output: `moon compiler not found at ${MOON_BIN}` };
  const r = await run([MOON_BIN, "check", "--target", "wasm"], workspaceDir, moonEnv());
  const out = `${r.stdout}${r.stderr}`.trim();
  return { ok: r.code === 0, output: out };
}

async function compileGuestToC(
  lang: WasmGuestLang,
  workspaceDir: string,
  genDir: string,
): Promise<{ ok: true; wasmC: string; wasmH: string; cfg: BridgeConfig; stdout: string; stderr: string } | { ok: false; stdout: string; stderr: string }> {
  let stdout = "";
  let stderr = "";

  let wasmPath: string | null = null;
  if (lang === "hd") {
    if (!existsSync(HD_BIN)) return { ok: false, stdout, stderr: `hd compiler not found at ${HD_BIN}\n` };
    const r = await run([HD_BIN, "build", "--release", "--format", "wasm"], workspaceDir);
    if (r.stdout.trim()) stdout += r.stdout;
    if (r.stderr.trim()) stderr += r.stderr;
    if (r.code !== 0) return { ok: false, stdout, stderr: stderr + "hd build failed\n" };
    wasmPath = findFirstWasm(join(workspaceDir, "build/release")) ?? findFirstWasm(join(workspaceDir, "build"));
  } else {
    if (!existsSync(MOON_BIN)) return { ok: false, stdout, stderr: `moon compiler not found at ${MOON_BIN}\n` };
    const r = await run([MOON_BIN, "build", "--target", "wasm", "--release"], workspaceDir, moonEnv());
    if (r.stdout.trim()) stdout += r.stdout;
    if (r.stderr.trim()) stderr += r.stderr;
    if (r.code !== 0) return { ok: false, stdout, stderr: stderr + "moon build failed\n" };
    wasmPath = findFirstWasm(join(workspaceDir, "_build/wasm/release/build"));
  }

  if (!wasmPath || !existsSync(wasmPath)) {
    return { ok: false, stdout, stderr: stderr + `${lang} build succeeded but produced no .wasm file\n` };
  }

  mkdirSync(genDir, { recursive: true });
  const wasmC = join(genDir, "app_wasm.c");
  const wasmH = join(genDir, "app_wasm.h");
  const w2c = await run([WASM2C_BIN, wasmPath, "-n", "app", "-o", wasmC]);
  if (w2c.stderr.trim()) stderr += w2c.stderr;
  if (w2c.code !== 0) return { ok: false, stdout, stderr: stderr + "wasm2c failed\n" };

  const patched = patchWasm2cTailCallBug(readFileSync(wasmC, "utf8"));
  writeFileSync(wasmC, patched);

  const inspected = inspectGeneratedHeader(lang, wasmH);
  if (!inspected.ok) {
    return { ok: false, stdout, stderr: stderr + inspected.error + "\n" };
  }
  return { ok: true, wasmC, wasmH, cfg: inspected.cfg, stdout, stderr };
}

/** Compiles an hd-lang or MoonBit app + LVGL runtime into host sim app.dylib. */
export async function buildWasmSimApp(lang: WasmGuestLang, workspaceDir: string, outdir: string): Promise<NativeBuildResult> {
  const start = performance.now();
  let stdout = "";
  let stderr = "";
  const fail = (msg: string): NativeBuildResult => ({
    ok: false,
    dylibPath: "",
    bytes: 0,
    stdout,
    stderr: stderr + msg,
    durationMs: Math.round(performance.now() - start),
  });

  try {
    const wabtInc = resolveWabtInclude();
    const simdeInc = resolveSimdeInclude();
    const lib = await ensureHostLvglLib();
    const opsDir = ensureOpsHeaderDir();
    const objDir = join(outdir, "obj");
    const genDir = join(outdir, "gen");
    rmSync(objDir, { recursive: true, force: true });
    rmSync(genDir, { recursive: true, force: true });
    mkdirSync(objDir, { recursive: true });

    const compiled = await compileGuestToC(lang, workspaceDir, genDir);
    stdout += compiled.stdout;
    stderr += compiled.stderr;
    if (!compiled.ok) return fail(`build FAILED: ${lang} -> wasm2c failed\n`);

    const wasmFlags = [
      ...HOST_BASE,
      "-DWASM_RT_USE_MMAP=0",
      "-DNDEBUG",
      "-Wno-c23-extensions",
      "-w",
      `-I${wabtInc}`,
      ...(simdeInc ? [`-I${simdeInc}`] : []),
      `-I${genDir}`,
      `-I${join(NATIVE_DIR, "wasm")}`,
      ...commonIncludes(),
    ];

    const objs: string[] = [];
    const jobs: [string, string, string[]][] = [
      [compiled.wasmC, join(objDir, "app_wasm.o"), wasmFlags],
      [join(NATIVE_DIR, "wasm/pk_wasm_rt.c"), join(objDir, "pk_wasm_rt.o"), wasmFlags],
      [compiled.cfg.bridgeSrc, join(objDir, "bridge.o"), [...wasmFlags, ...compiled.cfg.defines]],
      // pk_ui_api.c is force-included with pk_ops.h so every LVGL call from
      // the guest is counted identically to C + LVGL.
      [
        join(NATIVE_DIR, "wasm/pk_ui_api.c"),
        join(objDir, "pk_ui_api.o"),
        [...HOST_BASE, "-Wall", "-Wno-unused-parameter", ...commonIncludes([`-I${join(NATIVE_DIR, "wasm")}`]), "-include", join(opsDir, "pk_ops.h")],
      ],
      [join(NATIVE_DIR, "pk/pk_platform.c"), join(objDir, "pk_platform.o"), [...HOST_BASE, "-Wall", ...commonIncludes()]],
      [join(NATIVE_DIR, "pk/pk_scroller.c"), join(objDir, "pk_scroller.o"), [...HOST_BASE, "-Wall", ...commonIncludes()]],
      [join(NATIVE_DIR, "hosts/sim_host.c"), join(objDir, "sim_host.o"), [...HOST_BASE, "-Wall", ...commonIncludes()]],
    ];

    const results = await Promise.all(
      jobs.map(async ([src, obj, flags]) => {
        objs.push(obj);
        const r = await run([HOST_CC, ...flags, "-c", src, "-o", obj]);
        return { src, r };
      }),
    );
    for (const { src, r } of results) {
      if (r.code !== 0) return fail(`host C compile failed (${src}):\n${r.stderr}\n`);
    }

    mkdirSync(outdir, { recursive: true });
    const dylib = join(outdir, "app.dylib");
    const link = await run([HOST_CC, "-dynamiclib", "-o", dylib, ...objs.sort(), lib, "-lm"]);
    if (link.stderr.trim()) stderr += link.stderr;
    if (link.code !== 0) return fail("host link FAILED\n");
    stdout += `linked ${relative(workspaceDir, dylib) || dylib}`;
    return {
      ok: true,
      dylibPath: dylib,
      bytes: statSync(dylib).size,
      stdout,
      stderr,
      durationMs: Math.round(performance.now() - start),
    };
  } catch (err: any) {
    return fail(String(err?.stack || err));
  }
}

/** Compiles an hd-lang or MoonBit app + LVGL runtime into a real Sony PSP 333MHz ELF. */
export async function buildWasmPspApp(lang: WasmGuestLang, workspaceDir: string, outdir: string): Promise<PspBuildResult> {
  const start = performance.now();
  let stdout = "";
  let stderr = "";
  const fail = (msg: string): PspBuildResult => ({
    ok: false,
    elfPath: "",
    bytes: 0,
    stdout,
    stderr: stderr + msg,
    durationMs: Math.round(performance.now() - start),
  });

  try {
    if (!existsSync(join(PSP_SDK, "psp/sdk/lib/linkfile.prx"))) return fail(`PSP SDK not found at ${PSP_SDK}\n`);
    const wabtInc = resolveWabtInclude();
    const simdeInc = resolveSimdeInclude();
    const sdk = await ensureSdkLibs();
    writeLinkScript(sdk.dir);
    const lvgl = await ensurePspLvglLib();
    const lld = await rustLld();

    const objDir = join(outdir, "obj");
    const genDir = join(outdir, "gen");
    rmSync(objDir, { recursive: true, force: true });
    rmSync(genDir, { recursive: true, force: true });
    mkdirSync(objDir, { recursive: true });

    const compiled = await compileGuestToC(lang, workspaceDir, genDir);
    stdout += compiled.stdout;
    stderr += compiled.stderr;
    if (!compiled.ok) return fail(`PSP build FAILED: ${lang} -> wasm2c failed\n`);

    const wasmPspFlags = [
      ...PSP_CFLAGS,
      "-DWASM_RT_USE_MMAP=0",
      "-D_Thread_local=",
      "-D__thread=",
      "-DSIMDE_NO_NATIVE",
      "-DNDEBUG",
      "-Wno-c23-extensions",
      "-w",
      ...pspIncludes([
        `-I${wabtInc}`,
        ...(simdeInc ? [`-I${simdeInc}`] : []),
        `-I${genDir}`,
        `-I${join(NATIVE_DIR, "wasm")}`,
      ]),
    ];

    // Compile guest + bridge + UI API first so we can measure their static .data/.bss
    // (excluding pk_wasm_rt.o's 14 MB static reservation arena, whose actually
    // touched 4 KB pages are measured at runtime by pk_wasm_extra_memory_bytes()).
    const appJobs: [string, string, string[]][] = [
      [compiled.wasmC, join(objDir, "app_wasm.o"), wasmPspFlags],
      [compiled.cfg.bridgeSrc, join(objDir, "bridge.o"), [...wasmPspFlags, ...compiled.cfg.defines]],
      [join(NATIVE_DIR, "wasm/pk_ui_api.c"), join(objDir, "pk_ui_api.o"), [...PSP_CFLAGS, ...pspIncludes([`-I${join(NATIVE_DIR, "wasm")}`])]],
    ];
    const appObjs: string[] = [];
    const appResults = await Promise.all(
      appJobs.map(async ([src, obj, flags]) => {
        appObjs.push(obj);
        const r = await run([PSP_CC, ...flags, "-c", src, "-o", obj]);
        return { src, r };
      }),
    );
    for (const { src, r } of appResults) {
      if (r.code !== 0) return fail(`PSP compile failed (${src}):\n${r.stderr}\n`);
    }
    const staticBytes = await appStaticBytes(appObjs);

    const platJobs: [string, string, string[]][] = [
      [join(NATIVE_DIR, "wasm/pk_wasm_rt.c"), join(objDir, "pk_wasm_rt.o"), wasmPspFlags],
      [join(NATIVE_DIR, "pk/pk_platform.c"), join(objDir, "pk_platform.o"), [...PSP_CFLAGS, ...pspIncludes()]],
      [join(NATIVE_DIR, "pk/pk_scroller.c"), join(objDir, "pk_scroller.o"), [...PSP_CFLAGS, ...pspIncludes()]],
      [
        join(NATIVE_DIR, "hosts/psp_host.c"),
        join(objDir, "psp_host.o"),
        [...PSP_CFLAGS, `-DAX333_APP_STATIC_BYTES=${staticBytes}u`, ...pspIncludes()],
      ],
      [join(NATIVE_DIR, "psp/crt.c"), join(objDir, "crt.o"), [...PSP_CFLAGS, ...pspIncludes()]],
      [
        join(NATIVE_DIR, "psp/pk_libc.c"),
        join(objDir, "pk_libc.o"),
        [...PSP_CFLAGS, "-ffreestanding", "-fno-builtin", ...pspIncludes()],
      ],
      [
        join(NATIVE_DIR, "psp/pk_libm.c"),
        join(objDir, "pk_libm.o"),
        [...PSP_CFLAGS, "-ffreestanding", "-fno-builtin", "-fno-math-errno", ...pspIncludes()],
      ],
    ];
    const platObjs: string[] = [];
    const platResults = await Promise.all(
      platJobs.map(async ([src, obj, flags]) => {
        platObjs.push(obj);
        const r = await run([PSP_CC, ...flags, "-c", src, "-o", obj]);
        return { src, r };
      }),
    );
    for (const { src, r } of platResults) {
      if (r.code !== 0) return fail(`PSP platform compile failed (${src}):\n${r.stderr}\n`);
    }

    mkdirSync(outdir, { recursive: true });
    const elf = join(outdir, "app.elf");
    const link = await run(
      [
        lld.path,
        "-flavor",
        "gnu",
        "-m",
        "elf32ltsmip",
        "-T",
        join(sdk.dir, "link.x"),
        "--gc-sections",
        "--no-warn-mismatch",
        "-o",
        elf,
        ...platObjs,
        ...appObjs.sort(),
        lvgl,
        "--whole-archive",
        ...sdk.stubs,
        sdk.modinfo,
        "--no-whole-archive",
        sdk.libgcc,
      ],
      undefined,
      lld.env,
    );
    if (link.stderr.trim()) stderr += link.stderr;
    if (link.code !== 0) return fail("PSP link FAILED\n");
    const bytes = new Uint8Array(readFileSync(elf));
    const report = fixupImports(bytes);
    writeFileSync(elf, bytes);
    stdout += `psp imports: ${report.libraries.map((l) => `${l.name}(${l.count})`).join(" ")}\n`;
    return {
      ok: true,
      elfPath: elf,
      bytes: statSync(elf).size,
      stdout,
      stderr,
      durationMs: Math.round(performance.now() - start),
    };
  } catch (err: any) {
    return fail(String(err?.stack || err));
  }
}

export const buildHdSimApp = (workspaceDir: string, outdir: string) => buildWasmSimApp("hd", workspaceDir, outdir);
export const buildMoonbitSimApp = (workspaceDir: string, outdir: string) => buildWasmSimApp("moonbit", workspaceDir, outdir);
export const buildHdPspApp = (workspaceDir: string, outdir: string) => buildWasmPspApp("hd", workspaceDir, outdir);
export const buildMoonbitPspApp = (workspaceDir: string, outdir: string) => buildWasmPspApp("moonbit", workspaceDir, outdir);

export function runHdPspGate(opts: {
  label: string;
  workspaceDir: string;
  outdir: string;
  level: PspGateLevel;
  timeoutSec?: number;
}): Promise<PspGateResult> {
  return runNativePspGate({ ...opts, buildElf: buildHdPspApp });
}

export function runMoonbitPspGate(opts: {
  label: string;
  workspaceDir: string;
  outdir: string;
  level: PspGateLevel;
  timeoutSec?: number;
}): Promise<PspGateResult> {
  return runNativePspGate({ ...opts, buildElf: buildMoonbitPspApp });
}

export function runNativeTrackPspGate(
  fw: "lvgl" | "hd" | "moonbit",
  opts: {
    label: string;
    workspaceDir: string;
    outdir: string;
    level: PspGateLevel;
    timeoutSec?: number;
  },
): Promise<PspGateResult> {
  if (fw === "hd") return runHdPspGate(opts);
  if (fw === "moonbit") return runMoonbitPspGate(opts);
  return runLvglPspGate(opts);
}
