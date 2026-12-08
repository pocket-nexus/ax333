// Build tooling for the AX333 C + LVGL track.
//
//   - LVGL v9.6.0 (pinned lv_conf.h) is compiled once per target into a cached
//     static library under ~/.cache/ax333-lvgl/build/<hash>/.
//   - An app workspace (src/**/*.c) is compiled with the op-counting wrappers
//     force-included, then linked with the platform layer + host into:
//       sim: app.dylib loaded by the grader / `bun run sim` via bun:ffi.
//   - `check` is a syntax/type pass over the app sources (clang -fsyntax-only).

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { cpus, homedir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { generateOpsHeader } from "./gen-ops-header.ts";

export const NATIVE_DIR = resolve(import.meta.dir);
export const LVGL_DIR =
  process.env.AX333_LVGL_DIR || join(homedir(), ".cache/ax333-lvgl/lvgl-9.6.0");
const CACHE_ROOT = process.env.AX333_LVGL_CACHE || join(homedir(), ".cache/ax333-lvgl/build");
export const HOST_CC = process.env.AX333_HOST_CC || "/usr/bin/clang";
const HOST_AR = process.env.AX333_HOST_AR || "/usr/bin/ar";

/** Diagnostics that are errors in the app (the C analogue of a failed type check). */
export const APP_ERROR_FLAGS = [
  "-Werror=implicit-function-declaration",
  "-Werror=implicit-int",
  "-Werror=incompatible-pointer-types",
  "-Werror=int-conversion",
  "-Werror=return-type",
  "-Werror=int-to-pointer-cast",
];
const APP_WARN_FLAGS = ["-Wall", "-Wextra", "-Wno-unused-parameter", "-Wno-unused-function"];

export function commonIncludes(extra: string[] = []): string[] {
  return [
    "-DLV_CONF_INCLUDE_SIMPLE",
    `-I${NATIVE_DIR}`,
    `-I${join(NATIVE_DIR, "pk")}`,
    `-I${LVGL_DIR}`,
    ...extra,
  ];
}

export const HOST_BASE = ["-std=gnu11", "-O2", "-g0", "-fPIC", "-fno-common"];

export interface NativeBuildResult {
  ok: boolean;
  dylibPath: string;
  bytes: number;
  stdout: string;
  stderr: string;
  durationMs: number;
}

function sha(parts: string[]): string {
  const h = createHash("sha256");
  for (const p of parts) h.update(p).update("\0");
  return h.digest("hex").slice(0, 16);
}

function listFiles(dir: string, exts: string[], out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name.startsWith(".") || name === "node_modules") continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) listFiles(full, exts, out);
    else if (exts.some((e) => name.endsWith(e))) out.push(full);
  }
  return out;
}

async function run(cmd: string[], cwd?: string): Promise<{ code: number; stdout: string; stderr: string }> {
  const proc = Bun.spawn(cmd, { cwd, stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { code, stdout, stderr };
}

async function pool<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const item = items[i++]!;
        await fn(item);
      }
    }),
  );
}

/** Cross-process build lock (several graders may build the cache at once). */
async function withLock<T>(lockDir: string, fn: () => Promise<T>): Promise<T> {
  const deadline = Date.now() + 15 * 60_000;
  mkdirSync(dirname(lockDir), { recursive: true });
  while (true) {
    try {
      mkdirSync(lockDir);
      break;
    } catch (err: any) {
      if (err?.code !== "EEXIST") throw err;
      try {
        if (Date.now() - statSync(lockDir).mtimeMs > 10 * 60_000) {
          rmSync(lockDir, { recursive: true, force: true });
          continue;
        }
      } catch {}
      if (Date.now() > deadline) throw new Error(`timed out waiting for ${lockDir}`);
      await Bun.sleep(200);
    }
  }
  try {
    return await fn();
  } finally {
    rmSync(lockDir, { recursive: true, force: true });
  }
}

function lvglSources(): string[] {
  return listFiles(join(LVGL_DIR, "src"), [".c"]).sort();
}

