#!/usr/bin/env bun
// Deterministic AX333 benchmark aggregator.
// Computes uniform side-by-side leaderboards across the symmetric 7-framework
// x 4-task matrix for Frontier and DeepSeek-V4.1-Flash under:
//   1. Modern Hardware Mode (PSP Gate OFF): weighted functional % x perf hygiene
//   2. 333MHz Physics Mode (PSP Gate ON): Modern x min(1, 16.67/avg_ms) x min(1, 45/peak_ms) x min(1, 8MB/arena) (0 if boot/timeout fail)
//   3. Independent Token Efficiency Leaderboard: Output, Uncached Input, Cache Read,
//      Total Tokens, kTok / Modern Pt, kTok / 333MHz Pt, and kOut / Check Passed.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import type { GradeResult } from "../graders/clear-grader.ts";
import { AX333_ROOT } from "../lib/pocket-root.ts";

const FRAMEWORKS = [
  "solid",
  "vue-vapor",
  "svelte",
  "effect-ui",
  "vanilla",
  "react",
  "angular",
] as const;
type FrameworkId = (typeof FRAMEWORKS)[number];

const LABELS: Record<FrameworkId, string> = {
  solid: "SolidJS",
  "vue-vapor": "Vue Vapor",
  svelte: "Svelte 5",
  "effect-ui": "Effect UI",
  vanilla: "Vanilla",
  react: "React 19",
  angular: "Angular 22",
};

const TASKS = ["clear", "linear", "lody", "affine"] as const;
type TaskName = (typeof TASKS)[number];

interface TokenUsage {
  uncachedIn: number;
  cacheRead: number;
  output: number;
  total: number;
  calls: number;
}

interface TaskCell {
  task: TaskName;
  buildOk: boolean;
  passed: number;
  total: number;
  rawPct: number;
  modernPct: number;
  physics333Pct: number;
  perfPass: boolean;
  pspPass: boolean;
  pspFailReason?: string;
  perfFailures: string[];
  evalMs: number | null;
  avgWorkMs: number | null;
  maxWorkMs: number | null;
  arenaMb: number | null;
  jsKb: number | null;
  tokens: TokenUsage;
}

interface FwSummary {
  fw: FrameworkId;
  label: string;
  rawAvg: number;
  modernAvg: number;
  physics333Avg: number;
  checksPassed: number;
  checksTotal: number;
  perfPassCount: number;
  pspCount: number;
  telemetryCount: number;
  meanEvalMs: number | null;
  meanAvgWorkMs: number | null;
  worstPeakWorkMs: number | null;
  meanArenaMb: number | null;
  meanJsKb: number | null;
  tokens: TokenUsage;
  avgTokensPerTask: number;
  avgOutPerTask: number;
  kTokPerModernPt: number | null;
  kTokPer333Pt: number | null;
  kOutPerCheck: number | null;
  cells: Record<TaskName, TaskCell>;
}

function zeroTokens(): TokenUsage {
  return { uncachedIn: 0, cacheRead: 0, output: 0, total: 0, calls: 0 };
}

function addTokens(dst: TokenUsage, src: TokenUsage): void {
  dst.uncachedIn += src.uncachedIn;
  dst.cacheRead += src.cacheRead;
  dst.output += src.output;
  dst.total += src.total;
  dst.calls += src.calls;
}

function parseFrontierAgentMap(workflowLogPath?: string): Record<string, string> {
  const map: Record<string, string> = {};
  if (!workflowLogPath || !existsSync(workflowLogPath)) return map;
  const txt = readFileSync(workflowLogPath, "utf8");
  for (const m of txt.matchAll(
    /\[agent:self\] Frontier (\w+)\/([\w-]+): done, turn \d+ \(([0-9a-f-]+)\)/g,
  )) {
    map[`${m[1]}/${m[2]}`] = m[3]!;
  }
  return map;
}

function readFrontierTranscriptTokens(brainDir: string, cid?: string): TokenUsage {
  const out = zeroTokens();
  if (!cid) return out;
  const p = join(brainDir, cid, ".system_generated", "logs", "transcript.jsonl");
  if (!existsSync(p)) return out;
  for (const line of readFileSync(p, "utf8").split("\n")) {
    if (!line.trim()) continue;
    try {
      const obj = JSON.parse(line);
      if (obj.type === "PLANNER_RESPONSE") {
        const u = obj.usage ?? obj;
        const inp = Number(u.input_tokens ?? obj.input_tokens ?? 0);
        const cr = Number(u.cache_read_tokens ?? obj.cache_read_tokens ?? 0);
        const o = Number(u.output_tokens ?? obj.output_tokens ?? 0);
        out.uncachedIn += inp;
        out.cacheRead += cr;
        out.output += o;
        out.total += inp + cr + o;
        out.calls += 1;
      }
    } catch {
      // ignore malformed lines
    }
  }
  return out;
}

