// Authoring-friendliness metrics, code snapshot diffing, composite scoring,
// gate-enforced strict pass/fail determination, and multi-task Markdown reports.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";
import type { FrameworkId } from "../adapters/registry.ts";
import type { GradeResult } from "../graders/clear-grader.ts";
import type { TaskId } from "../graders/grade-cli.ts";
import { formatDifficultySummary, type DifficultyConfig } from "./difficulty.ts";
import type { PiPhaseMetrics } from "./pi-runner.ts";

export type SourceSnapshot = Record<string, string>;

const CODE_EXTS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".svelte", ".vue", ".c", ".h", ".hd", ".mbt", ".qml"]);

/** Snapshot all non-domain source files authored by the agent under `src/`. */
export function snapshotAuthoredSources(workspaceDir: string): SourceSnapshot {
  const out: SourceSnapshot = {};
  const srcDir = join(workspaceDir, "src");
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      if (name === "domain" || name.startsWith(".")) continue;
      const full = join(dir, name);
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else if (CODE_EXTS.has(extname(name))) {
        out[relative(workspaceDir, full)] = readFileSync(full, "utf8");
      }
    }
  };
  walk(srcDir);
  return out;
}

export function countLoc(snap: SourceSnapshot): { files: number; lines: number; nonEmptyLines: number } {
  let lines = 0;
  let nonEmptyLines = 0;
  const entries = Object.values(snap);
  for (const content of entries) {
    const split = content.split(/\r?\n/);
    lines += split.length;
    nonEmptyLines += split.filter((l) => l.trim().length > 0).length;
  }
  return { files: entries.length, lines, nonEmptyLines };
}

/** Line-level diff magnitude between two phase snapshots (edit locality). */
export function diffSnapshots(before: SourceSnapshot, after: SourceSnapshot): {
  filesChanged: number;
  linesChanged: number;
} {
  const allFiles = new Set([...Object.keys(before), ...Object.keys(after)]);
  let filesChanged = 0;
  let linesChanged = 0;
  for (const file of allFiles) {
    const a = before[file] ?? "";
    const b = after[file] ?? "";
    if (a === b) continue;
    filesChanged += 1;
    const la = a ? a.split(/\r?\n/) : [];
    const lb = b ? b.split(/\r?\n/) : [];
    const setA = new Map<string, number>();
    for (const l of la) setA.set(l, (setA.get(l) ?? 0) + 1);
    let shared = 0;
    for (const l of lb) {
      const c = setA.get(l) ?? 0;
      if (c > 0) {
        shared += 1;
        setA.set(l, c - 1);
      }
    }
    linesChanged += (la.length - shared) + (lb.length - shared);
  }
  return { filesChanged, linesChanged };
}

export interface PhaseRecord {
  phase: 1 | 2 | 3;
  agent: PiPhaseMetrics;
  grade: GradeResult;
  code: { files: number; lines: number; nonEmptyLines: number };
  diffFromPrev?: { filesChanged: number; linesChanged: number };
}

export interface FrameworkTrialReport {
  task: TaskId;
  framework: FrameworkId;
  label: string;
  model: string;
  difficulty: DifficultyConfig;
  phases: PhaseRecord[];
  finalGrade: GradeResult;
  regressions: string[];
  recoveries: string[];
  verificationFrictionRate: number;
  /** True ONLY if all final checks pass (100% functional), perfGate passes, and PSP gate passes! */
  strictPassed: boolean;
  /** Composite score (0..100), penalized to 0 on PSP gate failure if pspGate is enabled. */
  compositeScore: number;
}

