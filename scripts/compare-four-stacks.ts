// Aggregates paired n=3 DeepSeek-V4.1-Flash AX333 benchmarks across all 4 stacks:
//   - hd-lang + LVGL 9.6  (ax333-hd-vs-moonbit-r{1,2,3})
//   - MoonBit + LVGL 9.6  (ax333-hd-vs-moonbit-r{1,2,3})
//   - C + LVGL 9.6        (ax333-vanilla-vs-lvgl-r{1,2,3})
//   - PocketJS + Vanilla  (ax333-vanilla-vs-lvgl-r{1,2,3})

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";

const TASKS = ["clear", "linear", "lody", "affine"] as const;
type Task = (typeof TASKS)[number];

interface TrialStats {
  run: string;
  task: Task;
  fw: string;
  raw: number;
  modern: number;
  ax333: number;
  funcPct: number;
  passedChecks: number;
  totalChecks: number;
  buildOk: boolean;
  perfPass: boolean;
  pspPass: boolean;
  strictPass: boolean;
  pspAvgMs: number | null;
  pspMaxMs: number | null;
  pspMemMb: number | null;
  pspEvalMs: number | null;
  turns: number;
  tokens: number;
  timeSec: number;
  loc: number;
  friction: number;
  regressions: number;
  idleOps: number | null;
  activeOps: number | null;
  liveNodes: number | null;
}

const SCAFFOLD_FILES_BY_FW: Record<string, Set<string>> = {
  hd: new Set([
    "src/ui.hd",
    "src/domain/mod.hd",
    "src/domain/model.hd",
    "src/domain/palette.hd",
    "src/domain/metrics.hd",
    "src/domain/keypad.hd",
    "src/domain/sync.hd",
    "src/domain/theme.hd",
    "src/domain/transport.hd",
    "src/domain/scene.hd",
  ]),
  moonbit: new Set([
    "src/ui/ui.mbt",
    "src/domain/model.mbt",
    "src/domain/palette.mbt",
    "src/domain/metrics.mbt",
    "src/domain/keypad.mbt",
    "src/domain/sync.mbt",
    "src/domain/theme.mbt",
    "src/domain/transport.mbt",
    "src/domain/scene.mbt",
  ]),
};

function computeTrueLoc(wsDir: string, fw: string, fallbackLoc: number): number {
  const skip = SCAFFOLD_FILES_BY_FW[fw];
  if (!skip || !existsSync(join(wsDir, "src"))) return fallbackLoc;
  const exts = fw === "hd" ? new Set([".hd"]) : new Set([".mbt"]);
  let total = 0;
  const walk = (d: string) => {
    for (const n of readdirSync(d)) {
      if (n.startsWith(".") || n === "build" || n === "_build") continue;
      const full = join(d, n);
      if (statSync(full).isDirectory()) walk(full);
      else if (exts.has(extname(n))) {
        const rel = relative(wsDir, full);
        // Note: in affine/hd r3, agent created src/domain/model.hd (which is NOT a scaffolded file for affine!)
        if (skip.has(rel)) {
          // Only skip model.hd if task is clear
          if (!(rel === "src/domain/model.hd" && !existsSync(join(wsDir, "src/domain/keypad.hd")))) {
            continue;
          }
        }
        total += readFileSync(full, "utf8").split(/\r?\n/).filter((l) => l.trim().length > 0).length;
      }
    }
  };
  walk(join(wsDir, "src"));
  return total;
}

