#!/usr/bin/env bun
// Deterministic aggregator for the AX333 React 19 vs React 19 + ImmerJS A/B study.
//
// Reads paired `react` and `react-immer` runs across all 4 AX333 3-phase tasks
// (`clear`, `linear`, `lody`, `affine`) for DeepSeek (`deepseek-flash`) and
// Codex (`gpt-6.2-astra`, `xhigh`), verifies Immer usage isolation, and writes:
//   - results/react-immer-comparison.md
//   - results/react-immer-summary.json

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import type { GradeResult } from "../graders/clear-grader.ts";
import type { FrameworkTrialReport } from "../lib/metrics.ts";
import { AX333_ROOT } from "../lib/pocket-root.ts";

const TASKS = ["clear", "linear", "lody", "affine"] as const;
type TaskName = (typeof TASKS)[number];

const VARIANTS = ["react", "react-immer"] as const;
type VariantId = (typeof VARIANTS)[number];

const VARIANT_LABELS: Record<VariantId, string> = {
  react: "React 19 (No Immer)",
  "react-immer": "React 19 + ImmerJS",
};

interface TokenUsage {
  uncachedIn: number;
  cacheRead: number;
  output: number;
  reasoning: number;
  total: number;
  turns: number;
  durationSec: number;
}

interface ImmerAudit {
  importsImmer: boolean;
  importsUseImmer: boolean;
  matchedFiles: string[];
}

interface TaskCell {
  task: TaskName;
  buildOk: boolean;
  passed: number;
  total: number;
  rawPct: number;
  modernPct: number;
  physics333Pct: number;
  compositeScore: number;
  strictPassed: boolean;
  perfPass: boolean;
  pspPass: boolean;
  pspFailReason?: string;
  perfFailures: string[];
  liveNodes: number | null;
  idleOps: number | null;
  activeOps: number | null;
  evalMs: number | null;
  avgWorkMs: number | null;
  maxWorkMs: number | null;
  arenaMb: number | null;
  jsKb: number | null;
  loc: number;
  files: number;
  regressions: number;
  frictionPct: number;
  tokens: TokenUsage;
  immerAudit: ImmerAudit;
  checks: Array<{ id: string; phase: number; passed: boolean; weight: number; detail: string }>;
}

interface VariantSummary {
  variant: VariantId;
  label: string;
  rawAvg: number;
  modernAvg: number;
  physics333Avg: number;
  compositeAvg: number;
  checksPassed: number;
  checksTotal: number;
  perfPassCount: number;
  pspPassCount: number;
  strictPassCount: number;
  telemetryCount: number;
  meanEvalMs: number | null;
  meanAvgWorkMs: number | null;
  worstPeakWorkMs: number | null;
  meanArenaMb: number | null;
  meanJsKb: number | null;
  totalLoc: number;
  tokens: TokenUsage;
  kTokPerModernPt: number | null;
  kTokPer333Pt: number | null;
  kOutPerCheck: number | null;
  cells: Record<TaskName, TaskCell>;
}

interface ModelComparison {
  id: string;
  label: string;
  model: string;
  harness: string;
  runId: string;
  variants: Record<VariantId, VariantSummary>;
}

function zeroTokens(): TokenUsage {
  return { uncachedIn: 0, cacheRead: 0, output: 0, reasoning: 0, total: 0, turns: 0, durationSec: 0 };
}

function addTokens(dst: TokenUsage, src: TokenUsage): void {
  dst.uncachedIn += src.uncachedIn;
  dst.cacheRead += src.cacheRead;
  dst.output += src.output;
  dst.reasoning += src.reasoning;
  dst.total += src.total;
  dst.turns += src.turns;
  dst.durationSec += src.durationSec;
}

