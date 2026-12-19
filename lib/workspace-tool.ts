// Developer verification commands invoked by the coding agent inside its
// isolated workspace (`bun run check`, `bun run build`, `bun run sim`).
//
// Gives every framework identical fast feedback:
//   - check: TypeScript check (+ Svelte compiler check for .svelte files)
//   - build: Compiles the PocketJS bundle into `.eval-dist/`
//   - sim:   Boots the compiled bundle on PocketJS's WASM simulator, steps
//            10 frames, prints all visible texts in the native tree + non-black
//            pixel count (never exposes hidden grading tests!).

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { compile as svelteCompile } from "svelte/compiler";
import { compileRezorSource } from "../adapters/rezor/build.ts";
import { ADAPTERS, isNativeFramework, isNativeLvglFramework, type FrameworkId } from "../adapters/registry.ts";
import { AX333_ROOT } from "./pocket-root.ts";
import { bootBundle, type EvalSimWorld } from "./sim-runner.ts";
import { checkLvglApp } from "../native/lvgl/build.ts";
import { checkHdApp, checkMoonbitApp } from "../native/lvgl/wasm-build.ts";
import { bootLvglApp } from "../native/lvgl/sim-world.ts";
import { checkQmlApp } from "../native/qml/build.ts";
import { bootQmlApp } from "../native/qml/sim-world.ts";

const EVAL_ROOT = AX333_ROOT;

function collectTexts(node: any, out: string[] = []): string[] {
  if (!node || typeof node !== "object") return out;
  if (typeof node.x === "string" && node.x.length > 0) out.push(node.x);
  if (Array.isArray(node.k)) {
    for (const child of node.k) collectTexts(child, out);
  }
  return out;
}

function collectFiles(dir: string, ext: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) collectFiles(full, ext, out);
    else if (extname(name) === ext) out.push(full);
  }
  return out;
}