function loadTrial(
  runDir: string,
  task: TaskName,
  fw: FrameworkId,
  frontierCids?: Record<string, string>,
  brainDir?: string,
): { grade: GradeResult; tokens: TokenUsage } {
  const trialDir = join(runDir, task, fw);
  const reportPath = join(trialDir, "report.json");
  const p3Path = join(trialDir, "p3-grade.json");

  if (existsSync(reportPath)) {
    const r = JSON.parse(readFileSync(reportPath, "utf8"));
    const tok = zeroTokens();
    for (const ph of r.phases ?? []) {
      tok.uncachedIn += Number(ph.agent?.inputTokens ?? 0);
      tok.cacheRead += Number(ph.agent?.cacheReadTokens ?? 0);
      tok.output += Number(ph.agent?.outputTokens ?? 0);
      tok.total += Number(ph.agent?.totalTokens ?? 0);
      tok.calls += Number(ph.agent?.turns ?? 0);
    }
    return { grade: r.finalGrade as GradeResult, tokens: tok };
  }

  const grade = JSON.parse(readFileSync(p3Path, "utf8")) as GradeResult;
  const tokens = brainDir
    ? readFrontierTranscriptTokens(brainDir, frontierCids?.[`${task}/${fw}`])
    : zeroTokens();
  return { grade, tokens };
}

function inferTaskTotals(
  runDir: string,
  frontierCids?: Record<string, string>,
  brainDir?: string,
): Record<TaskName, number> {
  const totals: Record<TaskName, number> = { clear: 0, linear: 0, lody: 0, affine: 0 };
  for (const task of TASKS) {
    for (const fw of FRAMEWORKS) {
      try {
        const { grade } = loadTrial(runDir, task, fw, frontierCids, brainDir);
        if (grade.checks.length > totals[task]) totals[task] = grade.checks.length;
      } catch {
        // ignore missing
      }
    }
  }
  return totals;
}

