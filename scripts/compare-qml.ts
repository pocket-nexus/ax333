// Aggregates the QML (Qt Quick 6) track across repeated runs and places it on the
// published DeepSeek-Flash leaderboards (results/summary.json `deepseek1214`,
// results/native-stacks-deepseek.json), using the published scoring formulas
// (scripts/summarize.ts, scripts/compare-lvgl-all.ts):
//   Raw    = weighted check %
//   Modern = perfGatePassed ? Raw : Raw * 0.5
//   333MHz = not available for QML (no PSP port)
//
// Usage: bun scripts/compare-qml.ts [--fails] <runDir>...

import { existsSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

const TASKS = ["clear", "linear", "lody", "affine"] as const;
const args = process.argv.slice(2);
const showFails = args.includes("--fails");
const runDirs = args.filter((a) => !a.startsWith("--"));
if (runDirs.length === 0) {
  console.error("usage: bun scripts/compare-qml.ts [--fails] <runDir>...");
  process.exit(2);
}
const ROOT = resolve(import.meta.dir, "..");

interface Check {
  id: string;
  phase: number;
  passed: boolean;
  weight: number;
  detail?: string;
}
interface Cell {
  task: string;
  run: string;
  passed: number;
  total: number;
  raw: number;
  modern: number;
  perf: boolean;
  perfFailures: string[];
  idleOps: number;
  actOps: number;
  nodes: number;
  turns: number;
  tokM: number;
  outK: number;
  min: number;
  loc: number;
  fails: Check[];
}

const cells: Cell[] = [];
for (const task of TASKS) {
  for (const dir of runDirs) {
    const p = join(dir, task, "qml", "report.json");
    if (!existsSync(p)) continue;
    const r = JSON.parse(readFileSync(p, "utf8"));
    const g = r.finalGrade;
    const checks = (g.checks ?? []) as Check[];
    const earned = checks.reduce((s, c) => s + (c.passed ? c.weight : 0), 0);
    const max = checks.reduce((s, c) => s + c.weight, 0) || 1;
    const raw = (earned / max) * 100;
    const perf = Boolean(g.perfGatePassed);
    const phases = r.phases as any[];
    const last = phases[phases.length - 1];
    cells.push({
      task,
      run: basename(dir),
      passed: checks.filter((c) => c.passed).length,
      total: checks.length,
      raw,
      modern: perf ? raw : raw * 0.5,
      perf,
      perfFailures: g.perfGateFailures ?? [],
      idleOps: g.telemetry?.idleOpsPerFrame ?? NaN,
      actOps: g.telemetry?.gestureOpsPerFrame ?? NaN,
      nodes: g.telemetry?.liveNodes ?? NaN,
      turns: phases.reduce((s, x) => s + x.agent.turns, 0),
      tokM: phases.reduce((s, x) => s + (x.agent.totalTokens ?? 0), 0) / 1e6,
      outK: phases.reduce((s, x) => s + (x.agent.outputTokens ?? 0), 0) / 1e3,
      min: phases.reduce((s, x) => s + (x.agent.durationMs ?? 0), 0) / 60000,
      loc: last.code?.nonEmptyLines ?? last.code?.lines ?? 0,
      fails: checks.filter((c) => !c.passed),
    });
  }
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const sd = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
};
const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "—");

console.log("## QML per task\n");
console.log("| Task | n | Checks | Raw ± SD | Modern ± SD | Perf | Idle op/f | Active op/f | Nodes | Turns | Tok (M) | Out (k) | Min | LOC |");
console.log("|---|---:|---:|---:|---:|:---:|---:|---:|---:|---:|---:|---:|---:|---:|");
for (const task of TASKS) {
  const cs = cells.filter((c) => c.task === task);
  if (!cs.length) continue;
  console.log(
    `| ${task} | ${cs.length} | ${mean(cs.map((c) => c.passed)).toFixed(1)}/${cs[0]!.total} | ${f1(mean(cs.map((c) => c.raw)))} ± ${f1(sd(cs.map((c) => c.raw)))} | ${f1(mean(cs.map((c) => c.modern)))} ± ${f1(sd(cs.map((c) => c.modern)))} | ${cs.filter((c) => c.perf).length}/${cs.length} | ${f1(mean(cs.map((c) => c.idleOps)))} | ${f1(mean(cs.map((c) => c.actOps)))} | ${mean(cs.map((c) => c.nodes)).toFixed(0)} | ${mean(cs.map((c) => c.turns)).toFixed(0)} | ${mean(cs.map((c) => c.tokM)).toFixed(2)} | ${mean(cs.map((c) => c.outK)).toFixed(0)} | ${f1(mean(cs.map((c) => c.min)))} | ${mean(cs.map((c) => c.loc)).toFixed(0)} |`,
  );
}

