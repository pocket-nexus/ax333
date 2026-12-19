// Build tooling for the AX333 QML (Qt Quick) track.
//
//   - The simulator host (host/qml_host.cpp) is compiled once against the
//     installed Qt 6 into a cached shared library under ~/.cache/ax333-qml/.
//   - A QML app needs no compilation: `build` copies src/ into the output
//     directory and boots it once in the host to surface load errors
//     (syntax errors, unknown types / properties, failed imports).
//   - `check` runs qmllint over src/**/*.qml with the Pocket module on the
//     import path, then the same load test.

import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative, resolve } from "node:path";

export const QML_NATIVE_DIR = resolve(import.meta.dir);
export const QML_IMPORT_DIR = join(QML_NATIVE_DIR, "imports");
const CACHE_ROOT = process.env.AX333_QML_CACHE || join(homedir(), ".cache/ax333-qml");
const CXX = process.env.AX333_HOST_CXX || "/usr/bin/clang++";

/** Qt 6 install (Homebrew kegs by default). */
export const QT_BASE = process.env.AX333_QT_BASE || "/opt/homebrew/opt/qtbase";
export const QT_DECL = process.env.AX333_QT_DECLARATIVE || "/opt/homebrew/opt/qtdeclarative";

export function qtVersion(): string {
  const hdr = join(QT_BASE, "lib/QtCore.framework/Headers/qtcore-config.h");
  const dir = join(QT_BASE, "lib/QtCore.framework/Headers");
  for (const name of existsSync(dir) ? readdirSync(dir) : []) {
    if (/^\d+\.\d+\.\d+$/.test(name)) return name;
  }
  throw new Error(`Qt 6 not found under ${QT_BASE} (${hdr}); install with \`brew install qtdeclarative\``);
}

export function qmllintPath(): string {
  for (const p of [join(QT_DECL, "bin/qmllint"), "/opt/homebrew/bin/qmllint"]) {
    if (existsSync(p)) return p;
  }
  return "qmllint";
}

function sha(parts: string[]): string {
  const h = createHash("sha256");
  for (const p of parts) h.update(p).update("\0");
  return h.digest("hex").slice(0, 16);
}

let hostPromise: Promise<string> | null = null;

/** Builds (once, cached by source + Qt version) the host shared library. */
export function ensureQmlHost(): Promise<string> {
  if (!hostPromise) hostPromise = buildHost();
  return hostPromise;
}

async function buildHost(): Promise<string> {
  const ver = qtVersion();
  const src = join(QML_NATIVE_DIR, "host/qml_host.cpp");
  const key = sha([readFileSync(src, "utf8"), ver, QT_BASE, QT_DECL, CXX]);
  const outDir = join(CACHE_ROOT, key);
  const out = join(outDir, "qml_host.dylib");
  if (existsSync(out)) return out;
  mkdirSync(outDir, { recursive: true });
  const fw = (keg: string, name: string) => join(keg, `lib/${name}.framework`);
  const incs: string[] = [];
  for (const [keg, mod] of [
    [QT_BASE, "QtCore"],
    [QT_BASE, "QtGui"],
    [QT_DECL, "QtQml"],
    [QT_DECL, "QtQuick"],
    [QT_DECL, "QtQmlModels"],
    [QT_DECL, "QtQmlMeta"],
  ] as const) {
    const h = join(fw(keg, mod), "Headers");
    if (!existsSync(h)) continue;
    incs.push(`-I${h}`, `-I${join(h, ver)}`, `-I${join(h, ver, mod)}`);
  }
  // Header-only modules (QtQmlIntegration) live under include/, not in a framework.
  for (const keg of [QT_DECL, QT_BASE]) {
    const inc = join(keg, "include");
    if (existsSync(inc)) incs.push(`-I${inc}`);
  }
  const tmp = `${out}.${process.pid}.tmp`;
  const args = [
    CXX,
    "-std=c++20",
    "-O2",
    "-g0",
    "-fPIC",
    "-shared",
    "-fvisibility=hidden",
    "-Wno-deprecated-declarations",
    `-F${join(QT_BASE, "lib")}`,
    `-F${join(QT_DECL, "lib")}`,
    ...incs,
    src,
    "-framework",
    "QtCore",
    "-framework",
    "QtGui",
    "-framework",
    "QtQml",
    "-framework",
    "QtQuick",
    "-o",
    tmp,
  ];
  const proc = Bun.spawn(args, { stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (code !== 0) {
    hostPromise = null;
    throw new Error(`QML host build failed:\n${stdout}\n${stderr}`);
  }
  renameSync(tmp, out);
  return out;
}

/** Source files that make up a QML app (counted as bundle bytes). */
export function collectQmlSources(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) collectQmlSources(full, out);
    else if (/\.(qml|js|mjs)$/.test(name) || name === "qmldir") out.push(full);
  }
  return out;
}