function loadTrial(run: string, task: Task, fw: string): TrialStats {
  const base = join(".ax333-runs", run, task, fw);
  const r = JSON.parse(readFileSync(join(base, "report.json"), "utf8"));
  const fg = r.finalGrade;
  const maxW = fg.checks.reduce((s: number, c: any) => s + c.weight, 0);
  const earned = fg.checks.reduce((s: number, c: any) => s + (c.passed ? c.weight : 0), 0);
  const funcRatio = maxW > 0 ? earned / maxW : 0;

  // Recompute Raw (no gate multiplier) and Modern (perf gate only)
  const p1 = r.phases[0];
  const p1Base = Math.max(1, p1?.grade.phase1PassCount ?? 1);
  const regRes = (p1?.grade.phase1PassCount ?? 0) === 0 ? 0 : Math.max(0, 1 - r.regressions.length / p1Base);
  const totalTurns = r.phases.reduce((s: number, ph: any) => s + ph.agent.turns, 0);
  const turnBudgetRef = Math.max(18, (r.difficulty.maxTurnsPerPhase || 40) * r.phases.length);
  const turnScore = Math.max(0, Math.min(1, 1 - Math.max(0, totalTurns - 15) / turnBudgetRef));
  const eff = 0.5 * (1 - r.verificationFrictionRate) + 0.5 * turnScore;
  const raw = Number((100 * (0.8 * funcRatio + 0.1 * regRes + 0.1 * eff)).toFixed(1));
  const perfMult = !fg.perfGatePassed && r.difficulty.perfGate === "strict" ? 0.5 : 1.0;
  const modern = Number((raw * perfMult).toFixed(1));
  const pspPass = !!fg.buildOk && (!fg.pspGate || !!fg.pspGate.passed);
  const ax333 = r.compositeScore;

  const pm = fg.pspGate?.metrics;
  const tel = fg.telemetry;
  const fallbackLoc = r.phases[r.phases.length - 1]?.code?.nonEmptyLines ?? 0;

  return {
    run,
    task,
    fw,
    raw,
    modern,
    ax333,
    funcPct: funcRatio * 100,
    passedChecks: fg.checks.filter((c: any) => c.passed).length,
    totalChecks: fg.checks.length,
    buildOk: !!fg.buildOk,
    perfPass: !!fg.perfGatePassed,
    pspPass,
    strictPass: !!r.strictPassed,
    pspAvgMs: pm ? pm.avg_work_us / 1000 : null,
    pspMaxMs: pm ? pm.max_work_us / 1000 : null,
    pspMemMb: pm ? pm.arena_bump_bytes / (1024 * 1024) : null,
    pspEvalMs: pm ? pm.eval_us / 1000 : null,
    turns: totalTurns,
    tokens: r.phases.reduce((s: number, ph: any) => s + ph.agent.totalTokens, 0),
    timeSec: r.phases.reduce((s: number, ph: any) => s + ph.agent.durationMs, 0) / 1000,
    loc: computeTrueLoc(join(base, "workspace"), fw, fallbackLoc),
    friction: r.verificationFrictionRate * 100,
    regressions: r.regressions.length,
    idleOps: tel ? tel.idleOpsPerFrame : null,
    activeOps: tel ? tel.gestureOpsPerFrame : null,
    liveNodes: tel ? tel.liveNodes : null,
  };
}

function mean(xs: number[]): number {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}
function sd(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
}
function fmtMS(xs: number[], dec = 1): string {
  return `${mean(xs).toFixed(dec)}±${sd(xs).toFixed(dec)}`;
}

const STACKS: { id: string; label: string; runs: string[]; fw: string }[] = [
  { id: "lvgl", label: "C + LVGL 9.6", runs: ["ax333-vanilla-vs-lvgl-r1", "ax333-vanilla-vs-lvgl-r2", "ax333-vanilla-vs-lvgl-r3"], fw: "lvgl" },
  { id: "vanilla", label: "PocketJS + Vanilla", runs: ["ax333-vanilla-vs-lvgl-r1", "ax333-vanilla-vs-lvgl-r2", "ax333-vanilla-vs-lvgl-r3"], fw: "vanilla" },
  { id: "hd", label: "hd-lang + LVGL 9.6", runs: ["ax333-hd-vs-moonbit-r1", "ax333-hd-vs-moonbit-r2", "ax333-hd-vs-moonbit-r3"], fw: "hd" },
  { id: "moonbit", label: "MoonBit + LVGL 9.6", runs: ["ax333-hd-vs-moonbit-r1", "ax333-hd-vs-moonbit-r2", "ax333-hd-vs-moonbit-r3"], fw: "moonbit" },
];

const allByStack = new Map<string, TrialStats[]>();
for (const s of STACKS) {
  const trials: TrialStats[] = [];
  for (const run of s.runs) {
    for (const t of TASKS) trials.push(loadTrial(run, t, s.fw));
  }
  allByStack.set(s.id, trials);
}