function loadRun(
  runDir: string,
  frontierCids?: Record<string, string>,
  brainDir?: string,
): FwSummary[] {
  const taskTotals = inferTaskTotals(runDir, frontierCids, brainDir);
  const summaries: FwSummary[] = [];

  for (const fw of FRAMEWORKS) {
    const cells = {} as Record<TaskName, TaskCell>;
    let sumRaw = 0;
    let sumModern = 0;
    let sumPhysics333 = 0;
    let checksPassed = 0;
    const checksTotal = TASKS.reduce((s, t) => s + taskTotals[t], 0);
    let perfPassCount = 0;
    let pspCount = 0;
    const evals: number[] = [];
    const avgWorks: number[] = [];
    const peakWorks: number[] = [];
    const arenas: number[] = [];
    const jsKbs: number[] = [];
    const tokens = zeroTokens();

    for (const task of TASKS) {
      const { grade: g, tokens: tok } = loadTrial(runDir, task, fw, frontierCids, brainDir);
      addTokens(tokens, tok);

      const passed = g.checks.filter((c) => c.passed).length;
      const total = taskTotals[task] || g.checks.length;
      const earnedWeight = g.checks.reduce((s, c) => s + (c.passed ? c.weight : 0), 0);
      const maxWeight = g.checks.reduce((s, c) => s + c.weight, 0);
      const rawPct = maxWeight > 0 ? (earnedWeight / maxWeight) * 100 : 0;
      const perfPass = Boolean(g.perfGatePassed);
      const pspPass = Boolean(g.pspGate?.passed);
      const m = g.pspGate?.metrics;
      const hasTelemetry = Boolean(g.buildOk && m);

      const modernPct = perfPass ? rawPct : rawPct * 0.5;
      const fpsFactor = hasTelemetry ? Math.min(1, 16_667 / Math.max(1, m!.avg_work_us)) : 0;
      const peakFactor = hasTelemetry ? Math.min(1, 45_000 / Math.max(1, m!.max_work_us)) : 0;
      const arenaFactor = hasTelemetry ? Math.min(1, (8 * 1024 * 1024) / Math.max(1, m!.arena_bump_bytes)) : 0;
      const physics333Pct = modernPct * fpsFactor * peakFactor * arenaFactor;

      checksPassed += passed;
      sumRaw += rawPct;
      sumModern += modernPct;
      sumPhysics333 += physics333Pct;
      if (perfPass) perfPassCount++;
      if (pspPass) pspCount++;

      if (m) {
        evals.push(m.eval_us / 1000);
        avgWorks.push(m.avg_work_us / 1000);
        peakWorks.push(m.max_work_us / 1000);
        arenas.push(m.arena_bump_bytes / (1024 * 1024));
        jsKbs.push(m.bundle_bytes / 1024);
      }

      cells[task] = {
        task,
        buildOk: Boolean(g.buildOk),
        passed,
        total,
        rawPct: Number(rawPct.toFixed(1)),
        modernPct: Number(modernPct.toFixed(1)),
        physics333Pct: Number(physics333Pct.toFixed(1)),
        perfPass,
        pspPass,
        pspFailReason: g.pspGate?.failReason,
        perfFailures: g.perfGateFailures ?? [],
        evalMs: m ? Math.round(m.eval_us / 1000) : null,
        avgWorkMs: m ? Number((m.avg_work_us / 1000).toFixed(2)) : null,
        maxWorkMs: m ? Number((m.max_work_us / 1000).toFixed(2)) : null,
        arenaMb: m ? Number((m.arena_bump_bytes / (1024 * 1024)).toFixed(2)) : null,
        jsKb: m ? Math.round(m.bundle_bytes / 1024) : null,
        tokens: tok,
      };
    }

    const avg = (xs: number[]) => (xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
    const modernAvg = Number((sumModern / TASKS.length).toFixed(1));
    const physics333Avg = Number((sumPhysics333 / TASKS.length).toFixed(1));
    summaries.push({
      fw,
      label: LABELS[fw],
      rawAvg: Number((sumRaw / TASKS.length).toFixed(1)),
      modernAvg,
      physics333Avg,
      checksPassed,
      checksTotal,
      perfPassCount,
      pspCount,
      telemetryCount: evals.length,
      meanEvalMs: evals.length > 0 ? Math.round(avg(evals)!) : null,
      meanAvgWorkMs: avgWorks.length > 0 ? Number(avg(avgWorks)!.toFixed(2)) : null,
      worstPeakWorkMs: peakWorks.length > 0 ? Number(Math.max(...peakWorks).toFixed(2)) : null,
      meanArenaMb: arenas.length > 0 ? Number(avg(arenas)!.toFixed(2)) : null,
      meanJsKb: jsKbs.length > 0 ? Math.round(avg(jsKbs)!) : null,
      tokens,
      avgTokensPerTask: Math.round(tokens.total / TASKS.length),
      avgOutPerTask: Math.round(tokens.output / TASKS.length),
      kTokPerModernPt: modernAvg > 0 && tokens.total > 0 ? Math.round(tokens.total / 1000 / modernAvg) : null,
      kTokPer333Pt: physics333Avg > 0 && tokens.total > 0 ? Math.round(tokens.total / 1000 / physics333Avg) : null,
      kOutPerCheck: checksPassed > 0 && tokens.output > 0 ? Number((tokens.output / 1000 / checksPassed).toFixed(1)) : null,
      cells,
    });
  }

  return summaries.sort((a, b) => b.physics333Avg - a.physics333Avg || b.modernAvg - a.modernAvg);
}

function pearson(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i]! - mx;
    const b = ys[i]! - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  return dx === 0 || dy === 0 ? 0 : Number((num / Math.sqrt(dx * dy)).toFixed(2));
}

function fmtM(n: number): string {
  return `${(n / 1_000_000).toFixed(2)}M`;
}

function fmtCell(c: TaskCell, mode: "modern" | "physics333"): string {
  const score = mode === "modern" ? c.modernPct : c.physics333Pct;
  const tag = !c.buildOk
    ? " ERR"
    : mode === "physics333" && !c.pspPass
      ? " PSP↓"
      : !c.perfPass
        ? " PERF↓"
        : "";
  return `${score.toFixed(1)} (${c.passed}/${c.total}${tag})`;
}

