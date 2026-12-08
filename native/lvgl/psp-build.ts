// PSP (mipsel Allegrex, 333MHz) build of an LVGL app for the PSP gate.
//
// Toolchain (all local and pinned, no SDK host binaries are executed):
//   - Homebrew LLVM clang, O32 + single-float FPU (the flags PocketJS's own PSP
//     build uses for its C guest code)
//   - the PSP SDK (pspdev v20261203) for headers, syscall stub archives,
//     modinfo and libgcc soft-float helpers; their EABI32 e_flags are relabeled
//     O32 (see psp/elf-tools.ts)
//   - rust-lld (from the active rustup toolchain) with the SDK's linkfile.prx
//     rebased to a static executable at 0x08900000
//   - psp/elf-tools.ts fixupImports() in place of psp-fixup-imports
// Output: a static PSP ELF that PPSSPPHeadless boots directly.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { cpus, homedir } from "node:os";
import { dirname, join, relative } from "node:path";
import { appSources, LVGL_DIR, NATIVE_DIR } from "./build.ts";
import { fixupImports, readElfFlags, setElfFlags } from "./psp/elf-tools.ts";

export const PSP_SDK = process.env.AX333_PSPDEV || join(homedir(), ".cache/ax333-pspdev/pspdev");
export const LLVM_BIN = process.env.AX333_LLVM_BIN || "/opt/homebrew/opt/llvm/bin";
export const PSP_CC = join(LLVM_BIN, "clang");
const CC = PSP_CC;
const AR = join(LLVM_BIN, "llvm-ar");
const CACHE_ROOT = process.env.AX333_LVGL_CACHE || join(homedir(), ".cache/ax333-lvgl/build");

/** Stub archives linked whole (every stub of a library must be present and
 *  contiguous for the import table fixup). */
const STUB_LIBS = ["libpspdisplay.a", "libpspctrl.a", "libpsppower.a", "libpspuser.a"];

export const PSP_CFLAGS = [
  "--target=mipsel-unknown-elf",
  "-march=mips2",
  "-mabi=o32",
  "-mhard-float",
  "-mfp32",
  "-msingle-float",
  "-mno-abicalls",
  "-fno-pic",
  "-G0",
  "-O2",
  "-g0",
  "-std=gnu11",
  "-ffunction-sections",
  "-fdata-sections",
  "-fno-common",
  "-D__PSP__",
  "-D_PSP_FW_VERSION=600",
  "-DLV_CONF_INCLUDE_SIMPLE",
];

export function pspIncludes(extra: string[] = []): string[] {
  return [
    `-I${NATIVE_DIR}`,
    `-I${join(NATIVE_DIR, "pk")}`,
    `-I${LVGL_DIR}`,
    ...extra,
    "-isystem",
    join(PSP_SDK, "psp/include"),
    "-isystem",
    join(PSP_SDK, "psp/sdk/include"),
  ];
}
const includes = pspIncludes;

export interface PspBuildResult {
  ok: boolean;
  elfPath: string;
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

async function run(
  cmd: string[],
  cwd?: string,
  env?: Record<string, string>,
): Promise<{ code: number; stdout: string; stderr: string }> {
  const proc = Bun.spawn(cmd, { cwd, stdout: "pipe", stderr: "pipe", env: env ? { ...process.env, ...env } : undefined });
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
      while (i < items.length) await fn(items[i++]!);
    }),
  );
}

async function withLock<T>(lockDir: string, fn: () => Promise<T>): Promise<T> {
  mkdirSync(dirname(lockDir), { recursive: true });
  const deadline = Date.now() + 15 * 60_000;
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

let cachedLld: { path: string; env: Record<string, string> } | null = null;
/** rust-lld from the active rustup toolchain; it loads the toolchain's libLLVM. */
export async function rustLld(): Promise<{ path: string; env: Record<string, string> }> {
  if (cachedLld) return cachedLld;
  const r = await run(["rustc", "--print", "sysroot"]);
  if (r.code !== 0) throw new Error(`rustc --print sysroot failed: ${r.stderr}`);
  const sysroot = r.stdout.trim();
  const env = { DYLD_FALLBACK_LIBRARY_PATH: join(sysroot, "lib") };
  if (process.env.AX333_LLD) return (cachedLld = { path: process.env.AX333_LLD, env });
  const libdir = join(sysroot, "lib/rustlib");
  for (const triple of readdirSync(libdir)) {
    const p = join(libdir, triple, "bin/rust-lld");
    if (existsSync(p)) return (cachedLld = { path: p, env });
  }
  throw new Error(`rust-lld not found under ${libdir}`);
}

function listC(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const full = join(d, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (name.endsWith(".c")) out.push(full);
    }
  };
  walk(dir);
  return out.sort();
}