export interface QmlBuildResult {
  ok: boolean;
  /** Path to the copied entry (outdir/src/main.qml). */
  mainPath: string;
  bytes: number;
  stdout: string;
  stderr: string;
  durationMs: number;
}

/** Boots the app once in a throwaway subprocess and returns its load log. */
async function loadTest(
  mainPath: string,
  width: number,
  height: number,
  strict = false,
): Promise<{ ok: boolean; log: string }> {
  const script = join(QML_NATIVE_DIR, "load-test.ts");
  const args = [process.execPath, script, mainPath, String(width), String(height), ...(strict ? ["--strict"] : [])];
  const proc = Bun.spawn(args, {
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { ok: code === 0, log: (stdout + stderr).trim() };
}

export async function buildQmlApp(
  workspaceDir: string,
  outdir: string,
  viewport: { width: number; height: number } = { width: 320, height: 480 },
): Promise<QmlBuildResult> {
  const start = performance.now();
  const srcDir = join(workspaceDir, "src");
  const entry = join(srcDir, "main.qml");
  const done = (ok: boolean, stdout: string, stderr: string, mainPath = "", bytes = 0): QmlBuildResult => ({
    ok,
    mainPath,
    bytes,
    stdout,
    stderr,
    durationMs: Math.round(performance.now() - start),
  });
  if (!existsSync(entry)) return done(false, "", "src/main.qml not found");
  try {
    await ensureQmlHost();
  } catch (err) {
    return done(false, "", err instanceof Error ? err.message : String(err));
  }
  rmSync(outdir, { recursive: true, force: true });
  mkdirSync(outdir, { recursive: true });
  cpSync(srcDir, join(outdir, "src"), {
    recursive: true,
    filter: (p) => !relative(srcDir, p).split("/").some((seg) => seg.startsWith(".") || seg === "node_modules"),
  });
  const mainPath = join(outdir, "src/main.qml");
  let bytes = 0;
  for (const f of collectQmlSources(join(outdir, "src"))) bytes += statSync(f).size;
  const res = await loadTest(mainPath, viewport.width, viewport.height);
  if (!res.ok) return done(false, "", res.log || "QML load failed", mainPath, bytes);
  return done(true, res.log, "", mainPath, bytes);
}

export async function checkQmlApp(
  workspaceDir: string,
  viewport: { width: number; height: number } = { width: 320, height: 480 },
): Promise<{ ok: boolean; output: string }> {
  const srcDir = join(workspaceDir, "src");
  const files = collectQmlSources(srcDir).filter((f) => f.endsWith(".qml"));
  if (files.length === 0) return { ok: false, output: "no .qml files under src/" };
  const proc = Bun.spawn([qmllintPath(), "-I", QML_IMPORT_DIR, "-I", srcDir, ...files], {
    cwd: workspaceDir,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  let lint = (stdout + stderr).replaceAll(`${workspaceDir}/`, "").trim();
  const lines = lint.split("\n");
  if (lines.length > 80) lint = [...lines.slice(0, 80), `... (${lines.length - 80} more qmllint lines)`].join("\n");
  // qmllint exits non-zero only for errors (syntax errors, failed imports); warnings are advisory.
  const lintErrors = code !== 0;
  const entry = join(srcDir, "main.qml");
  let load = { ok: true, log: "" };
  if (existsSync(entry)) load = await loadTest(entry, viewport.width, viewport.height, true);
  else load = { ok: false, log: "src/main.qml not found" };
  const output = [lint && `qmllint:\n${lint}`, load.log && `load:\n${load.log}`].filter(Boolean).join("\n");
  return { ok: !lintErrors && load.ok, output };
}