function renderModelReport(
  title: string,
  modelLabel: string,
  runId: string,
  harnessLabel: string,
  rows: FwSummary[],
): string {
  const byModern = [...rows].sort((a, b) => b.modernAvg - a.modernAvg || b.rawAvg - a.rawAvg);
  const by333 = [...rows].sort((a, b) => b.physics333Avg - a.physics333Avg || b.modernAvg - a.modernAvg);
  const byTokenEff = [...rows].sort(
    (a, b) => (a.kTokPerModernPt ?? Infinity) - (b.kTokPerModernPt ?? Infinity),
  );
  const grandTok = zeroTokens();
  for (const r of rows) addTokens(grandTok, r.tokens);
  const cacheRate = grandTok.total > 0 ? ((grandTok.cacheRead / grandTok.total) * 100).toFixed(1) : "0.0";

  const lines: string[] = [
    `# ${title}`,
    "",
    `- **Model**: ${modelLabel}`,
    `- **Run ID**: \`${runId}\``,
    `- **Harness**: ${harnessLabel}`,
    `- **Matrix**: 7 frameworks × 4 blinded 3-phase tasks (\`clear\`, \`linear\`, \`lody\`, \`affine\` pure Edgeless) = 28 trials`,
    `- **Difficulty**: \`preset=hard\`, \`idleOps<=1/f\`, \`activeOps<=25/f\`, \`liveNodes<=145\`, \`POCKETJS_MINIFY=1\``,
    `- **PSP 333MHz Measurement**: Executed in **PPSSPPHeadless** (333MHz MIPS R4000 / QuickJS) under a 10-button interactive input sequence (60fps target: \`avg_work_us <= 16.67ms\`, \`max_work_us <= 45.00ms\`, \`arena_bump_bytes <= 8MB\`).`,
    "- **Scoring Modes**:",
    "  - **Modern Hardware (PSP OFF)**: `modernPct = perfPass ? rawPct : rawPct * 0.5` (functional correctness + host perf hygiene, zero 333MHz penalty).",
    "  - **333MHz Physics (PSP ON)**: `physics333Pct = modernPct * min(1, 16.67/avg_ms) * min(1, 45/peak_ms) * min(1, 8MB/arena)` (`0` if app fails to boot or times out in PPSSPPHeadless).",
    "",
    "## 1. Modern Hardware Leaderboard (PSP Gate OFF)",
    "",
    "| # | Framework | Modern Avg | Raw Avg | clear | linear | lody | affine | Checks | Perf Gate |",
    "|---:|---|---:|---:|---:|---:|---:|---:|---:|:---:|",
  ];

  byModern.forEach((r, idx) => {
    lines.push(
      `| ${idx + 1} | **${r.label}** (\`${r.fw}\`) | **${r.modernAvg.toFixed(1)}** | ${r.rawAvg.toFixed(1)} | ${fmtCell(r.cells.clear, "modern")} | ${fmtCell(r.cells.linear, "modern")} | ${fmtCell(r.cells.lody, "modern")} | ${fmtCell(r.cells.affine, "modern")} | ${r.checksPassed}/${r.checksTotal} | ${r.perfPassCount}/4 |`,
    );
  });

  lines.push(
    "",
    "## 2. 333MHz Physics Leaderboard (PSP Gate ON)",
    "",
    "| # | Framework | 333MHz Avg | clear | linear | lody | affine | PSP 60fps | Mean Eval | Mean Work/f | Worst Peak/f | Mean Arena |",
    "|---:|---|---:|---:|---:|---:|---:|:---:|---:|---:|---:|---:|",
  );

  by333.forEach((r, idx) => {
    lines.push(
      `| ${idx + 1} | **${r.label}** (\`${r.fw}\`) | **${r.physics333Avg.toFixed(1)}** | ${fmtCell(r.cells.clear, "physics333")} | ${fmtCell(r.cells.linear, "physics333")} | ${fmtCell(r.cells.lody, "physics333")} | ${fmtCell(r.cells.affine, "physics333")} | ${r.pspCount}/4 | ${r.meanEvalMs !== null ? `${r.meanEvalMs} ms (${r.telemetryCount}/4)` : "— (0/4)"} | ${r.meanAvgWorkMs !== null ? `${r.meanAvgWorkMs.toFixed(2)} ms` : "—"} | ${r.worstPeakWorkMs !== null ? `${r.worstPeakWorkMs.toFixed(2)} ms` : "—"} | ${r.meanArenaMb !== null ? `${r.meanArenaMb.toFixed(2)} MB` : "—"} |`,
    );
  });

  lines.push(
    "",
    "## 3. Token Efficiency Leaderboard (Lower Cost per Point Is Better)",
    "",
    "| # | Framework | Output | Uncached In | Cache Read | Total Tokens | kTok / Modern Pt | kTok / 333MHz Pt | kOut / Check |",
    "|---:|---|---:|---:|---:|---:|---:|---:|---:|",
  );

  byTokenEff.forEach((r, idx) => {
    lines.push(
      `| ${idx + 1} | **${r.label}** (\`${r.fw}\`) | ${fmtM(r.tokens.output)} | ${fmtM(r.tokens.uncachedIn)} | ${fmtM(r.tokens.cacheRead)} | **${fmtM(r.tokens.total)}** | **${r.kTokPerModernPt !== null ? `${r.kTokPerModernPt}k` : "∞"}** | ${r.kTokPer333Pt !== null ? `${r.kTokPer333Pt}k` : "∞"} | ${r.kOutPerCheck !== null ? `${r.kOutPerCheck.toFixed(1)}k` : "∞"} |`,
    );
  });
  lines.push(
    `| — | **Total (28 trials)** | **${fmtM(grandTok.output)}** | **${fmtM(grandTok.uncachedIn)}** | **${fmtM(grandTok.cacheRead)}** (${cacheRate}%) | **${fmtM(grandTok.total)}** | — | — | — |`,
  );

  lines.push(
    "",
    "## 4. Pairwise Task Correlation (Pearson r across 7 frameworks, 333MHz Physics Scores)",
    "",
    `| | ${TASKS.join(" | ")} |`,
    `|---|${TASKS.map(() => "---:").join("|")}|`,
  );
  for (const t1 of TASKS) {
    const v1 = by333.map((r) => r.cells[t1].physics333Pct);
    const vals = TASKS.map((t2) => pearson(v1, by333.map((r) => r.cells[t2].physics333Pct)).toFixed(2));
    lines.push(`| ${t1} | ${vals.join(" | ")} |`);
  }

  lines.push(
    "",
    "## 5. Per-Task Telemetry Breakdown",
    "",
    "| Task | Framework | Checks | Perf Gate | PSP 60fps | Cold Eval | Avg Work/f | Peak Work/f | Arena | Failure Detail |",
    "|---|---|---:|:---:|:---:|---:|---:|---:|---:|---|",
  );
  for (const task of TASKS) {
    for (const fw of FRAMEWORKS) {
      const r = rows.find((x) => x.fw === fw)!;
      const c = r.cells[task];
      const detail = !c.buildOk
        ? "runtime/build boot error"
        : !c.pspPass
          ? c.pspFailReason ?? "PSP gate failed"
          : !c.perfPass
            ? c.perfFailures.join("; ")
            : "—";
      lines.push(
        `| \`${task}\` | ${r.label} | ${c.passed}/${c.total} | ${c.perfPass ? "PASS" : "FAIL"} | ${c.pspPass ? "PASS" : "FAIL"} | ${c.evalMs !== null ? `${c.evalMs} ms` : "—"} | ${c.avgWorkMs !== null ? `${c.avgWorkMs.toFixed(2)} ms` : "—"} | ${c.maxWorkMs !== null ? `${c.maxWorkMs.toFixed(2)} ms` : "—"} | ${c.arenaMb !== null ? `${c.arenaMb.toFixed(2)} MB` : "—"} | ${detail} |`,
      );
    }
  }
  lines.push("");

  return lines.join("\n");
}