/** O32 e_flags as Clang emits them for PSP_CFLAGS (read from a probe object). */
async function o32Flags(workDir: string): Promise<number> {
  const src = join(workDir, "probe.c");
  const obj = join(workDir, "probe.o");
  writeFileSync(src, "int ax333_probe(int x) { return x + 1; }\n");
  const r = await run([CC, ...PSP_CFLAGS, "-c", src, "-o", obj]);
  if (r.code !== 0) throw new Error(`clang PSP probe failed: ${r.stderr}`);
  return readElfFlags(new Uint8Array(readFileSync(obj)));
}

/** Static-executable link script: the SDK's linkfile.prx rebased to 0x08900000
 *  (lld takes the output format from the objects, so OUTPUT_FORMAT/ARCH go). */
export function writeLinkScript(dir: string): void {
  mkdirSync(dir, { recursive: true });
  let script = readFileSync(join(PSP_SDK, "psp/sdk/lib/linkfile.prx"), "utf8");
  script = script
    .replace(/OUTPUT_FORMAT\([^)]*\)\s*/, "")
    .replace(/OUTPUT_ARCH\([^)]*\)\s*/, "")
    .replace(/ENTRY\([^)]*\)/, "ENTRY(_start)")
    .replace(/SEARCH_DIR\([^)]*\);?/g, "")
    .replace("PROVIDE (__executable_start = 0x0); . = 0x0;", "PROVIDE (__executable_start = 0x08900000); . = 0x08900000;");
  if (!script.includes("0x08900000")) throw new Error("linkfile.prx layout changed; cannot rebase");
  writeFileSync(join(dir, "link.x"), script);
}

/** SDK archives/objects with e_flags relabeled O32, cached once. */
export async function ensureSdkLibs(): Promise<{ dir: string; stubs: string[]; modinfo: string; libgcc: string }> {
  const key = sha(["sdk-v2", PSP_SDK, CC, ...STUB_LIBS]);
  const dir = join(CACHE_ROOT, `psp-sdk-${key}`);
  const done = join(dir, ".done");
  const result = {
    dir,
    stubs: STUB_LIBS.map((l) => join(dir, l)),
    modinfo: join(dir, "libpspmodinfo.a"),
    libgcc: join(dir, "libgcc.a"),
  };
  if (existsSync(done)) return result;
  return withLock(`${dir}.lock`, async () => {
    if (existsSync(done)) return result;
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const flags = await o32Flags(dir);
    const gccDir = join(PSP_SDK, "lib/gcc/psp");
    const gccVer = readdirSync(gccDir).sort().pop()!;
    const archives: [string, string][] = [
      ...STUB_LIBS.map((l) => [join(PSP_SDK, "psp/sdk/lib", l), join(dir, l)] as [string, string]),
      [join(PSP_SDK, "psp/sdk/lib/libpspmodinfo.a"), result.modinfo],
      [join(gccDir, gccVer, "libgcc.a"), result.libgcc],
    ];
    for (const [src, dst] of archives) {
      const ex = join(dir, "x-" + dst.split("/").pop()!.replace(/\.a$/, ""));
      mkdirSync(ex, { recursive: true });
      const list = await run([AR, "t", src]);
      if (list.code !== 0) throw new Error(`llvm-ar t ${src}: ${list.stderr}`);
      const members = list.stdout.split(/\r?\n/).filter(Boolean);
      const x = await run([AR, "x", src], ex);
      if (x.code !== 0) throw new Error(`llvm-ar x ${src}: ${x.stderr}`);
      for (const m of members) {
        const p = join(ex, m);
        if (!existsSync(p)) continue;
        // Normalize the symbol table (locals first): lld rejects the SDK
        // binutils' ordering ("symbol has invalid binding").
        // Also drop the FP-ABI marker sections: these members are syscall stubs
        // and integer/soft-float helpers that pass no values in FPU registers.
        const oc = await run([
          join(LLVM_BIN, "llvm-objcopy"),
          "--remove-section=.MIPS.abiflags",
          "--remove-section=.gnu.attributes",
          p,
          p,
        ]);
        if (oc.code !== 0) throw new Error(`llvm-objcopy ${m}: ${oc.stderr}`);
        const bytes = new Uint8Array(readFileSync(p));
        if (bytes.length < 0x34 || bytes[0] !== 0x7f) continue;
        setElfFlags(bytes, flags);
        writeFileSync(p, bytes);
      }
      // Preserve the archive's member order (stub tables depend on it).
      const uniq = [...new Set(members)].filter((m) => existsSync(join(ex, m)));
      const a = await run([AR, "rcs", dst, ...uniq.map((m) => join(ex, m))]);
      if (a.code !== 0) throw new Error(`llvm-ar rcs ${dst}: ${a.stderr}`);
    }
    writeFileSync(done, "ok\n");
    return result;
  });
}