// Macro average: mean over runs of the 4-task mean (as in the published leaderboards).
const runs = [...new Set(cells.map((c) => c.run))];
const byRun = runs.map((run) => {
  const rs = cells.filter((c) => c.run === run);
  return {
    run,
    tasks: rs.length,
    raw: mean(rs.map((x) => x.raw)),
    modern: mean(rs.map((x) => x.modern)),
    checks: rs.reduce((s, x) => s + x.passed, 0),
    total: rs.reduce((s, x) => s + x.total, 0),
    tokM: rs.reduce((s, x) => s + x.tokM, 0),
  };
});
console.log("\n## QML per run\n");
console.log("| Run | Tasks | Checks | Raw | Modern | Tokens (M) |");
console.log("|---|---:|---:|---:|---:|---:|");
for (const r of byRun) console.log(`| ${r.run} | ${r.tasks} | ${r.checks}/${r.total} | ${f1(r.raw)} | ${f1(r.modern)} | ${r.tokM.toFixed(2)} |`);

const qml = {
  raw: mean(byRun.map((x) => x.raw)),
  rawSd: sd(byRun.map((x) => x.raw)),
  modern: mean(byRun.map((x) => x.modern)),
  modernSd: sd(byRun.map((x) => x.modern)),
  checks: mean(byRun.map((x) => x.checks)),
  perf: `${cells.filter((c) => c.perf).length}/${cells.length}`,
  tokPerTask: mean(cells.map((c) => c.tokM)),
};

// Published DeepSeek-Flash 1214 leaderboard (8 PocketJS frameworks, n=3 each).
const summary = JSON.parse(readFileSync(join(ROOT, "results/summary.json"), "utf8"));
const ds1214 = summary.deepseek1214 as any[];
// Native stacks (C + LVGL, hd, MoonBit) — earlier DeepSeek-Flash build (results/native-stacks-deepseek.json).
const native = JSON.parse(readFileSync(join(ROOT, "results/native-stacks-deepseek.json"), "utf8"));
const nativeRows: { fw: string; label: string; raw: number; modern: number; p333: number; perf: string; tok: number; n: number; checks: number }[] = [];
for (const fw of ["lvgl", "hd", "moonbit"]) {
  const ts = (native.trials as any[]).filter((t) => t.framework === fw);
  if (!ts.length) continue;
  const rs = [...new Set(ts.map((t) => t.runId))];
  // Same formulas as scripts/summarize.ts (rawScore in this file is a different composite).
  const scoreOf = (t: any) => {
    const cs = (t.checks ?? []) as { passed: boolean; weight: number }[];
    const max = cs.reduce((a, c) => a + c.weight, 0) || 1;
    const raw = (cs.reduce((a, c) => a + (c.passed ? c.weight : 0), 0) / max) * 100;
    const modern = t.perfGatePassed ? raw : raw * 0.5;
    const m = t.pspGate?.metrics;
    const p333 =
      t.buildOk && m
        ? modern *
          Math.min(1, 16667 / Math.max(1, m.avg_work_us)) *
          Math.min(1, 45000 / Math.max(1, m.max_work_us)) *
          Math.min(1, (8 * 1024 * 1024) / Math.max(1, m.arena_bump_bytes))
        : 0;
    return { raw, modern, p333 };
  };
  const per = rs.map((id) => {
    const xs = ts.filter((t) => t.runId === id).map((t) => ({ ...scoreOf(t), passed: t.passedChecks as number }));
    return {
      raw: mean(xs.map((x) => x.raw)),
      modern: mean(xs.map((x) => x.modern)),
      p333: mean(xs.map((x) => x.p333)),
      checks: xs.reduce((s, x) => s + x.passed, 0),
    };
  });
  nativeRows.push({
    fw,
    label: ts[0].label,
    raw: mean(per.map((x) => x.raw)),
    modern: mean(per.map((x) => x.modern)),
    p333: mean(per.map((x) => x.p333)),
    perf: `${ts.filter((t) => t.perfGatePassed).length}/${ts.length}`,
    tok: mean(ts.map((t) => t.totalTokens / 1e6)),
    n: rs.length,
    checks: mean(per.map((x) => x.checks)),
  });
}