function renderComparison(frontier: FwSummary[], deepseek: FwSummary[], minimax?: FwSummary[]): string {
  const rankBy = (list: FwSummary[], key: "modernAvg" | "physics333Avg") => {
    const sorted = [...list].sort((a, b) => b[key] - a[key] || b.rawAvg - a.rawAvg);
    return new Map(sorted.map((r, i) => [r.fw, { r, rank: i + 1 }]));
  };
  const rankTok = (list: FwSummary[]) => {
    const sorted = [...list].sort(
      (a, b) => (a.kTokPerModernPt ?? Infinity) - (b.kTokPerModernPt ?? Infinity),
    );
    return new Map(sorted.map((r, i) => [r.fw, { r, rank: i + 1 }]));
  };

  const fMod = rankBy(frontier, "modernAvg");
  const f333 = rankBy(frontier, "physics333Avg");
  const dMod = rankBy(deepseek, "modernAvg");
  const d333 = rankBy(deepseek, "physics333Avg");
  const mMod = minimax ? rankBy(minimax, "modernAvg") : null;
  const m333 = minimax ? rankBy(minimax, "physics333Avg") : null;
  const fTokRank = rankTok(frontier);
  const dTokRank = rankTok(deepseek);
  const mTokRank = minimax ? rankTok(minimax) : null;

  const fTok = zeroTokens();
  const dTok = zeroTokens();
  const mTok = zeroTokens();
  for (const r of frontier) addTokens(fTok, r.tokens);
  for (const r of deepseek) addTokens(dTok, r.tokens);
  if (minimax) for (const r of minimax) addTokens(mTok, r.tokens);

  const modelCount = minimax ? 3 : 2;
  const totalTrials = modelCount * 28;

  const lines: string[] = [
    minimax
      ? "# AX333 Three-Model Comparison (Frontier vs DeepSeek-V4.1-Flash vs MiniMax-M4)"
      : "# AX333 Dual-Model Comparison (Frontier vs DeepSeek-V4.1-Flash)",
    "",
    `- **Scope**: Symmetric 7-framework × 4-task blinded 3-phase matrix (28 trials per model, ${totalTrials} trials total). Identical prompts, graders, performance budgets (\`idle<=1\`, \`active<=25\`, \`nodes<=145\`), and PPSSPPHeadless 333MHz interactive measurements.`,
    "",
    "## 1. Mode Switch Comparison — Modern Hardware (PSP OFF) vs 333MHz Physics (PSP ON)",
    "",
    minimax
      ? "| Framework | Frontier Modern | Frontier 333MHz | DeepSeek Modern | DeepSeek 333MHz | MiniMax-M4 Modern | MiniMax-M4 333MHz |"
      : "| Framework | Frontier Modern | Frontier 333MHz | DeepSeek Modern | DeepSeek 333MHz | Δ 333MHz (F − D) |",
    minimax
      ? "|---|---:|---:|---:|---:|---:|---:|"
      : "|---|---:|---:|---:|---:|---:|",
  ];

  const ordered = [...FRAMEWORKS].sort((a, b) => f333.get(a)!.rank - f333.get(b)!.rank);
  for (const fw of ordered) {
    const fm = fMod.get(fw)!;
    const f3 = f333.get(fw)!;
    const dm = dMod.get(fw)!;
    const d3 = d333.get(fw)!;
    if (minimax && mMod && m333) {
      const mm = mMod.get(fw)!;
      const m3 = m333.get(fw)!;
      lines.push(
        `| **${LABELS[fw]}** | #${fm.rank} **${fm.r.modernAvg.toFixed(1)}** | #${f3.rank} **${f3.r.physics333Avg.toFixed(1)}** | #${dm.rank} **${dm.r.modernAvg.toFixed(1)}** | #${d3.rank} **${d3.r.physics333Avg.toFixed(1)}** | #${mm.rank} **${mm.r.modernAvg.toFixed(1)}** | #${m3.rank} **${m3.r.physics333Avg.toFixed(1)}** |`,
      );
    } else {
      const delta = f3.r.physics333Avg - d3.r.physics333Avg;
      const sign = delta >= 0 ? "+" : "";
      lines.push(
        `| **${LABELS[fw]}** | #${fm.rank} **${fm.r.modernAvg.toFixed(1)}** | #${f3.rank} **${f3.r.physics333Avg.toFixed(1)}** | #${dm.rank} **${dm.r.modernAvg.toFixed(1)}** | #${d3.rank} **${d3.r.physics333Avg.toFixed(1)}** | ${sign}${delta.toFixed(1)} |`,
      );
    }
  }

  lines.push(
    "",
    "## 2. Independent Token Efficiency Leaderboard (kTok / Modern Pt)",
    "",
    minimax
      ? "| Framework | Frontier Total | Frontier kTok/Pt | DeepSeek Total | DeepSeek kTok/Pt | MiniMax-M4 Total | MiniMax-M4 kTok/Pt |"
      : "| Framework | Frontier Rank | Frontier Total | Frontier kTok/Pt | Frontier kOut/Chk | DeepSeek Rank | DeepSeek Total | DeepSeek kTok/Pt | DeepSeek kOut/Chk |",
    minimax
      ? "|---|---:|---:|---:|---:|---:|---:|"
      : "|---|:---:|---:|---:|---:|:---:|---:|---:|---:|",
  );

  const orderedTok = [...FRAMEWORKS].sort((a, b) => fTokRank.get(a)!.rank - fTokRank.get(b)!.rank);
  for (const fw of orderedTok) {
    const ft = fTokRank.get(fw)!;
    const dt = dTokRank.get(fw)!;
    if (minimax && mTokRank) {
      const mt = mTokRank.get(fw)!;
      lines.push(
        `| **${LABELS[fw]}** | ${fmtM(ft.r.tokens.total)} | **${ft.r.kTokPerModernPt !== null ? `${ft.r.kTokPerModernPt}k` : "∞"}** | ${fmtM(dt.r.tokens.total)} | **${dt.r.kTokPerModernPt !== null ? `${dt.r.kTokPerModernPt}k` : "∞"}** | ${fmtM(mt.r.tokens.total)} | **${mt.r.kTokPerModernPt !== null ? `${mt.r.kTokPerModernPt}k` : "∞"}** |`,
      );
    } else {
      lines.push(
        `| **${LABELS[fw]}** | #${ft.rank} | ${fmtM(ft.r.tokens.total)} | **${ft.r.kTokPerModernPt !== null ? `${ft.r.kTokPerModernPt}k` : "∞"}** | ${ft.r.kOutPerCheck !== null ? `${ft.r.kOutPerCheck.toFixed(1)}k` : "∞"} | #${dt.rank} | ${fmtM(dt.r.tokens.total)} | **${dt.r.kTokPerModernPt !== null ? `${dt.r.kTokPerModernPt}k` : "∞"}** | ${dt.r.kOutPerCheck !== null ? `${dt.r.kOutPerCheck.toFixed(1)}k` : "∞"} |`,
      );
    }
  }

  lines.push(
    "",
    "## 3. Grand Token Totals (28 Trials per Model)",
    "",
    "| Model | Trials | Uncached Input | Cache Read | Cache Rate | Output | Total Tokens | Avg / Trial |",
    "|---|---:|---:|---:|---:|---:|---:|---:|",
    `| **Frontier** (\`gemini-4-neon-high\`) | 28 | ${fmtM(fTok.uncachedIn)} | ${fmtM(fTok.cacheRead)} | ${((fTok.cacheRead / Math.max(1, fTok.total)) * 100).toFixed(1)}% | ${fmtM(fTok.output)} | **${fmtM(fTok.total)}** | ${fmtM(fTok.total / 28)} |`,
    `| **DeepSeek-V4.1-Flash** (\`deepseek-flash\`) | 28 | ${fmtM(dTok.uncachedIn)} | ${fmtM(dTok.cacheRead)} | ${((dTok.cacheRead / Math.max(1, dTok.total)) * 100).toFixed(1)}% | ${fmtM(dTok.output)} | **${fmtM(dTok.total)}** | ${fmtM(dTok.total / 28)} |`,
  );
  if (minimax) {
    lines.push(
      `| **MiniMax-M4** (\`MiniMax-M4\`, thinking=high) | 28 | ${fmtM(mTok.uncachedIn)} | ${fmtM(mTok.cacheRead)} | ${((mTok.cacheRead / Math.max(1, mTok.total)) * 100).toFixed(1)}% | ${fmtM(mTok.output)} | **${fmtM(mTok.total)}** | ${fmtM(mTok.total / 28)} |`,
    );
  }
  lines.push("");

  return lines.join("\n");
}