/** Builds (or reuses) the cached host static LVGL library. */
export async function ensureHostLvglLib(): Promise<string> {
  if (!existsSync(join(LVGL_DIR, "lvgl.h"))) {
    throw new Error(`LVGL sources not found at ${LVGL_DIR} (set AX333_LVGL_DIR)`);
  }
  const conf = readFileSync(join(NATIVE_DIR, "lv_conf.h"), "utf8");
  const key = sha(["host", HOST_CC, conf, LVGL_DIR, ...HOST_BASE]);
  const dir = join(CACHE_ROOT, `host-${key}`);
  const lib = join(dir, "liblvgl.a");
  if (existsSync(lib)) return lib;
  return withLock(join(CACHE_ROOT, `host-${key}.lock`), async () => {
    if (existsSync(lib)) return lib;
    const objDir = join(dir, "obj");
    mkdirSync(objDir, { recursive: true });
    const srcs = lvglSources();
    const objs: string[] = [];
    const errors: string[] = [];
    await pool(srcs, Math.max(2, cpus().length), async (src) => {
      const obj = join(objDir, relative(LVGL_DIR, src).replace(/[\\/]/g, "__").replace(/\.c$/, ".o"));
      objs.push(obj);
      const r = await run([HOST_CC, ...HOST_BASE, "-w", ...commonIncludes(), "-c", src, "-o", obj]);
      if (r.code !== 0) errors.push(`${src}\n${r.stderr}`);
    });
    if (errors.length) throw new Error(`LVGL host build failed:\n${errors.slice(0, 3).join("\n")}`);
    const tmp = join(dir, "liblvgl.a.tmp");
    rmSync(tmp, { force: true });
    objs.sort();
    const r = await run([HOST_AR, "rcs", tmp, ...objs]);
    if (r.code !== 0) throw new Error(`ar failed: ${r.stderr}`);
    renameSync(tmp, lib);
    return lib;
  });
}

/** Writes (or reuses) the generated pk_ops.h; returns its directory. */
export function ensureOpsHeaderDir(): string {
  const { header } = generateOpsHeader(LVGL_DIR);
  const dir = join(CACHE_ROOT, `ops-${sha([header])}`);
  const file = join(dir, "pk_ops.h");
  if (!existsSync(file)) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(`${file}.tmp${process.pid}`, header);
    renameSync(`${file}.tmp${process.pid}`, file);
  }
  return dir;
}

export function appSources(workspaceDir: string): string[] {
  return listFiles(join(workspaceDir, "src"), [".c"]).sort();
}

function appFlags(workspaceDir: string, opsDir: string): string[] {
  return [
    ...HOST_BASE,
    ...APP_WARN_FLAGS,
    ...APP_ERROR_FLAGS,
    ...commonIncludes([`-I${join(workspaceDir, "src")}`]),
    "-include",
    join(opsDir, "pk_ops.h"),
  ];
}

/** `bun run check`: syntax + type pass over every app .c file. */
export async function checkLvglApp(workspaceDir: string): Promise<{ ok: boolean; output: string }> {
  const srcs = appSources(workspaceDir);
  if (srcs.length === 0) return { ok: false, output: "no C sources under src/" };
  const opsDir = ensureOpsHeaderDir();
  let ok = true;
  let output = "";
  await pool(srcs, Math.max(2, cpus().length), async (src) => {
    const r = await run([HOST_CC, ...appFlags(workspaceDir, opsDir), "-fsyntax-only", src], workspaceDir);
    if (r.stderr.trim()) output += r.stderr;
    if (r.code !== 0) ok = false;
  });
  return { ok, output };
}

/** Compiles the app + platform + sim host and links app.dylib into outdir. */
export async function buildLvglSimApp(workspaceDir: string, outdir: string): Promise<NativeBuildResult> {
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
    const lib = await ensureHostLvglLib();
    const opsDir = ensureOpsHeaderDir();
    const objDir = join(outdir, "obj");
    rmSync(objDir, { recursive: true, force: true });
    mkdirSync(objDir, { recursive: true });
    const srcs = appSources(workspaceDir);
    if (srcs.length === 0) return fail("no C sources under src/\n");
    const objs: string[] = [];
    let failed = false;
    await pool(srcs, Math.max(2, cpus().length), async (src) => {
      const obj = join(objDir, "app__" + relative(workspaceDir, src).replace(/[\\/]/g, "__").replace(/\.c$/, ".o"));
      objs.push(obj);
      const r = await run([HOST_CC, ...appFlags(workspaceDir, opsDir), "-c", src, "-o", obj], workspaceDir);
      if (r.stderr.trim()) stderr += r.stderr;
      if (r.code !== 0) failed = true;
    });
    if (failed) return fail("build FAILED: app sources did not compile\n");
    const platform = [
      join(NATIVE_DIR, "pk/pk_platform.c"),
      join(NATIVE_DIR, "pk/pk_scroller.c"),
      join(NATIVE_DIR, "hosts/sim_host.c"),
    ];
    for (const src of platform) {
      const obj = join(objDir, "pk__" + src.split("/").pop()!.replace(/\.c$/, ".o"));
      objs.push(obj);
      const r = await run([HOST_CC, ...HOST_BASE, "-Wall", ...commonIncludes(), "-c", src, "-o", obj]);
      if (r.code !== 0) return fail(`platform build failed (${src}):\n${r.stderr}`);
    }
    mkdirSync(outdir, { recursive: true });
    const dylib = join(outdir, "app.dylib");
    const link = await run([
      HOST_CC,
      "-dynamiclib",
      "-o",
      dylib,
      ...objs.sort(),
      lib,
      "-lm",
    ]);
    if (link.stderr.trim()) stderr += link.stderr;
    if (link.code !== 0) return fail("link FAILED\n");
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
