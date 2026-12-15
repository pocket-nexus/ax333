// Aggregates the C + LVGL vs PocketJS + SolidJS comparison on `clear`
// (DeepSeek-Flash + pi, hard preset) across repeated runs, using the
// published AX333 scoring (scripts/summarize.ts):
//   rawPct        = earned check weight / max weight * 100
//   modernPct     = perfPass ? rawPct : rawPct * 0.5
//   physics333Pct = modernPct * min(1, 16667/avg_work_us) * min(1, 45000/max_work_us) * min(1, 8MB/arena)
//
// Usage: bun scripts/compare-lvgl.ts <runDir>... [--json=out.json] [--md=out.md]

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

interface Cell {
  run: string;
  fw: string;
  passed: number;
  total: number;
  p1: string;
  p2: string;
  p3: string;
  rawPct: number;
  modernPct: number;
  physics333Pct: number;
  perfPass: boolean;
  perfFailures: string[];
  pspRan: boolean;
  pspPass: boolean;
  pspReason?: string;
  avgWorkMs: number | null;
  maxWorkMs: number | null;
  arenaMb: number | null;
  idleOps: number;
  gestureOps: number;
  liveNodes: number;
  turns: number[];
  tokensTotal: number;
  tokensOut: number;
  tokensIn: number;
  tokensCacheRead: number;
  durationMin: number;
  loc: number;
  files: number;
  friction: number;
  regressions: number;
  checkIds: Record<string, boolean>;
  buildFailures: number;
  buildAttempts: number;
}

function loadCell(runDir: string, fw: string): Cell | null {
  const p = join(runDir, TASK, fw, "report.json");
  if (!existsSync(p)) return null;
  const r = JSON.parse(readFileSync(p, "utf8"));
  const g = r.finalGrade;
  const checks = g.checks as { id: string; passed: boolean; weight: number }[];
  const passed = checks.filter((c) => c.passed).length;
  const earned = checks.reduce((s, c) => s + (c.passed ? c.weight : 0), 0);
  const max = checks.reduce((s, c) => s + c.weight, 0) || 1;
  const rawPct = (earned / max) * 100;
  const perfPass = Boolean(g.perfGatePassed);
  const modernPct = perfPass ? rawPct : rawPct * 0.5;
  const m = g.pspGate?.metrics;
  const hasTelemetry = Boolean(g.buildOk && m);
  const fps = hasTelemetry ? Math.min(1, 16667 / Math.max(1, m.avg_work_us)) : 0;
  const peak = hasTelemetry ? Math.min(1, 45000 / Math.max(1, m.max_work_us)) : 0;
  const arena = hasTelemetry ? Math.min(1, (8 * 1024 * 1024) / Math.max(1, m.arena_bump_bytes)) : 0;
  const phases = r.phases as any[];
  const last = phases[phases.length - 1];
  const byPhase = (n: number) => {
    const cs = checks.filter((c: any) => c.phase === n);
    return `${cs.filter((c) => c.passed).length}/${cs.length}`;
  };
  return {
    run: basename(runDir),
    fw,
    passed,
    total: checks.length || TOTAL_CHECKS,
    p1: byPhase(1),
    p2: byPhase(2),
    p3: byPhase(3),
    rawPct,
    modernPct,
    physics333Pct: modernPct * fps * peak * arena,
    perfPass,
    perfFailures: g.perfGateFailures ?? [],
    pspRan: Boolean(g.pspGate?.ran),
    pspPass: Boolean(g.pspGate?.passed),
    pspReason: g.pspGate?.failReason,
    avgWorkMs: m ? m.avg_work_us / 1000 : null,
    maxWorkMs: m ? m.max_work_us / 1000 : null,
    arenaMb: m ? m.arena_bump_bytes / (1024 * 1024) : null,
    idleOps: g.telemetry?.idleOpsPerFrame ?? NaN,
    gestureOps: g.telemetry?.gestureOpsPerFrame ?? NaN,
    liveNodes: g.telemetry?.liveNodes ?? NaN,
    turns: phases.map((p) => p.agent.turns),
    tokensTotal: phases.reduce((s, p) => s + (p.agent.totalTokens ?? 0), 0),
    tokensOut: phases.reduce((s, p) => s + (p.agent.outputTokens ?? 0), 0),
    tokensIn: phases.reduce((s, p) => s + (p.agent.inputTokens ?? 0), 0),
    tokensCacheRead: phases.reduce((s, p) => s + (p.agent.cacheReadTokens ?? 0), 0),
    durationMin: phases.reduce((s, p) => s + (p.agent.durationMs ?? 0), 0) / 60000,
    loc: last.code?.nonEmptyLines ?? last.code?.lines ?? 0,
    files: last.code?.files ?? 0,
    friction: r.verificationFrictionRate ?? 0,
    regressions: (r.regressions ?? []).length,
    checkIds: Object.fromEntries(checks.map((c) => [c.id, c.passed])),
    buildFailures: phases.reduce((s, p) => s + (p.agent.buildFailures ?? 0) + (p.agent.checkFailures ?? 0), 0),
    buildAttempts: phases.reduce((s, p) => s + (p.agent.buildAttempts ?? 0) + (p.agent.checkAttempts ?? 0), 0),
  };
}

