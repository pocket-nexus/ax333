#!/usr/bin/env bun
// Re-grade a finished run with the current graders, without rebuilding any
// workspace or asking any agent again. Each trial's final bundle
// (`<task>/<fw>/grade-p3-dist`) goes through its grader in a fresh process,
// under the run's own difficulty, and the result lands in a sibling run
// directory that scripts/summarize.ts reads like the original. The PSP gate
// is copied from the original grade: PPSSPP measured the same bundle, and the
// WASM graders do not change what it measured.
//
//   bun scripts/regrade.ts --run=.ax333-runs/<id> [--out=.ax333-runs/<id>-regraded] [--jobs=4]

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ADAPTERS, type FrameworkId } from "../adapters/registry.ts";
import { DIFFICULTY_PRESETS, type DifficultyConfig } from "../lib/difficulty.ts";
import { AX333_ROOT } from "../lib/pocket-root.ts";

const TASKS = ["clear", "linear", "lody", "affine"] as const;
type TaskName = (typeof TASKS)[number];

const args = process.argv.slice(2);

if (args[0] === "--one") {
  // Child: grade one bundle. The adapter's build step hands back the bundle
  // the trial already built, so the grader sees exactly what was published.
  const [, task, fw, dist, difficultyJson] = args as [string, TaskName, FrameworkId, string, string];
  if (fw === "qml") {
    // QML trials publish their copied sources; the entry is the bundle.
    const mainQml = join(dist, "src", "main.qml");
    if (!existsSync(mainQml)) throw new Error(`regrade: no src/main.qml in ${dist}`);
    (ADAPTERS[fw] as { build: unknown }).build = async () => ({
      ok: true,
      jsPath: mainQml,
      pakPath: "",
      stdout: "",
      stderr: "",
    });
  } else {
    const files = readdirSync(dist);
    const js = files.find((f) => f.endsWith(".js"));
    const pak = files.find((f) => f.endsWith(".pak"));
    if (!js || !pak) throw new Error(`regrade: no bundle in ${dist}`);
    (ADAPTERS[fw] as { build: unknown }).build = async () => ({
      ok: true,
      jsPath: join(dist, js),
      pakPath: join(dist, pak),
      stdout: "",
      stderr: "",
    });
  }
  const difficulty: DifficultyConfig = { ...JSON.parse(difficultyJson), pspGate: "off" };
  const graders = {
    clear: async () => (await import("../graders/clear-grader.ts")).gradeWorkspace,
    linear: async () => (await import("../graders/linear-grader.ts")).gradeLinearWorkspace,
    lody: async () => (await import("../graders/lody-grader.ts")).gradeLodyWorkspace,
    affine: async () => (await import("../graders/affine-grader.ts")).gradeAffineWorkspace,
  };
  const grade = await (await graders[task]())(fw, dist, dist, 3, difficulty);
  process.stdout.write("REGRADE " + JSON.stringify(grade) + "\n");
  process.exit(0);
}

const getArg = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const runArg = getArg("run");
if (!runArg) {
  console.error("usage: bun scripts/regrade.ts --run=.ax333-runs/<id> [--out=<dir>] [--jobs=4]");
  process.exit(2);
}
const runDir = resolve(AX333_ROOT, runArg);
const outDir = resolve(AX333_ROOT, getArg("out") ?? `${runArg}-regraded`);
const jobs = Math.max(1, Number(getArg("jobs") ?? 4));

interface Trial { task: TaskName; fw: FrameworkId; dir: string }
const trials: Trial[] = [];
for (const task of TASKS) {
  if (!existsSync(join(runDir, task))) continue;
  for (const fw of readdirSync(join(runDir, task)).sort()) {
    const dir = join(runDir, task, fw);
    if (existsSync(join(dir, "report.json")) || existsSync(join(dir, "p3-grade.json"))) {
      trials.push({ task, fw: fw as FrameworkId, dir });
    }
  }
}

type Grade = { checks: { id: string; passed: boolean }[]; perfGatePassed?: boolean; pspGate?: unknown; buildOk?: boolean };

async function regrade(t: Trial): Promise<string> {
  const reportPath = join(t.dir, "report.json");
  const report = existsSync(reportPath) ? JSON.parse(readFileSync(reportPath, "utf8")) : null;
  const before: Grade = report ? report.finalGrade : JSON.parse(readFileSync(join(t.dir, "p3-grade.json"), "utf8"));
  const difficulty: DifficultyConfig = report?.difficulty ?? DIFFICULTY_PRESETS.hard;
  const dist = join(t.dir, "grade-p3-dist");
  const target = join(outDir, t.task, t.fw);
  mkdirSync(target, { recursive: true });

  let after: Grade = before;
  let note = "kept: no final bundle";
  if (before.buildOk !== false && existsSync(dist)) {
    const child = Bun.spawn([process.execPath, import.meta.path, "--one", t.task, t.fw, dist, JSON.stringify(difficulty)], {
      cwd: AX333_ROOT,
      stdout: "pipe",
      stderr: "pipe",
    });
    const out = await new Response(child.stdout).text();
    const err = await new Response(child.stderr).text();
    await child.exited;
    const line = out.split("\n").find((l) => l.startsWith("REGRADE "));
    if (!line) throw new Error(`regrade ${t.task}/${t.fw} failed:\n${err.slice(-2000)}`);
    after = { ...JSON.parse(line.slice("REGRADE ".length)), pspGate: before.pspGate };
    const was = new Map(before.checks.map((c) => [c.id, c.passed]));
    const flips = after.checks.filter((c) => was.get(c.id) !== c.passed).map((c) => `${c.passed ? "+" : "-"}${c.id}`);
    const perf = before.perfGatePassed === after.perfGatePassed ? "" : ` perf ${before.perfGatePassed}→${after.perfGatePassed}`;
    const count = (g: Grade) => `${g.checks.filter((c) => c.passed).length}/${g.checks.length}`;
    note = `${count(before)} → ${count(after)}${perf}${flips.length ? " " + flips.join(" ") : ""}`;
  }

  if (report) writeFileSync(join(target, "report.json"), JSON.stringify({ ...report, finalGrade: after }, null, 2) + "\n");
  else writeFileSync(join(target, "p3-grade.json"), JSON.stringify(after, null, 2) + "\n");
  return `${t.task}/${t.fw}: ${note}`;
}

mkdirSync(outDir, { recursive: true });
for (const f of readdirSync(runDir)) if (f.endsWith(".json")) cpSync(join(runDir, f), join(outDir, f));
const queue = [...trials];
const lines: string[] = [];
await Promise.all(
  Array.from({ length: jobs }, async () => {
    for (let t = queue.shift(); t; t = queue.shift()) {
      const line = await regrade(t);
      lines.push(line);
      console.log(line);
    }
  }),
);
console.log(`Regraded ${lines.length} trials from ${runDir} into ${outDir}`);