const args = process.argv.slice(2);
const getArg = (name: string) =>
  args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

const frontierArg = getArg("frontier");
const deepseekArg = getArg("deepseek");
const minimaxArg = getArg("minimax");
const frontierLog = getArg("frontier-log");
const brainDir = getArg("brain-dir") ?? process.env.AGY_BRAIN_DIR ?? join(homedir(), ".gemini", "antigravity-cli", "brain");
const writeResults = args.includes("--write");

const existingSummaryPath = join(AX333_ROOT, "results", "summary.json");
const existingSummary = existsSync(existingSummaryPath)
  ? (JSON.parse(readFileSync(existingSummaryPath, "utf8")) as {
      frontier?: FwSummary[];
      deepseek?: FwSummary[];
      minimax?: FwSummary[];
    })
  : null;

const frontierCids = parseFrontierAgentMap(frontierLog);
const frontierRows = frontierArg
  ? loadRun(resolve(AX333_ROOT, frontierArg), frontierCids, brainDir)
  : existingSummary?.frontier
    ? existingSummary.frontier
    : loadRun(resolve(AX333_ROOT, ".ax333-runs/ax333-frontier-regraded"), frontierCids, brainDir);
const deepseekRows = deepseekArg
  ? loadRun(resolve(AX333_ROOT, deepseekArg))
  : existingSummary?.deepseek
    ? existingSummary.deepseek
    : loadRun(resolve(AX333_ROOT, ".ax333-runs/ax333-deepseek-clean"));