const TOTAL_CHECKS_BY_TASK: Record<string, number> = { clear: 22, linear: 16, lody: 16, affine: 15 };
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const sd = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
};
const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "—");

const args = process.argv.slice(2);
const TASK = args.find((a) => a.startsWith("--task="))?.slice(7) ?? "clear";
const runDirs = args.filter((a) => !a.startsWith("--"));
const jsonOut = args.find((a) => a.startsWith("--json="))?.slice(7);
const mdOut = args.find((a) => a.startsWith("--md="))?.slice(5);

// A run dir may be suffixed with ":fw" to take only that framework's trial.
const TOTAL_CHECKS = TOTAL_CHECKS_BY_TASK[TASK] ?? 0;
const cells: Cell[] = [];
for (const spec of runDirs) {
  const [dir, only] = spec.split(":");
  for (const fw of only ? [only] : ["lvgl", "solid"]) {
    const c = loadCell(dir!, fw);
    if (c) cells.push(c);
  }
}

const lines: string[] = [];
lines.push("| Run | Stack | Checks | P1 | P2 | P3 | Raw | Modern | 333MHz | Perf | PSP | PSP avg/max ms | Mem MB | Idle ops/f | Swipe ops/f | Nodes | Turns | Tokens (M) | Out (k) | Min | LOC |");
lines.push("|---|---|---:|---:|---:|---:|---:|---:|---:|:---:|:---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|");
for (const c of cells) {
  lines.push(
    `| ${c.run.replace(/^ax333-(lody-)?lvgl-vs-solid-/, "").replace("ax333-lvgl-", "")} | ${c.fw} | ${c.passed}/${c.total} | ${c.p1} | ${c.p2} | ${c.p3} | ${f1(c.rawPct)} | ${f1(c.modernPct)} | ${f1(c.physics333Pct)} | ${c.perfPass ? "PASS" : "FAIL"} | ${c.pspRan ? (c.pspPass ? "PASS" : "FAIL") : "—"} | ${c.avgWorkMs !== null ? `${c.avgWorkMs.toFixed(2)}/${c.maxWorkMs!.toFixed(2)}` : "—"} | ${c.arenaMb !== null ? c.arenaMb.toFixed(2) : "—"} | ${f1(c.idleOps)} | ${f1(c.gestureOps)} | ${c.liveNodes} | ${c.turns.join("+")} | ${(c.tokensTotal / 1e6).toFixed(2)} | ${(c.tokensOut / 1e3).toFixed(0)} | ${c.durationMin.toFixed(0)} | ${c.loc} |`,
  );
}
lines.push("");
lines.push("| Stack | n | Checks (mean) | Raw mean ± sd | Modern mean ± sd | 333MHz mean ± sd | Perf pass | PSP pass | Tokens (M) | Out (k) | Turns | LOC |");
lines.push("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|");
for (const fw of ["lvgl", "solid"]) {
  const cs = cells.filter((c) => c.fw === fw);
  if (!cs.length) continue;
  lines.push(
    `| ${fw} | ${cs.length} | ${f1(mean(cs.map((c) => c.passed)))}/${TOTAL_CHECKS} | ${f1(mean(cs.map((c) => c.rawPct)))} ± ${f1(sd(cs.map((c) => c.rawPct)))} | ${f1(mean(cs.map((c) => c.modernPct)))} ± ${f1(sd(cs.map((c) => c.modernPct)))} | ${f1(mean(cs.map((c) => c.physics333Pct)))} ± ${f1(sd(cs.map((c) => c.physics333Pct)))} | ${cs.filter((c) => c.perfPass).length}/${cs.length} | ${cs.filter((c) => c.pspPass).length}/${cs.length} | ${(mean(cs.map((c) => c.tokensTotal)) / 1e6).toFixed(2)} | ${(mean(cs.map((c) => c.tokensOut)) / 1e3).toFixed(0)} | ${f1(mean(cs.map((c) => c.turns.reduce((a, b) => a + b, 0))))} | ${f1(mean(cs.map((c) => c.loc)))} |`,
  );
}
lines.push("");
const ids = [...new Set(cells.flatMap((c) => Object.keys(c.checkIds)))];
lines.push(`| Check | ${cells.map((c) => `${c.fw} ${c.run.replace(/^ax333-(lody-)?lvgl-vs-solid-/, "").replace("ax333-lvgl-", "")}`).join(" | ")} |`);
lines.push(`|---|${cells.map(() => ":---:").join("|")}|`);
for (const id of ids) {
  lines.push(`| \`${id}\` | ${cells.map((c) => (c.checkIds[id] === undefined ? "—" : c.checkIds[id] ? "✓" : "✗")).join(" | ")} |`);
}
const md = lines.join("\n") + "\n";
console.log(md);
for (const c of cells) {
  if (!c.perfPass) console.log(`perf ${c.fw} ${c.run}: ${c.perfFailures.join("; ")}`);
  if (c.pspRan && !c.pspPass) console.log(`psp ${c.fw} ${c.run}: ${c.pspReason}`);
  if (!c.pspRan) console.log(`psp ${c.fw} ${c.run}: not run (${c.pspReason ?? "?"})`);
}
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(cells, null, 2) + "\n");
if (mdOut) writeFileSync(mdOut, md);