function auditImmerUsage(workspaceDir: string): ImmerAudit {
  const srcDir = join(workspaceDir, "src");
  const matchedFiles: string[] = [];
  let importsImmer = false;
  let importsUseImmer = false;
  const exts = new Set([".ts", ".tsx", ".js", ".jsx"]);

  const walk = (dir: string, relBase: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      if (name === "domain" || name.startsWith(".") || name === "node_modules") continue;
      const full = join(dir, name);
      const rel = relBase ? `${relBase}/${name}` : name;
      const st = statSync(full);
      if (st.isDirectory()) walk(full, rel);
      else if (exts.has(extname(name))) {
        const text = readFileSync(full, "utf8");
        const hasImmer = /from\s+["']immer["']|require\(["']immer["']\)/.test(text);
        const hasUseImmer = /from\s+["']use-immer["']|require\(["']use-immer["']\)/.test(text);
        if (hasImmer) importsImmer = true;
        if (hasUseImmer) importsUseImmer = true;
        if (hasImmer || hasUseImmer) matchedFiles.push(`src/${rel}`);
      }
    }
  };
  walk(srcDir, "");
  return { importsImmer, importsUseImmer, matchedFiles };
}

function loadTrial(runDir: string, task: TaskName, variant: VariantId): TaskCell {
  const trialDir = join(runDir, task, variant);
  const reportPath = join(trialDir, "report.json");
  if (!existsSync(reportPath)) {
    throw new Error(`Missing trial report: ${reportPath}`);
  }
  const r = JSON.parse(readFileSync(reportPath, "utf8")) as FrameworkTrialReport;
  const g: GradeResult = r.finalGrade;

  const tok = zeroTokens();
  for (const ph of r.phases ?? []) {
    tok.uncachedIn += Number(ph.agent?.inputTokens ?? 0);
    tok.cacheRead += Number(ph.agent?.cacheReadTokens ?? 0);
    tok.output += Number(ph.agent?.outputTokens ?? 0);
    tok.reasoning += Number(ph.agent?.reasoningTokens ?? 0);
    tok.total += Number(ph.agent?.totalTokens ?? 0);
    tok.turns += Number(ph.agent?.turns ?? 0);
    tok.durationSec += Math.round(Number(ph.agent?.durationMs ?? 0) / 1000);
  }

  const passed = g.checks.filter((c) => c.passed).length;
  const total = g.checks.length;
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
  const arenaFactor = hasTelemetry
    ? Math.min(1, (8 * 1024 * 1024) / Math.max(1, m!.arena_bump_bytes))
    : 0;
  const physics333Pct = modernPct * fpsFactor * peakFactor * arenaFactor;

  const lastPhase = r.phases[r.phases.length - 1];
  const tel = g.telemetry;

  return {
    task,
    buildOk: Boolean(g.buildOk),
    passed,
    total,
    rawPct: Number(rawPct.toFixed(1)),
    modernPct: Number(modernPct.toFixed(1)),
    physics333Pct: Number(physics333Pct.toFixed(1)),
    compositeScore: Number(r.compositeScore.toFixed(1)),
    strictPassed: Boolean(r.strictPassed),
    perfPass,
    pspPass,
    pspFailReason: g.pspGate?.failReason,
    perfFailures: g.perfGateFailures ?? [],
    liveNodes: tel ? tel.liveNodes : null,
    idleOps: tel ? Number(tel.idleOpsPerFrame.toFixed(2)) : null,
    activeOps: tel ? Number(tel.gestureOpsPerFrame.toFixed(2)) : null,
    evalMs: m ? Math.round(m.eval_us / 1000) : null,
    avgWorkMs: m ? Number((m.avg_work_us / 1000).toFixed(2)) : null,
    maxWorkMs: m ? Number((m.max_work_us / 1000).toFixed(2)) : null,
    arenaMb: m ? Number((m.arena_bump_bytes / (1024 * 1024)).toFixed(2)) : null,
    jsKb: m ? Math.round(m.bundle_bytes / 1024) : tel ? Math.round(tel.jsBytes / 1024) : null,
    loc: lastPhase?.code.nonEmptyLines ?? 0,
    files: lastPhase?.code.files ?? 0,
    regressions: r.regressions?.length ?? 0,
    frictionPct: Math.round((r.verificationFrictionRate ?? 0) * 100),
    tokens: tok,
    immerAudit: auditImmerUsage(join(trialDir, "workspace")),
    checks: g.checks.map((c) => ({
      id: c.id,
      phase: c.phase,
      passed: c.passed,
      weight: c.weight,
      detail: c.detail,
    })),
  };
}

function loadModelComparison(opts: {
  id: string;
  label: string;
  model: string;
  harness: string;
  runDir: string;
}): ModelComparison {
  const variants = {} as Record<VariantId, VariantSummary>;
  const avg = (xs: number[]) => (xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

  for (const variant of VARIANTS) {
    const cells = {} as Record<TaskName, TaskCell>;
    let sumRaw = 0;
    let sumModern = 0;
    let sum333 = 0;
    let sumComp = 0;
    let checksPassed = 0;
    let checksTotal = 0;
    let perfPassCount = 0;
    let pspPassCount = 0;
    let strictPassCount = 0;
    let totalLoc = 0;
    const evals: number[] = [];
    const avgWorks: number[] = [];
    const peakWorks: number[] = [];
    const arenas: number[] = [];
    const jsKbs: number[] = [];
    const tokens = zeroTokens();

    for (const task of TASKS) {
      const cell = loadTrial(opts.runDir, task, variant);
      cells[task] = cell;
      addTokens(tokens, cell.tokens);
      sumRaw += cell.rawPct;
      sumModern += cell.modernPct;
      sum333 += cell.physics333Pct;
      sumComp += cell.compositeScore;
      checksPassed += cell.passed;
      checksTotal += cell.total;
      if (cell.perfPass) perfPassCount++;
      if (cell.pspPass) pspPassCount++;
      if (cell.strictPassed) strictPassCount++;
      totalLoc += cell.loc;
      if (cell.evalMs !== null) evals.push(cell.evalMs);
      if (cell.avgWorkMs !== null) avgWorks.push(cell.avgWorkMs);
      if (cell.maxWorkMs !== null) peakWorks.push(cell.maxWorkMs);
      if (cell.arenaMb !== null) arenas.push(cell.arenaMb);
      if (cell.jsKb !== null) jsKbs.push(cell.jsKb);
    }

    const modernAvg = Number((sumModern / TASKS.length).toFixed(1));
    const physics333Avg = Number((sum333 / TASKS.length).toFixed(1));

    variants[variant] = {
      variant,
      label: VARIANT_LABELS[variant],
      rawAvg: Number((sumRaw / TASKS.length).toFixed(1)),
      modernAvg,
      physics333Avg,
      compositeAvg: Number((sumComp / TASKS.length).toFixed(1)),
      checksPassed,
      checksTotal,
      perfPassCount,
      pspPassCount,
      strictPassCount,
      telemetryCount: evals.length,
      meanEvalMs: evals.length > 0 ? Math.round(avg(evals)!) : null,
      meanAvgWorkMs: avgWorks.length > 0 ? Number(avg(avgWorks)!.toFixed(2)) : null,
      worstPeakWorkMs: peakWorks.length > 0 ? Number(Math.max(...peakWorks).toFixed(2)) : null,
      meanArenaMb: arenas.length > 0 ? Number(avg(arenas)!.toFixed(2)) : null,
      meanJsKb: jsKbs.length > 0 ? Math.round(avg(jsKbs)!) : null,
      totalLoc,
      tokens,
      kTokPerModernPt: modernAvg > 0 && tokens.total > 0 ? Math.round(tokens.total / 1000 / modernAvg) : null,
      kTokPer333Pt: physics333Avg > 0 && tokens.total > 0 ? Math.round(tokens.total / 1000 / physics333Avg) : null,
      kOutPerCheck:
        checksPassed > 0 && tokens.output > 0
          ? Number((tokens.output / 1000 / checksPassed).toFixed(1))
          : null,
      cells,
    };
  }

  return {
    id: opts.id,
    label: opts.label,
    model: opts.model,
    harness: opts.harness,
    runId: opts.runDir.split("/").pop() ?? opts.id,
    variants,
  };
}

function fmtDelta(a: number, b: number, digits = 1): string {
  const d = b - a;
  const sign = d > 0 ? "+" : "";
  return `${sign}${d.toFixed(digits)}`;
}

function fmtM(n: number): string {
  return `${(n / 1_000_000).toFixed(2)}M`;
}

function fmtCellScore(c: TaskCell, mode: "raw" | "modern" | "physics333"): string {
  const score = mode === "raw" ? c.rawPct : mode === "modern" ? c.modernPct : c.physics333Pct;
  const tag = !c.buildOk
    ? " ERR"
    : mode === "physics333" && !c.pspPass
      ? " PSP↓"
      : mode !== "raw" && !c.perfPass
        ? " PERF↓"
        : "";
  return `${score.toFixed(1)} (${c.passed}/${c.total}${tag})`;
}

function renderMarkdown(models: ModelComparison[]): string {
  const lines: string[] = [
    "# AX333 React 19 vs React 19 + ImmerJS Comparison",
    "",
    "- **Independent Variable**: Plain **React 19** (`react`, standard immutable updates without Immer) vs **React 19 + ImmerJS** (`react-immer`, `immer@11.2.14` + `use-immer@0.11.0` draft mutations).",
    "- **Controlled Variables**: Identical React 19 PocketJS custom reconciler (`@pocketjs/react-adapter`), identical 4 blinded 3-phase AX333 tasks (`clear`, `linear`, `lody`, `affine`, 69 deterministic checks total), identical strict performance budgets (`idleOps <= 1/f`, `activeOps <= 25/f`, `liveNodes <= 145`), and identical **Sony PSP 333MHz 60fps** gate (`PPSSPPHeadless`, `POCKETJS_MINIFY=1`).",
    "- **Models Evaluated**:",
    ...models.map((m) => `  - **${m.label}** (\`${m.model}\`, harness: ${m.harness}, run: \`${m.runId}\`)`),
    "- **Scoring Modes** (identical to main AX333 leaderboards):",
    "  - **Raw Functional (%)**: Weighted deterministic check pass rate (`0..100`).",
    "  - **Modern Hardware (PSP OFF)**: `modernPct = perfPass ? rawPct : rawPct * 0.5`.",
    "  - **333MHz Physics (PSP ON)**: `physics333Pct = modernPct * min(1, 16.67/avg_ms) * min(1, 45/peak_ms) * min(1, 8MB/arena)` (`0` on boot/timeout failure).",
    "",
    "## 1. Executive Summary (4-Task Averages)",
    "",
    "| Model | Variant | Raw Avg | Modern Avg | 333MHz Avg | Checks | Perf Gate | PSP 60fps | Total Tokens | kTok / Modern Pt |",
    "|---|---|---:|---:|---:|---:|:---:|:---:|---:|---:|",
  ];

  for (const m of models) {
    const plain = m.variants.react;
    const immer = m.variants["react-immer"];
    for (const v of [plain, immer]) {
      lines.push(
        `| **${m.label}** | ${v.label} (\`${v.variant}\`) | ${v.rawAvg.toFixed(1)} | **${v.modernAvg.toFixed(1)}** | **${v.physics333Avg.toFixed(1)}** | ${v.checksPassed}/${v.checksTotal} | ${v.perfPassCount}/4 | ${v.pspPassCount}/4 | ${fmtM(v.tokens.total)} | ${v.kTokPerModernPt !== null ? `${v.kTokPerModernPt}k` : "∞"} |`,
      );
    }
    lines.push(
      `| **${m.label}** | **Δ (Immer − Plain)** | **${fmtDelta(plain.rawAvg, immer.rawAvg)}** | **${fmtDelta(plain.modernAvg, immer.modernAvg)}** | **${fmtDelta(plain.physics333Avg, immer.physics333Avg)}** | ${fmtDelta(plain.checksPassed, immer.checksPassed, 0)} | ${fmtDelta(plain.perfPassCount, immer.perfPassCount, 0)} | ${fmtDelta(plain.pspPassCount, immer.pspPassCount, 0)} | ${fmtDelta(plain.tokens.total / 1_000_000, immer.tokens.total / 1_000_000, 2)}M | ${plain.kTokPerModernPt !== null && immer.kTokPerModernPt !== null ? `${fmtDelta(plain.kTokPerModernPt, immer.kTokPerModernPt, 0)}k` : "—"} |`,
    );
  }

  lines.push("", "## 2. Per-Task Score Comparison (All 4 Tasks)");

  for (const m of models) {
    const plain = m.variants.react;
    const immer = m.variants["react-immer"];
    lines.push(
      "",
      `### ${m.label} (\`${m.model}\`)`,
      "",
      "| Task | Plain Raw | Immer Raw | Δ Raw | Plain Modern | Immer Modern | Δ Modern | Plain 333MHz | Immer 333MHz | Δ 333MHz |",
      "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    );
    for (const task of TASKS) {
      const a = plain.cells[task];
      const b = immer.cells[task];
      lines.push(
        `| \`${task}\` | ${fmtCellScore(a, "raw")} | ${fmtCellScore(b, "raw")} | ${fmtDelta(a.rawPct, b.rawPct)} | ${fmtCellScore(a, "modern")} | ${fmtCellScore(b, "modern")} | **${fmtDelta(a.modernPct, b.modernPct)}** | ${fmtCellScore(a, "physics333")} | ${fmtCellScore(b, "physics333")} | **${fmtDelta(a.physics333Pct, b.physics333Pct)}** |`,
      );
    }
    lines.push(
      `| **Average** | **${plain.rawAvg.toFixed(1)}** | **${immer.rawAvg.toFixed(1)}** | **${fmtDelta(plain.rawAvg, immer.rawAvg)}** | **${plain.modernAvg.toFixed(1)}** | **${immer.modernAvg.toFixed(1)}** | **${fmtDelta(plain.modernAvg, immer.modernAvg)}** | **${plain.physics333Avg.toFixed(1)}** | **${immer.physics333Avg.toFixed(1)}** | **${fmtDelta(plain.physics333Avg, immer.physics333Avg)}** |`,
    );
  }

  lines.push("", "## 3. Per-Task Runtime & Sony PSP 333MHz Telemetry", "");
  lines.push(
    "| Model | Task | Variant | Checks | Perf Gate | PSP 60fps | Live Nodes | Idle/Active Ops | Bundle | Cold Eval | Avg Work/f | Peak Work/f | Arena | Failure Detail |",
    "|---|---|---|---:|:---:|:---:|---:|---:|---:|---:|---:|---:|---:|---|",
  );
  for (const m of models) {
    for (const task of TASKS) {
      for (const variant of VARIANTS) {
        const c = m.variants[variant].cells[task];
        const detail = !c.buildOk
          ? "runtime/build boot error"
          : !c.pspPass
            ? c.pspFailReason ?? "PSP gate failed"
            : !c.perfPass
              ? c.perfFailures.join("; ")
              : "—";
        lines.push(
          `| ${m.label} | \`${task}\` | \`${variant}\` | ${c.passed}/${c.total} | ${c.perfPass ? "PASS" : "FAIL"} | ${c.pspPass ? "PASS" : "FAIL"} | ${c.liveNodes ?? "—"} | ${c.idleOps !== null && c.activeOps !== null ? `${c.idleOps} / ${c.activeOps}` : "—"} | ${c.jsKb !== null ? `${c.jsKb} KB` : "—"} | ${c.evalMs !== null ? `${c.evalMs} ms` : "—"} | ${c.avgWorkMs !== null ? `${c.avgWorkMs.toFixed(2)} ms` : "—"} | ${c.maxWorkMs !== null ? `${c.maxWorkMs.toFixed(2)} ms` : "—"} | ${c.arenaMb !== null ? `${c.arenaMb.toFixed(2)} MB` : "—"} | ${detail} |`,
        );
      }
    }
  }

  lines.push("", "## 4. Token Usage, Authoring Effort & Code Footprint", "");
  lines.push(
    "| Model | Variant | LOC (4 tasks) | Output | Uncached In | Cache Read | Total Tokens | Wall Time | kTok / Modern Pt | kOut / Check |",
    "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|",
  );
  for (const m of models) {
    for (const variant of VARIANTS) {
      const v = m.variants[variant];
      lines.push(
        `| **${m.label}** | ${v.label} | ${v.totalLoc} | ${fmtM(v.tokens.output)} | ${fmtM(v.tokens.uncachedIn)} | ${fmtM(v.tokens.cacheRead)} | **${fmtM(v.tokens.total)}** | ${v.tokens.durationSec}s | ${v.kTokPerModernPt !== null ? `${v.kTokPerModernPt}k` : "∞"} | ${v.kOutPerCheck !== null ? `${v.kOutPerCheck.toFixed(1)}k` : "∞"} |`,
      );
    }
  }

  lines.push("", "## 5. Per-Check Differences (`react` vs `react-immer`)");
  for (const m of models) {
    lines.push("", `### ${m.label}`);
    let diffCount = 0;
    for (const task of TASKS) {
      const a = m.variants.react.cells[task];
      const b = m.variants["react-immer"].cells[task];
      const ids = [...new Set([...a.checks.map((c) => c.id), ...b.checks.map((c) => c.id)])];
      const diffs = ids
        .map((id) => ({
          id,
          plain: a.checks.find((c) => c.id === id),
          immer: b.checks.find((c) => c.id === id),
        }))
        .filter((x) => Boolean(x.plain?.passed) !== Boolean(x.immer?.passed));
      if (diffs.length === 0) continue;
      diffCount += diffs.length;
      lines.push("", `#### \`${task}\``, "", "| Check | Phase | React 19 | React 19 + ImmerJS | Detail |", "|---|---:|:---:|:---:|---|");
      for (const d of diffs) {
        const pStatus = d.plain ? (d.plain.passed ? "PASS" : "FAIL") : "ERR";
        const iStatus = d.immer ? (d.immer.passed ? "PASS" : "FAIL") : "ERR";
        const note = !d.immer?.passed
          ? d.immer?.detail ?? "failed"
          : d.plain?.detail ?? "fixed with Immer";
        lines.push(`| \`${d.id}\` | P${d.plain?.phase ?? d.immer?.phase ?? "?"} | ${pStatus} | ${iStatus} | ${note.replace(/\|/g, "\\|").slice(0, 140)} |`);
      }
    }
    if (diffCount === 0) {
      lines.push("", "_All 69 functional checks had identical pass/fail outcomes between `react` and `react-immer`._");
    }
  }

  lines.push("", "## 6. ImmerJS Isolation & Adoption Audit", "");
  lines.push("| Model | Task | `react` imports Immer? | `react-immer` uses Immer? | `react-immer` Immer Files |");
  lines.push("|---|---|:---:|:---:|---|");
  for (const m of models) {
    for (const task of TASKS) {
      const a = m.variants.react.cells[task].immerAudit;
      const b = m.variants["react-immer"].cells[task].immerAudit;
      const aUsed = a.importsImmer || a.importsUseImmer;
      const bUsed = b.importsImmer || b.importsUseImmer;
      const pkgs = [b.importsImmer ? "`immer`" : "", b.importsUseImmer ? "`use-immer`" : ""]
        .filter(Boolean)
        .join(" + ");
      lines.push(
        `| ${m.label} | \`${task}\` | ${aUsed ? "YES (VIOLATION)" : "No"} | ${bUsed ? `Yes (${pkgs})` : "No"} | ${b.matchedFiles.length > 0 ? b.matchedFiles.map((f) => `\`${f}\``).join(", ") : "—"} |`,
      );
    }
  }
  lines.push("", "## 7. Key Takeaways & Measurement Notes", "");
  lines.push(
    "- **DeepSeek-V4.1-Flash**: Introducing ImmerJS raised Modern Hardware average from **77.0 -> 91.3 (+14.3)** and 333MHz Physics average from **46.8 -> 55.3 (+8.5)** (`63/69 -> 64/69` checks, Perf Gate `3/4 -> 4/4`, PSP 60fps `0/4 -> 1/4`), while reducing authored code (`6690 -> 6416` LOC) and token cost per Modern point (`746k -> 618k`).",
    "- **Codex GPT-6.2-Astra (xhigh)**: Total checks edged up (`66/69 -> 67/69`, achieving a `22/22` strict pass on `clear` vs `20/22` without Immer) with fewer LOC (`4045 -> 3730`) and fewer tokens (`105.22M -> 96.04M`), while weighted Modern Avg dipped slightly (**97.3 -> 96.3, -1.0**) due to one missed z-order check on `affine`. Under the **333MHz PSP QuickJS gate**, ImmerJS Proxy/copy-on-write overhead increased peak frame work on `linear` (`50.0 -> 71.1 ms`) and `lody` (`77.7 -> 143.9 ms`) and nudged `affine` avg work from `16.34 ms` (PASS) to `16.87 ms` (FAIL), lowering Codex's 333MHz Physics average from **85.0 -> 69.6 (-15.4)**.",
    "- **Token telemetry note**: In the Codex `clear` trial, both `react` and `react-immer` reached the 25-minute Phase 3 timeout (`1500s`) after completing code edits and verification, so Codex did not emit a final Phase 3 `turn.completed` usage record for either variant; Phase 1–2 tokens are included symmetrically for both. All other 14 trials emitted complete 3-phase token usage.",
    "",
  );

  return lines.join("\n");
}

function main() {
  const args = process.argv.slice(2);
  const getArg = (name: string) =>
    args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

  const deepseekDir = resolve(
    AX333_ROOT,
    getArg("deepseek") ?? ".ax333-runs/ax333-react-immer-deepseek",
  );
  const codexDir = resolve(
    AX333_ROOT,
    getArg("codex") ?? ".ax333-runs/ax333-react-immer-codex-astra-xhigh",
  );
  const writeResults = args.includes("--write");

  const models: ModelComparison[] = [
    loadModelComparison({
      id: "deepseek-flash",
      label: "DeepSeek-V4.1-Flash",
      model: "deepseek-flash",
      harness: "`pi` (`@earendil-works/pi-coding-agent`, isolated 3-phase turns)",
      runDir: deepseekDir,
    }),
    loadModelComparison({
      id: "codex-gpt-6.2-astra-xhigh",
      label: "Codex GPT-6.2-Astra (xhigh)",
      model: "gpt-6.2-astra (reasoning=xhigh)",
      harness: "`codex exec` / `codex exec resume` (isolated `--ignore-user-config`, 3-phase turns)",
      runDir: codexDir,
    }),
  ];

  const md = renderMarkdown(models);
  const payload = {
    generatedAt: new Date().toISOString(),
    tasks: [...TASKS],
    variants: [...VARIANTS],
    models,
  };

  if (writeResults) {
    const outDir = join(AX333_ROOT, "results");
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, "react-immer-comparison.md"), md, "utf8");
    writeFileSync(join(outDir, "react-immer-summary.json"), JSON.stringify(payload, null, 2) + "\n", "utf8");
    console.log(`Wrote ${join(outDir, "react-immer-comparison.md")} and ${join(outDir, "react-immer-summary.json")}`);
  } else {
    console.log(md);
  }
}

main();