const minimaxRows = minimaxArg
  ? loadRun(resolve(AX333_ROOT, minimaxArg))
  : existingSummary?.minimax;

const frontierMd = frontierArg
  ? renderModelReport(
      "AX333 Frontier Benchmark Results",
      "`gemini-4-neon-high`",
      frontierArg.split("/").pop() ?? "ax333-frontier",
      "Antigravity workflow (`self` isolated 3-phase turns)",
      frontierRows,
    )
  : null;
const deepseekMd = deepseekArg
  ? renderModelReport(
      "AX333 DeepSeek-V4.1-Flash Benchmark Results",
      "`deepseek-flash`",
      deepseekArg.split("/").pop() ?? "ax333-deepseek",
      "`pi` (`@earendil-works/pi-coding-agent`, isolated 3-phase turns)",
      deepseekRows,
    )
  : null;
const minimaxMd = minimaxRows
  ? renderModelReport(
      "AX333 MiniMax-M4 Benchmark Results",
      "`MiniMax-M4` (`thinking=high`)",
      (minimaxArg ?? "ax333-minimax-m4").split("/").pop() ?? "ax333-minimax-m4",
      "`pi` (`@earendil-works/pi-coding-agent`, isolated 3-phase turns)",
      minimaxRows,
    )
  : null;