console.log("=== 4-STACK MACRO SUMMARY (n=3 reps x 4 tasks = 12 trials per stack, 48 trials total) ===");
for (const s of STACKS) {
  const ts = allByStack.get(s.id)!;
  const repRaw = s.runs.map((r) => mean(ts.filter((x) => x.run === r).map((x) => x.raw)));
  const repMod = s.runs.map((r) => mean(ts.filter((x) => x.run === r).map((x) => x.modern)));
  const repAx = s.runs.map((r) => mean(ts.filter((x) => x.run === r).map((x) => x.ax333)));
  const repFn = s.runs.map((r) => mean(ts.filter((x) => x.run === r).map((x) => x.funcPct)));
  const repTok = s.runs.map((r) => ts.filter((x) => x.run === r).reduce((a, b) => a + b.tokens, 0) / 1e6);
  const pspAvgs = ts.map((x) => x.pspAvgMs).filter((v): v is number => v !== null);
  const pspMaxs = ts.map((x) => x.pspMaxMs).filter((v): v is number => v !== null);
  const pspMems = ts.map((x) => x.pspMemMb).filter((v): v is number => v !== null);
  console.log(
    `${s.label.padEnd(20)} | Raw=${fmtMS(repRaw).padEnd(10)} | Mod=${fmtMS(repMod).padEnd(10)} | 333MHz=${fmtMS(repAx).padEnd(10)} | Func=${fmtMS(repFn).padEnd(10)}% | Build=${ts.filter((x) => x.buildOk).length}/12 Perf=${ts.filter((x) => x.perfPass).length}/12 PSP=${ts.filter((x) => x.pspPass).length}/12 Strict=${ts.filter((x) => x.strictPass).length}/12 | Tok/4task=${fmtMS(repTok)}M | LOC=${Math.round(mean(ts.map((x) => x.loc)))} | Turns=${mean(ts.map((x) => x.turns)).toFixed(1)} | Fric=${mean(ts.map((x) => x.friction)).toFixed(1)}% | PSPavg=${mean(pspAvgs).toFixed(2)}ms PSPmax=${mean(pspMaxs).toFixed(2)}ms Mem=${mean(pspMems).toFixed(2)}MB`,
  );
}

console.log("\n=== PER-TASK BREAKDOWN (hd vs moonbit vs lvgl vs vanilla) ===");
for (const t of TASKS) {
  console.log(`\n-- Task: ${t} --`);
  for (const s of STACKS) {
    const ts = allByStack.get(s.id)!.filter((x) => x.task === t);
    const pspAvgs = ts.map((x) => x.pspAvgMs).filter((v): v is number => v !== null);
    const pspMaxs = ts.map((x) => x.pspMaxMs).filter((v): v is number => v !== null);
    const pspMems = ts.map((x) => x.pspMemMb).filter((v): v is number => v !== null);
    console.log(
      `  ${s.label.padEnd(20)} Raw=${fmtMS(ts.map((x) => x.raw)).padEnd(10)} Mod=${fmtMS(ts.map((x) => x.modern)).padEnd(10)} 333=${fmtMS(ts.map((x) => x.ax333)).padEnd(10)} Func=${fmtMS(ts.map((x) => x.funcPct)).padEnd(10)}% Perf=${ts.filter((x) => x.perfPass).length}/3 PSP=${ts.filter((x) => x.pspPass).length}/3 Strict=${ts.filter((x) => x.strictPass).length}/3 Tok=${mean(ts.map((x) => x.tokens / 1e6)).toFixed(2)}M LOC=${Math.round(mean(ts.map((x) => x.loc)))} PSP=${pspAvgs.length ? `${mean(pspAvgs).toFixed(2)}/${mean(pspMaxs).toFixed(2)}ms (${mean(pspMems).toFixed(2)}MB)` : "-"}`,
    );
  }
}

console.log("\n=== PAIRED HEAD-TO-HEAD: hd vs moonbit (12 paired trials) ===");
const hdAll = allByStack.get("hd")!;
const mbtAll = allByStack.get("moonbit")!;
const metrics: [string, (x: TrialStats) => number][] = [
  ["Raw", (x) => x.raw],
  ["Modern", (x) => x.modern],
  ["AX333 (333MHz)", (x) => x.ax333],
  ["Functional %", (x) => x.funcPct],
  ["Tokens (M)", (x) => x.tokens / 1e6],
  ["Turns", (x) => x.turns],
  ["True LOC", (x) => x.loc],
];
for (const [name, fn] of metrics) {
  const diffs = hdAll.map((h, i) => fn(h) - fn(mbtAll[i]!));
  const wins = diffs.filter((d) => d > 0.05).length;
  const losses = diffs.filter((d) => d < -0.05).length;
  const ties = diffs.length - wins - losses;
  const m = mean(diffs);
  const se = sd(diffs) / Math.sqrt(diffs.length);
  const tStat = se > 0 ? m / se : 0;
  console.log(`  ${name.padEnd(16)}: hd - moonbit = ${m >= 0 ? "+" : ""}${m.toFixed(2)} ± ${sd(diffs).toFixed(2)} (SE=${se.toFixed(2)}, t=${tStat.toFixed(2)}, df=11) | wins=${wins} losses=${losses} ties=${ties}`);
}