export function computeCompositeScore(
  r: Omit<FrameworkTrialReport, "compositeScore" | "strictPassed">,
): { compositeScore: number; strictPassed: boolean } {
  const fg = r.finalGrade;
  const totalWeight = fg.checks.reduce((s, c) => s + c.weight, 0);
  const earnedWeight = fg.checks.reduce((s, c) => s + (c.passed ? c.weight : 0), 0);
  const funcRatio = totalWeight > 0 ? earnedWeight / totalWeight : 0;

  const p1 = r.phases[0];
  const p1PassedBase = Math.max(1, p1?.grade.phase1PassCount ?? 1);
  const regressionResilience =
    (p1?.grade.phase1PassCount ?? 0) === 0
      ? 0
      : Math.max(0, 1 - r.regressions.length / p1PassedBase);

  const totalTurns = r.phases.reduce((s, p) => s + p.agent.turns, 0);
  const turnBudgetRef = Math.max(18, (r.difficulty.maxTurnsPerPhase || 40) * r.phases.length);
  const turnScore = Math.max(0, Math.min(1, 1 - Math.max(0, totalTurns - 15) / turnBudgetRef));
  const frictionScore = 1 - r.verificationFrictionRate;
  const efficiency = 0.5 * frictionScore + 0.5 * turnScore;

  const pspPassed = !fg.pspGate || fg.pspGate.passed;
  const perfPassed = fg.perfGatePassed;
  const allChecksPassed = fg.buildOk && fg.checks.length > 0 && fg.checks.every((c) => c.passed);
  const strictPassed = allChecksPassed && perfPassed && pspPassed;

  // Hard PSP gate: failing to run on Sony PSP 333MHz fails the trial (per user spec).
  const gateMultiplier = !pspPassed ? 0 : !perfPassed && r.difficulty.perfGate === "strict" ? 0.5 : 1.0;

  const raw = 100 * (0.80 * funcRatio + 0.10 * regressionResilience + 0.10 * efficiency);
  return {
    compositeScore: Number((raw * gateMultiplier).toFixed(1)),
    strictPassed,
  };
}