/** Cached LVGL static library for the PSP target. */
export async function ensurePspLvglLib(): Promise<string> {
  const conf = readFileSync(join(NATIVE_DIR, "lv_conf.h"), "utf8");
  const key = sha(["psp", CC, conf, LVGL_DIR, PSP_SDK, ...PSP_CFLAGS]);
  const dir = join(CACHE_ROOT, `psp-${key}`);
  const lib = join(dir, "liblvgl.a");
  if (existsSync(lib)) return lib;
  return withLock(`${dir}.lock`, async () => {
    if (existsSync(lib)) return lib;
    const objDir = join(dir, "obj");
    mkdirSync(objDir, { recursive: true });
    const srcs = listC(join(LVGL_DIR, "src"));
    const objs: string[] = [];
    const errors: string[] = [];
    await pool(srcs, Math.max(2, cpus().length), async (src) => {
      const obj = join(objDir, relative(LVGL_DIR, src).replace(/[\\/]/g, "__").replace(/\.c$/, ".o"));
      objs.push(obj);
      const r = await run([CC, ...PSP_CFLAGS, "-w", ...includes(), "-c", src, "-o", obj]);
      if (r.code !== 0) errors.push(`${src}\n${r.stderr}`);
    });
    if (errors.length) throw new Error(`LVGL PSP build failed:\n${errors.slice(0, 3).join("\n")}`);
    const tmp = `${lib}.tmp`;
    rmSync(tmp, { force: true });
    const r = await run([AR, "rcs", tmp, ...objs.sort()]);
    if (r.code !== 0) throw new Error(`llvm-ar: ${r.stderr}`);
    renameSync(tmp, lib);
    return lib;
  });
}

/** Sum of .data + .bss (+ .sdata/.sbss) sizes of the app's objects. */
export async function appStaticBytes(objs: string[]): Promise<number> {
  let total = 0;
  for (const o of objs) {
    const r = await run([join(LLVM_BIN, "llvm-size"), "-A", o]);
    if (r.code !== 0) continue;
    for (const line of r.stdout.split(/\r?\n/)) {
      const m = line.match(/^\.(s?data|s?bss)(\.\S*)?\s+(\d+)/);
      if (m) total += Number(m[3]);
    }
  }
  return total;
}

export async function buildLvglPspApp(workspaceDir: string, outdir: string): Promise<PspBuildResult> {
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
    const sdk = await ensureSdkLibs();
    writeLinkScript(sdk.dir);
    const lvgl = await ensurePspLvglLib();
    const lld = await rustLld();
    const objDir = join(outdir, "obj");
    rmSync(objDir, { recursive: true, force: true });
    mkdirSync(objDir, { recursive: true });

    // App sources (same files the simulator build compiles; no op wrappers here).
    const appObjs: string[] = [];
    let failed = false;
    await pool(appSources(workspaceDir), Math.max(2, cpus().length), async (src) => {
      const obj = join(objDir, "app__" + relative(workspaceDir, src).replace(/[\\/]/g, "__").replace(/\.c$/, ".o"));
      appObjs.push(obj);
      const r = await run([CC, ...PSP_CFLAGS, ...includes([`-I${join(workspaceDir, "src")}`]), "-c", src, "-o", obj], workspaceDir);
      if (r.stderr.trim()) stderr += r.stderr;
      if (r.code !== 0) failed = true;
    });
    if (failed) return fail("PSP build FAILED: app sources did not compile\n");
    const staticBytes = await appStaticBytes(appObjs);

    const platform: [string, string[]][] = [
      [join(NATIVE_DIR, "pk/pk_platform.c"), []],
      [join(NATIVE_DIR, "pk/pk_scroller.c"), []],
      [join(NATIVE_DIR, "hosts/psp_host.c"), [`-DAX333_APP_STATIC_BYTES=${staticBytes}u`]],
      [join(NATIVE_DIR, "psp/crt.c"), []],
      [join(NATIVE_DIR, "psp/pk_libc.c"), ["-ffreestanding", "-fno-builtin"]],
      [join(NATIVE_DIR, "psp/pk_libm.c"), ["-ffreestanding", "-fno-builtin", "-fno-math-errno"]],
    ];
    const platObjs: string[] = [];
    for (const [src, extra] of platform) {
      const obj = join(objDir, "pk__" + src.split("/").pop()!.replace(/\.c$/, ".o"));
      platObjs.push(obj);
      const r = await run([CC, ...PSP_CFLAGS, ...extra, ...includes(), "-c", src, "-o", obj]);
      if (r.code !== 0) return fail(`PSP platform build failed (${src}):\n${r.stderr}`);
    }

    mkdirSync(outdir, { recursive: true });
    const elf = join(outdir, "app.elf");
    const link = await run([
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
    ], undefined, lld.env);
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