const comparisonMd = renderComparison(frontierRows, deepseekRows, minimaxRows);

function pearsonMatrix(rows: FwSummary[], key: "modernPct" | "physics333Pct"): Record<TaskName, Record<TaskName, number>> {
  const out = {} as Record<TaskName, Record<TaskName, number>>;
  for (const t1 of TASKS) {
    out[t1] = {} as Record<TaskName, number>;
    const v1 = rows.map((r) => r.cells[t1][key]);
    for (const t2 of TASKS) {
      out[t1][t2] = pearson(v1, rows.map((r) => r.cells[t2][key]));
    }
  }
  return out;
}

if (writeResults) {
  const outDir = join(AX333_ROOT, "results");
  mkdirSync(outDir, { recursive: true });
  if (frontierMd) writeFileSync(join(outDir, "frontier.md"), frontierMd);
  if (deepseekMd) writeFileSync(join(outDir, "deepseek-flash.md"), deepseekMd);
  if (minimaxMd) writeFileSync(join(outDir, "minimax-m4.md"), minimaxMd);
  writeFileSync(join(outDir, "comparison.md"), comparisonMd);
  const taskTotals = Object.fromEntries(
    TASKS.map((t) => [
      t,
      Math.max(
        ...frontierRows.map((r) => r.cells[t].total),
        ...deepseekRows.map((r) => r.cells[t].total),
        ...(minimaxRows ? minimaxRows.map((r) => r.cells[t].total) : []),
        0,
      ),
    ]),
  );
  const payload = {
    generatedAt: new Date().toISOString(),
    tasks: [...TASKS],
    taskTotals,
    totalChecks: Object.values(taskTotals).reduce((a, b) => a + b, 0),
    frontier: frontierRows,
    deepseek: deepseekRows,
    ...(minimaxRows ? { minimax: minimaxRows } : {}),
    pearson: {
      frontier: {
        modern: pearsonMatrix(frontierRows, "modernPct"),
        physics333: pearsonMatrix(frontierRows, "physics333Pct"),
      },
      deepseek: {
        modern: pearsonMatrix(deepseekRows, "modernPct"),
        physics333: pearsonMatrix(deepseekRows, "physics333Pct"),
      },
      ...(minimaxRows
        ? {
            minimax: {
              modern: pearsonMatrix(minimaxRows, "modernPct"),
              physics333: pearsonMatrix(minimaxRows, "physics333Pct"),
            },
          }
        : {}),
    },
  };
  const jsonStr = JSON.stringify(payload, null, 2);
  writeFileSync(join(outDir, "summary.json"), jsonStr);
  const siteAssets = join(AX333_ROOT, "site", "public", "assets");
  if (existsSync(siteAssets)) {
    writeFileSync(join(siteAssets, "ax333-data.json"), jsonStr);
  }
  console.log(`Wrote results to ${outDir} and ${join(siteAssets, "ax333-data.json")}`);
} else {
  console.log(comparisonMd);
}