export function renderMarkdownReport(
  runId: string,
  task: TaskId,
  model: string,
  difficulty: DifficultyConfig,
  reports: FrameworkTrialReport[],
): string {
  const sorted = [...reports].sort((a, b) => b.compositeScore - a.compositeScore);
  const lines: string[] = [];

  lines.push(`# AX333 Benchmark Report (${task})`);
  lines.push("");
  lines.push(`- **Benchmark**: **AX333** (Agent Experience × Sony PSP 333MHz 60fps Gate)`);
  lines.push(`- **Run ID**: \`${runId}\``);
  lines.push(`- **Task**: \`${task}\``);
  lines.push(`- **Model**: \`${model}\` (constant across all frameworks)`);
  lines.push(`- **Difficulty**: \`${formatDifficultySummary(difficulty)}\``);
  lines.push(`- **Agent Harness**: \`pi\` (\`@earendil-works/pi-coding-agent\`, isolated)`);
  lines.push("");

  lines.push("## 1. Overall Leaderboard");
  lines.push("");
  lines.push(
    "| Rank | Framework | Composite | Strict Pass | Final Functional | Perf Gate | PSP 333MHz | Regressions | Friction | Turns | Tokens | Time |",
  );
  lines.push("|---:|---|---:|:---:|---:|:---:|:---:|---:|---:|---:|---:|---:|");

  sorted.forEach((r, idx) => {
    const fg = r.finalGrade;
    const passedCnt = fg.checks.filter((c) => c.passed).length;
    const totalCnt = fg.checks.length;
    const earned = fg.checks.reduce((s, c) => s + (c.passed ? c.weight : 0), 0);
    const maxW = fg.checks.reduce((s, c) => s + c.weight, 0);
    const pct = maxW > 0 ? Math.round((earned / maxW) * 100) : 0;
    const turns = r.phases.map((p) => p.agent.turns).join("+");
    const totalTok = r.phases.reduce((s, p) => s + p.agent.totalTokens, 0);
    const totalSec = Math.round(r.phases.reduce((s, p) => s + p.agent.durationMs, 0) / 1000);
    const pspStr = !fg.pspGate
      ? "off"
      : fg.pspGate.passed
        ? `PASS (${((fg.pspGate.metrics?.avg_work_us ?? 0) / 1000).toFixed(1)}ms)`
        : `FAIL (${(fg.pspGate.failReason ?? "err").slice(0, 24)})`;
    const perfStr = fg.perfGatePassed ? "PASS" : "FAIL";
    lines.push(
      `| ${idx + 1} | **${r.label}** (\`${r.framework}\`) | **${r.compositeScore.toFixed(1)}** | ${r.strictPassed ? "PASS" : "FAIL"} | ${pct}% (${passedCnt}/${totalCnt}) | ${perfStr} | ${pspStr} | ${r.regressions.length} | ${(r.verificationFrictionRate * 100).toFixed(0)}% | ${turns} | ${(totalTok / 1000).toFixed(1)}k | ${totalSec}s |`,
    );
  });
  lines.push("");

  lines.push("## 2. Code Footprint, Runtime Telemetry & PSP 333MHz Metrics");
  lines.push("");
  lines.push(
    "| Framework | Final LOC (files) | JS Bundle | Live Nodes | Idle Ops/f | Active Ops/f | PSP Eval | PSP Work/f | PSP Arena |",
  );
  lines.push("|---|---:|---:|---:|---:|---:|---:|---:|---:|");
  for (const r of sorted) {
    const lastPhase = r.phases[r.phases.length - 1];
    const tel = r.finalGrade.telemetry;
    const pm = r.finalGrade.pspGate?.metrics;
    lines.push(
      `| **${r.label}** | ${lastPhase?.code.nonEmptyLines ?? 0} (${lastPhase?.code.files ?? 0}) | ${tel ? `${(tel.jsBytes / 1024).toFixed(0)}KB` : "fail"} | ${tel?.liveNodes ?? "-"} | ${tel?.idleOpsPerFrame ?? "-"} | ${tel?.gestureOpsPerFrame ?? "-"} | ${pm ? `${(pm.eval_us / 1000).toFixed(0)}ms` : "-"} | ${pm ? `${(pm.avg_work_us / 1000).toFixed(1)}ms` : "-"} | ${pm ? `${(pm.arena_bump_bytes / (1024 * 1024)).toFixed(2)}MB` : "-"} |`,
    );
  }
  lines.push("");

  lines.push("## 3. Per-Check Matrix (Final State)");
  lines.push("");
  const allIds: string[] = [];
  for (const r of sorted) {
    for (const c of r.finalGrade.checks) {
      if (!allIds.includes(c.id)) allIds.push(c.id);
    }
  }
  if (allIds.length > 0) {
    lines.push(`| Check | ${sorted.map((r) => r.label).join(" | ")} |`);
    lines.push(`|---|${sorted.map(() => ":---:").join("|")}|`);
    for (const id of allIds) {
      const row = sorted.map((r) => {
        const c = r.finalGrade.checks.find((x) => x.id === id);
        if (!c) return "ERR";
        return c.passed ? "PASS" : "FAIL";
      });
      lines.push(`| \`${id}\` | ${row.join(" | ")} |`);
    }
    lines.push("");
  }

  lines.push("## 4. Diagnostics per Framework");
  lines.push("");
  for (const r of sorted) {
    lines.push(`### ${r.label} (\`${r.framework}\`)`);
    if (!r.finalGrade.buildOk) {
      lines.push(`- Build failed: \`${(r.finalGrade.buildError ?? "").split("\n")[0]}\``);
    }
    if (!r.finalGrade.perfGatePassed) {
      lines.push(`- Perf gate failures: ${r.finalGrade.perfGateFailures.join("; ")}`);
    }
    if (r.finalGrade.pspGate && !r.finalGrade.pspGate.passed) {
      lines.push(`- PSP 333MHz gate failure: ${r.finalGrade.pspGate.failReason}`);
    }
    const failed = r.finalGrade.checks.filter((c) => !c.passed);
    if (failed.length > 0) {
      lines.push(`- Failed checks (${failed.length}):`);
      for (const c of failed) lines.push(`  - \`${c.id}\`: ${c.detail}`);
    } else if (r.finalGrade.buildOk) {
      lines.push(`- All ${r.finalGrade.checks.length} functional checks passed.`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

export function renderAggregateReport(
  runId: string,
  model: string,
  difficulty: DifficultyConfig,
  byTask: Record<string, FrameworkTrialReport[]>,
): string {
  const tasks = Object.keys(byTask) as TaskId[];
  const fwMap = new Map<FrameworkId, { label: string; reports: Partial<Record<TaskId, FrameworkTrialReport>> }>();
  for (const task of tasks) {
    for (const r of byTask[task] ?? []) {
      const entry = fwMap.get(r.framework) ?? { label: r.label, reports: {} };
      entry.reports[task] = r;
      fwMap.set(r.framework, entry);
    }
  }

  const rows = [...fwMap.entries()].map(([fw, info]) => {
    const list = tasks.map((t) => info.reports[t]).filter(Boolean) as FrameworkTrialReport[];
    const avgComposite = list.length ? list.reduce((s, r) => s + r.compositeScore, 0) / list.length : 0;
    const strictPasses = list.filter((r) => r.strictPassed).length;
    const pspPasses = list.filter((r) => !r.finalGrade.pspGate || r.finalGrade.pspGate.passed).length;
    const totalTokens = list.reduce(
      (s, r) => s + r.phases.reduce((ps, p) => ps + p.agent.totalTokens, 0),
      0,
    );
    const totalSec = Math.round(
      list.reduce((s, r) => s + r.phases.reduce((ps, p) => ps + p.agent.durationMs, 0), 0) / 1000,
    );
    return { fw, label: info.label, reports: info.reports, avgComposite, strictPasses, pspPasses, total: list.length, totalTokens, totalSec };
  });
  rows.sort((a, b) => b.avgComposite - a.avgComposite);

  const lines: string[] = [];
  lines.push(`# AX333 Master Leaderboard`);
  lines.push("");
  lines.push(`- **Benchmark**: **AX333** — Hold the LLM constant, swap the UI framework, enforce a real 333MHz Sony PSP 60fps gate`);
  lines.push(`- **Run ID**: \`${runId}\``);
  lines.push(`- **Model**: \`${model}\``);
  lines.push(`- **Tasks**: \`${tasks.join(", ")}\``);
  lines.push(`- **Difficulty**: \`${formatDifficultySummary(difficulty)}\``);
  lines.push("");
  lines.push(`| Rank | Framework | AX333 Avg | ${tasks.map((t) => `${t}`).join(" | ")} | Strict Pass | PSP 60fps | Total Tokens | Total Time |`);
  lines.push(`|---:|---|---:|${tasks.map(() => "---:").join("|")}|:---:|:---:|---:|---:|`);
  rows.forEach((row, idx) => {
    const perTask = tasks.map((t) => {
      const r = row.reports[t];
      if (!r) return "-";
      const passed = r.finalGrade.checks.filter((c) => c.passed).length;
      const total = r.finalGrade.checks.length;
      const psp = !r.finalGrade.pspGate || r.finalGrade.pspGate.passed ? "" : " (PSP FAIL)";
      return `${r.compositeScore.toFixed(1)} (${passed}/${total}${psp})`;
    });
    lines.push(
      `| ${idx + 1} | **${row.label}** (\`${row.fw}\`) | **${row.avgComposite.toFixed(1)}** | ${perTask.join(" | ")} | ${row.strictPasses}/${row.total} | ${row.pspPasses}/${row.total} | ${(row.totalTokens / 1_000_000).toFixed(2)}M | ${row.totalSec}s |`,
    );
  });
  lines.push("");
  return lines.join("\n");
}