async function runCheck(fw: FrameworkId, cwd: string, viewport: { width: number; height: number }): Promise<number> {
  if (isNativeFramework(fw)) {
    const res =
      fw === "qml"
        ? await checkQmlApp(cwd, viewport)
        : fw === "hd"
          ? await checkHdApp(cwd)
          : fw === "moonbit"
            ? await checkMoonbitApp(cwd)
            : await checkLvglApp(cwd);
    if (res.output.trim()) process.stderr.write(res.output + "\n");
    if (res.ok) {
      console.log(`check OK (${fw})`);
      return 0;
    }
    console.error(`check FAILED (${fw})`);
    return 1;
  }
  let ok = true;

  // For Svelte, compile every .svelte file first to catch template/rune errors.
  if (fw === "svelte") {
    const svelteFiles = collectFiles(join(cwd, "src"), ".svelte");
    for (const file of svelteFiles) {
      try {
        svelteCompile(readFileSync(file, "utf8"), {
          filename: file,
          generate: "client",
          runes: true,
          dev: false,
          experimental: { customRenderer: "@pocketjs/svelte-adapter/renderer" },
        } as any);
      } catch (err: any) {
        console.error(`Svelte compile error in ${file}:\n${err?.message || String(err)}`);
        ok = false;
      }
    }
  }

  // For Rezor, compile every .tsx/.jsx file first to catch Rezor template/compiler errors.
  if (fw === "rezor") {
    const rezorFiles = [
      ...collectFiles(join(cwd, "src"), ".tsx"),
      ...collectFiles(join(cwd, "src"), ".jsx"),
    ];
    for (const file of rezorFiles) {
      try {
        compileRezorSource(readFileSync(file, "utf8"), file);
      } catch (err: any) {
        console.error(`Rezor compile error in ${file}:\n${err?.message || String(err)}`);
        ok = false;
      }
    }
  }

  // Run tsc --noEmit against the workspace tsconfig.json
  const tscBin = join(EVAL_ROOT, "node_modules/.bin/tsc");
  const proc = Bun.spawn([tscBin, "--noEmit", "-p", join(cwd, "tsconfig.json")], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (stdout.trim()) process.stdout.write(stdout);
  if (stderr.trim()) process.stderr.write(stderr);
  if (code !== 0) ok = false;

  if (ok) {
    console.log(`check OK (${fw})`);
    return 0;
  }
  return 1;
}

function countNodes(node: any): number {
  if (!node || typeof node !== "object") return 0;
  let total = 1;
  if (Array.isArray(node.k)) {
    for (const child of node.k) total += countNodes(child);
  }
  return total;
}

async function runBuild(
  fw: FrameworkId,
  cwd: string,
  density: number,
  viewport: { width: number; height: number },
): Promise<number> {
  const outdir = join(cwd, ".eval-dist");
  const res = await ADAPTERS[fw].build(cwd, outdir, { density, viewport });
  if (res.stdout.trim()) process.stdout.write(res.stdout + "\n");
  if (res.stderr.trim()) process.stderr.write(res.stderr + "\n");
  if (!res.ok) {
    console.error(`build FAILED (${fw})`);
    return 1;
  }
  if (fw === "qml") {
    console.log(`build OK (${fw}): ${res.jsBytes}B QML/JS sources (${res.durationMs}ms)`);
    return 0;
  }
  if (isNativeLvglFramework(fw)) {
    console.log(`build OK (${fw}): ${res.jsBytes}B native app (${res.durationMs}ms)`);
    return 0;
  }
  console.log(`build OK (${fw}): ${res.jsBytes}B js, ${res.pakBytes}B pak (${res.durationMs}ms)`);
  return 0;
}

async function runSim(
  fw: FrameworkId,
  cwd: string,
  viewport: { width: number; height: number; rasterDensity: number },
): Promise<number> {
  const outdir = join(cwd, ".eval-dist");
  const res = await ADAPTERS[fw].build(cwd, outdir, { density: viewport.rasterDensity, viewport });
  if (!res.ok) {
    if (res.stderr.trim()) process.stderr.write(res.stderr + "\n");
    console.error(`sim: build failed (${fw})`);
    return 1;
  }
  try {
    const qmlWorld = fw === "qml" ? await bootQmlApp({ mainPath: res.jsPath, viewport }) : null;
    const world: EvalSimWorld = qmlWorld
      ? qmlWorld
      : isNativeLvglFramework(fw)
      ? await bootLvglApp({ dylibPath: res.jsPath, viewport })
      : await bootBundle({
          jsPath: res.jsPath,
          pakPath: res.pakPath,
          hz: 60,
          viewport,
        });
    for (let i = 0; i < 6; i++) {
      world.frame(0);
      for (let t = 0; t < world.ticksPerFrame; t++) world.tick();
      for (let m = 0; m < 4; m++) await Promise.resolve();
    }
    world.resetOpCounts();
    for (let i = 0; i < 10; i++) {
      world.frame(0);
      for (let t = 0; t < world.ticksPerFrame; t++) world.tick();
      for (let m = 0; m < 4; m++) await Promise.resolve();
    }
    const counts = world.getOpCounts();
    let opSum = 0;
    for (const [k, v] of Object.entries(counts)) {
      if (k !== "hitTest" && k !== "hitTestBounds") opSum += v;
    }
    const idleOps = opSum / 10;
    const tree = world.getTree();
    const texts = collectTexts(tree);
    const liveNodes = countNodes(tree);
    const px = world.render();
    let nonBlack = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i] > 5 || px[i + 1] > 5 || px[i + 2] > 5) nonBlack++;
    }
    const qmlLog = qmlWorld ? qmlWorld.takeLog().trim() : "";
    world.dispose();
    if (qmlLog) console.log(`QML log:\n${qmlLog.split("\n").slice(0, 60).join("\n")}`);
    console.log(
      `sim OK (${fw}): viewport=${viewport.width}x${viewport.height}@${viewport.rasterDensity}x liveNodes=${liveNodes} ${isNativeFramework(fw) ? "idleUiOpsPerFrame" : "idleOpsPerFrame"}=${idleOps.toFixed(1)} nonBlackPixels=${nonBlack}/${px.length / 4} texts=${JSON.stringify(texts.slice(0, 30))}`,
    );
    return 0;
  } catch (err: any) {
    console.error(`sim RUNTIME ERROR (${fw}):`, err?.stack || String(err));
    return 1;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const [cmd, fwArg] = args;
  const fw = fwArg as FrameworkId;
  if (!cmd || !fw || !(fw in ADAPTERS)) {
    console.error("usage: bun workspace-tool.ts <check|build|sim> <framework> [--viewport=WxH] [--density=N]");
    process.exit(2);
  }
  let width = 320;
  let height = 480;
  let density = 2;
  for (const a of args.slice(2)) {
    if (a.startsWith("--viewport=")) {
      const [w, h] = a.slice("--viewport=".length).split("x").map(Number);
      if (w > 0 && h > 0) {
        width = w;
        height = h;
      }
    } else if (a.startsWith("--density=")) {
      const d = Number(a.slice("--density=".length));
      if (d > 0) density = d;
    }
  }
  const cwd = process.cwd();
  const code =
    cmd === "check"
      ? await runCheck(fw, cwd, { width, height })
      : cmd === "build"
        ? await runBuild(fw, cwd, density, { width, height })
        : cmd === "sim"
          ? await runSim(fw, cwd, { width, height, rasterDensity: density })
          : 2;
  process.exit(code);
}

main();