type Row = { label: string; raw: number; modern: number; p333: string; checks: string; perf: string; tok: string; note: string };
const rows: Row[] = [
  ...ds1214.map((f) => ({
    label: `${f.label} (\`${f.fw}\`)`,
    raw: f.rawAvg,
    modern: f.modernAvg,
    p333: f1(f.physics333Avg),
    checks: `${f.checksPassed}/69`,
    perf: `${f.perfPassCount}/${f.perfTotal}`,
    tok: (f.avgTokensPerTask / 1e6).toFixed(1),
    note: "PocketJS, 1214 n=3",
  })),
  ...nativeRows.map((f) => ({
    label: `${f.label} (\`${f.fw}\`)`,
    raw: f.raw,
    modern: f.modern,
    p333: f1(f.p333),
    checks: `${f.checks.toFixed(1)}/69`,
    perf: f.perf,
    tok: f.tok.toFixed(1),
    note: `native, pre-1214 n=${f.n}`,
  })),
  {
    label: "**QML / Qt Quick 6.12 (`qml`)**",
    raw: qml.raw,
    modern: qml.modern,
    p333: "n/a (no PSP)",
    checks: `${qml.checks.toFixed(1)}/69`,
    perf: qml.perf,
    tok: qml.tokPerTask.toFixed(1),
    note: `Qt host, n=${runs.length}${runs.length > 1 ? ` (±${qml.modernSd.toFixed(1)} Modern SD)` : ""}`,
  },
];
rows.sort((a, b) => b.modern - a.modern);
console.log("\n## Modern-hardware leaderboard (DeepSeek-Flash)\n");
console.log("| # | Stack | Modern | Raw | 333MHz | Checks | Perf gate | Tok/task (M) | Source |");
console.log("|---:|---|---:|---:|---:|---:|:---:|---:|---|");
rows.forEach((r, i) =>
  console.log(`| ${i + 1} | ${r.label} | ${f1(r.modern)} | ${f1(r.raw)} | ${r.p333} | ${r.checks} | ${r.perf} | ${r.tok} | ${r.note} |`),
);

// Per-task Modern vs the 1214 frameworks.
console.log("\n## Per-task Modern (1214 n=3 means vs QML)\n");
const fws = ds1214.map((f) => f.fw as string);
console.log(`| Task | ${ds1214.map((f) => f.label).join(" | ")} | **QML** |`);
console.log(`|---|${fws.map(() => "---:").join("|")}|---:|`);
for (const task of TASKS) {
  const q = cells.filter((c) => c.task === task);
  console.log(
    `| ${task} | ${ds1214.map((f) => f1(f.cells?.[task]?.modernPct ?? NaN)).join(" | ")} | **${q.length ? f1(mean(q.map((c) => c.modern))) : "—"}** |`,
  );
}

if (showFails) {
  console.log("\n## Failed checks and perf-gate failures\n");
  for (const c of cells) {
    if (!c.fails.length && c.perf) continue;
    console.log(`### ${c.run} / ${c.task}: ${c.passed}/${c.total}, perf ${c.perf ? "PASS" : "FAIL"}`);
    for (const p of c.perfFailures) console.log(`- perf: ${p}`);
    for (const f of c.fails) console.log(`- P${f.phase} ${f.id} (w${f.weight}): ${(f.detail ?? "").replace(/\s+/g, " ").slice(0, 400)}`);
    console.log("");
  }
}
