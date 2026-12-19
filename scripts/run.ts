// Main CLI runner for the PocketJS Frontend Framework Agent-Authoring Benchmark.
//
// Supports 3 flagship tasks (`clear`, `linear`, `lody`, or `all`), all 8 frameworks
// (`solid`, `vue-vapor`, `octane`, `svelte`, `effect-ui`, `vanilla`, `react`, `angular`),
// continuous difficulty knobs (`--difficulty=standard|hard|extreme` + per-knob overrides),
// and real Sony PSP 333MHz verification via PPSSPPHeadless.
//
// Usage:
//   bun eval/run.ts --task=linear --frameworks=solid,svelte,react,vanilla --difficulty=hard
//   bun eval/run.ts --task=all --scaffold-only

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ADAPTERS, ALL_FRAMEWORKS, type FrameworkId } from "../adapters/registry.ts";
import type { GradeResult } from "../graders/clear-grader.ts";
import type { TaskId } from "../graders/grade-cli.ts";
import {
  formatDifficultySummary,
  resolveDifficulty,
  type DifficultyConfig,
  type DifficultyOverrides,
  type DifficultyPreset,
  type PerfGateLevel,
  type ScaffoldingLevel,
} from "../lib/difficulty.ts";
import {
  computeCompositeScore,
  countLoc,
  diffSnapshots,
  renderAggregateReport,
  renderMarkdownReport,
  snapshotAuthoredSources,
  type FrameworkTrialReport,
  type PhaseRecord,
} from "../lib/metrics.ts";
import {
  inferPiProvider,
  loadApiEnv,
  PI_PROVIDERS,
  preparePiAgentDir,
  runPiPhase,
  type PiProviderId,
} from "../lib/pi-runner.ts";
import { AX333_ROOT, RUNS_DIR } from "../lib/pocket-root.ts";
import type { PspGateLevel } from "../lib/psp-gate.ts";
import {
  AFFINE_PHASE1_PROMPT,
  AFFINE_PHASE2_PROMPT,
  AFFINE_PHASE3_PROMPT,
  AFFINE_SYSTEM_PROMPT,
} from "../tasks/affine/prompts.ts";
import { scaffoldAffineWorkspace } from "../tasks/affine/scaffold.ts";
import { PHASE1_PROMPT, PHASE2_PROMPT, PHASE3_PROMPT, SYSTEM_PROMPT } from "../tasks/clear/prompts.ts";
import {
  LVGL_PHASE1_PROMPT,
  LVGL_PHASE2_PROMPT,
  LVGL_PHASE3_PROMPT,
  LVGL_SYSTEM_PROMPT,
} from "../tasks/clear/prompts-lvgl.ts";
import {
  LVGL_LODY_PHASE1_PROMPT,
  LVGL_LODY_PHASE2_PROMPT,
  LVGL_LODY_PHASE3_PROMPT,
  LVGL_LODY_SYSTEM_PROMPT,
} from "../tasks/lody/prompts-lvgl.ts";
import {
  LVGL_LINEAR_PHASE1_PROMPT,
  LVGL_LINEAR_PHASE2_PROMPT,
  LVGL_LINEAR_PHASE3_PROMPT,
  LVGL_LINEAR_SYSTEM_PROMPT,
} from "../tasks/linear/prompts-lvgl.ts";
import {
  LVGL_AFFINE_PHASE1_PROMPT,
  LVGL_AFFINE_PHASE2_PROMPT,
  LVGL_AFFINE_PHASE3_PROMPT,
  LVGL_AFFINE_SYSTEM_PROMPT,
} from "../tasks/affine/prompts-lvgl.ts";
import {
  HD_PHASE1_PROMPT,
  HD_PHASE2_PROMPT,
  HD_PHASE3_PROMPT,
  HD_SYSTEM_PROMPT,
} from "../tasks/clear/prompts-hd.ts";
import {
  HD_LODY_PHASE1_PROMPT,
  HD_LODY_PHASE2_PROMPT,
  HD_LODY_PHASE3_PROMPT,
  HD_LODY_SYSTEM_PROMPT,
} from "../tasks/lody/prompts-hd.ts";
import {
  HD_LINEAR_PHASE1_PROMPT,
  HD_LINEAR_PHASE2_PROMPT,
  HD_LINEAR_PHASE3_PROMPT,
  HD_LINEAR_SYSTEM_PROMPT,
} from "../tasks/linear/prompts-hd.ts";
import {
  HD_AFFINE_PHASE1_PROMPT,
  HD_AFFINE_PHASE2_PROMPT,
  HD_AFFINE_PHASE3_PROMPT,
  HD_AFFINE_SYSTEM_PROMPT,
} from "../tasks/affine/prompts-hd.ts";
import {
  MOONBIT_PHASE1_PROMPT,
  MOONBIT_PHASE2_PROMPT,
  MOONBIT_PHASE3_PROMPT,
  MOONBIT_SYSTEM_PROMPT,
} from "../tasks/clear/prompts-moonbit.ts";
import {
  MOONBIT_LODY_PHASE1_PROMPT,
  MOONBIT_LODY_PHASE2_PROMPT,
  MOONBIT_LODY_PHASE3_PROMPT,
  MOONBIT_LODY_SYSTEM_PROMPT,
} from "../tasks/lody/prompts-moonbit.ts";
import {
  MOONBIT_LINEAR_PHASE1_PROMPT,
  MOONBIT_LINEAR_PHASE2_PROMPT,
  MOONBIT_LINEAR_PHASE3_PROMPT,
  MOONBIT_LINEAR_SYSTEM_PROMPT,
} from "../tasks/linear/prompts-moonbit.ts";
import {
  MOONBIT_AFFINE_PHASE1_PROMPT,
  MOONBIT_AFFINE_PHASE2_PROMPT,
  MOONBIT_AFFINE_PHASE3_PROMPT,
  MOONBIT_AFFINE_SYSTEM_PROMPT,
} from "../tasks/affine/prompts-moonbit.ts";
import {
  QML_PHASE1_PROMPT,
  QML_PHASE2_PROMPT,
  QML_PHASE3_PROMPT,
  QML_SYSTEM_PROMPT,
} from "../tasks/clear/prompts-qml.ts";
import {
  QML_LODY_PHASE1_PROMPT,
  QML_LODY_PHASE2_PROMPT,
  QML_LODY_PHASE3_PROMPT,
  QML_LODY_SYSTEM_PROMPT,
} from "../tasks/lody/prompts-qml.ts";
import {
  QML_LINEAR_PHASE1_PROMPT,
  QML_LINEAR_PHASE2_PROMPT,
  QML_LINEAR_PHASE3_PROMPT,
  QML_LINEAR_SYSTEM_PROMPT,
} from "../tasks/linear/prompts-qml.ts";
import {
  QML_AFFINE_PHASE1_PROMPT,
  QML_AFFINE_PHASE2_PROMPT,
  QML_AFFINE_PHASE3_PROMPT,
  QML_AFFINE_SYSTEM_PROMPT,
} from "../tasks/affine/prompts-qml.ts";
import { scaffoldWorkspace as scaffoldClear } from "../tasks/clear/scaffold.ts";
import {
  LINEAR_PHASE1_PROMPT,
  LINEAR_PHASE2_PROMPT,
  LINEAR_PHASE3_PROMPT,
  LINEAR_SYSTEM_PROMPT,
} from "../tasks/linear/prompts.ts";
import { scaffoldLinearWorkspace } from "../tasks/linear/scaffold.ts";
import {
  LODY_PHASE1_PROMPT,
  LODY_PHASE2_PROMPT,
  LODY_PHASE3_PROMPT,
  LODY_SYSTEM_PROMPT,
} from "../tasks/lody/prompts.ts";
import { scaffoldLodyWorkspace } from "../tasks/lody/scaffold.ts";

const GRADE_CLI = resolve(AX333_ROOT, "graders/grade-cli.ts");

interface TaskSpec {
  id: TaskId;
  systemPrompt: string;
  phasePrompts: readonly string[];
  scaffold: (fw: FrameworkId, workspaceDir: string, difficulty: DifficultyConfig) => void;
}

const TASKS: Record<TaskId, TaskSpec> = {
  clear: {
    id: "clear",
    systemPrompt: SYSTEM_PROMPT,
    phasePrompts: [PHASE1_PROMPT, PHASE2_PROMPT, PHASE3_PROMPT],
    scaffold: (fw, dir, diff) =>
      scaffoldClear(fw, dir, { scaffolding: diff.scaffolding, dualModality: diff.dualModality }),
  },
  linear: {
    id: "linear",
    systemPrompt: LINEAR_SYSTEM_PROMPT,
    phasePrompts: [LINEAR_PHASE1_PROMPT, LINEAR_PHASE2_PROMPT, LINEAR_PHASE3_PROMPT],
    scaffold: (fw, dir, diff) => scaffoldLinearWorkspace(fw, dir, { scaffolding: diff.scaffolding }),
  },
  lody: {
    id: "lody",
    systemPrompt: LODY_SYSTEM_PROMPT,
    phasePrompts: [LODY_PHASE1_PROMPT, LODY_PHASE2_PROMPT, LODY_PHASE3_PROMPT],
    scaffold: (fw, dir, diff) => scaffoldLodyWorkspace(fw, dir, { scaffolding: diff.scaffolding }),
  },
  affine: {
    id: "affine",
    systemPrompt: AFFINE_SYSTEM_PROMPT,
    phasePrompts: [AFFINE_PHASE1_PROMPT, AFFINE_PHASE2_PROMPT, AFFINE_PHASE3_PROMPT],
    scaffold: (fw, dir, diff) => scaffoldAffineWorkspace(fw, dir, { scaffolding: diff.scaffolding }),
  },
};

// Serialize PSP gate runs so concurrent framework workers never collide on ~/.ppsspp/PocketJS-bench.jsonl.
let pspMutex: Promise<void> = Promise.resolve();
async function withPspLock<T>(needsLock: boolean, fn: () => Promise<T>): Promise<T> {
  if (!needsLock) return fn();
  let release!: () => void;
  const prev = pspMutex;
  pspMutex = new Promise<void>((r) => {
    release = r;
  });
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

export async function gradeWorkspaceIsolated(
  task: TaskId,
  fw: FrameworkId,
  workspaceDir: string,
  outdir: string,
  phaseCount: 1 | 2 | 3,
  difficulty: DifficultyConfig,
): Promise<GradeResult> {
  return withPspLock(difficulty.pspGate !== "off", async () => {
    const proc = Bun.spawn(
      [
        process.execPath,
        GRADE_CLI,
        task,
        fw,
        workspaceDir,
        outdir,
        String(phaseCount),
        JSON.stringify(difficulty),
      ],
      { cwd: AX333_ROOT, stdout: "pipe", stderr: "pipe" },
    );
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);
    if (code !== 0) {
      const msg = (stderr || stdout || `exit code ${code}`).trim().slice(-1200);
      return {
        buildOk: false,
        buildError: `grade-cli crashed (${task}/${fw}, exit=${code}): ${msg}`,
        phase1Score: 0,
        phase1Max: 100,
        phase1PassCount: 0,
        phase1Total: task === "clear" ? 12 : 6,
        ...(phaseCount >= 2 ? { phase2Score: 0, phase2Max: 100, phase2PassCount: 0, phase2Total: task === "clear" ? 4 : 3 } : {}),
        ...(phaseCount >= 3 ? { phase3Score: 0, phase3Max: 100, phase3PassCount: 0, phase3Total: 3 } : {}),
        perfGatePassed: false,
        perfGateFailures: ["grade-cli runtime crash"],
        checks: [],
      };
    }
    const lines = stdout.trim().split(/\r?\n/);
    return JSON.parse(lines[lines.length - 1]!) as GradeResult;
  });
}

interface CliArgs {
  tasks: TaskId[];
  frameworks: FrameworkId[];
  provider: PiProviderId;
  model: string;
  thinking?: string;
  concurrency: number;
  runId: string;
  scaffoldOnly: boolean;
  resume: boolean;
  timeoutMin: number;
  difficulty: DifficultyConfig;
}

function parseArgs(): CliArgs {
  let tasks: TaskId[] = ["clear"];
  let frameworks: FrameworkId[] = [...ALL_FRAMEWORKS];
  let providerOverride: PiProviderId | undefined;
  let model = "deepseek-flash";
  let thinking: string | undefined;
  let concurrency = 4;
  let runId = `run-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}`;
  let scaffoldOnly = false;
  let resume = false;
  let timeoutMin = 8;
  const diffOverrides: DifficultyOverrides = {};

  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith("--task=")) {
      const raw = arg.slice("--task=".length);
      if (raw === "all") tasks = ["clear", "linear", "lody", "affine"];
      else {
        const list = raw.split(",").filter(Boolean) as TaskId[];
        for (const t of list) {
          if (!(t in TASKS)) throw new Error(`Unknown task: ${t}`);
        }
        tasks = list;
      }
    } else if (arg.startsWith("--frameworks=")) {
      const list = arg.slice("--frameworks=".length).split(",").filter(Boolean) as FrameworkId[];
      for (const fw of list) {
        if (!(fw in ADAPTERS)) throw new Error(`Unknown framework: ${fw}`);
      }
      frameworks = list;
    } else if (arg.startsWith("--provider=")) {
      const p = arg.slice("--provider=".length) as PiProviderId;
      if (!PI_PROVIDERS.includes(p)) {
        throw new Error(`Unknown provider: ${p} (expected ${PI_PROVIDERS.join(", ")})`);
      }
      providerOverride = p;
    } else if (arg.startsWith("--model=")) {
      model = arg.slice("--model=".length);
    } else if (arg.startsWith("--thinking=")) {
      thinking = arg.slice("--thinking=".length) || undefined;
    } else if (arg.startsWith("--concurrency=")) {
      concurrency = Math.max(1, Number(arg.slice("--concurrency=".length)) || 1);
    } else if (arg.startsWith("--run-id=")) {
      runId = arg.slice("--run-id=".length);
    } else if (arg === "--scaffold-only") {
      scaffoldOnly = true;
    } else if (arg === "--resume") {
      resume = true;
    } else if (arg.startsWith("--timeout-min=")) {
      timeoutMin = Math.max(1, Number(arg.slice("--timeout-min=".length)) || 8);
    } else if (arg.startsWith("--difficulty=")) {
      diffOverrides.preset = arg.slice("--difficulty=".length) as DifficultyPreset;
    } else if (arg.startsWith("--max-turns=")) {
      diffOverrides.maxTurnsPerPhase = Math.max(0, Number(arg.slice("--max-turns=".length)) || 0);
    } else if (arg.startsWith("--phases=")) {
      const p = Number(arg.slice("--phases=".length));
      if (p === 1 || p === 2 || p === 3) diffOverrides.phases = p;
    } else if (arg.startsWith("--perf-gate=")) {
      diffOverrides.perfGate = arg.slice("--perf-gate=".length) as PerfGateLevel;
    } else if (arg.startsWith("--psp-gate=")) {
      diffOverrides.pspGate = arg.slice("--psp-gate=".length) as PspGateLevel;
    } else if (arg.startsWith("--scaffolding=")) {
      diffOverrides.scaffolding = arg.slice("--scaffolding=".length) as ScaffoldingLevel;
    }
  }

  return {
    tasks,
    frameworks,
    provider: providerOverride ?? inferPiProvider(model),
    model,
    thinking,
    concurrency,
    runId,
    scaffoldOnly,
    resume,
    timeoutMin,
    difficulty: resolveDifficulty(diffOverrides),
  };
}

async function verifyStarterWorkspace(task: TaskId, fw: FrameworkId, workspaceDir: string): Promise<void> {
  for (const script of ["check", "build", "sim"]) {
    const proc = Bun.spawn(["bun", "run", script], {
      cwd: workspaceDir,
      stdout: "pipe",
      stderr: "pipe",
    });
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);
    if (code !== 0) {
      throw new Error(`Starter ${task}/${fw} failed \`bun run ${script}\`:\n${stdout}\n${stderr}`);
    }
  }
}

async function runFrameworkTrial(
  taskSpec: TaskSpec,
  fw: FrameworkId,
  taskRoot: string,
  agentDir: string,
  provider: PiProviderId,
  model: string,
  thinking: string | undefined,
  timeoutMs: number,
  difficulty: DifficultyConfig,
  env: Record<string, string>,
  resume = false,
): Promise<FrameworkTrialReport> {
  const fwRoot = join(taskRoot, fw);
  const savedReport = join(fwRoot, "report.json");
  if (resume && existsSync(savedReport)) {
    const existing = JSON.parse(readFileSync(savedReport, "utf8")) as FrameworkTrialReport;
    console.log(
      `[${taskSpec.id}/${fw}] RESUMED from saved report.json: composite=${existing.compositeScore.toFixed(1)} strictPass=${existing.strictPassed}`,
    );
    return existing;
  }
  const workspaceDir = join(fwRoot, "workspace");
  const sessionDir = join(fwRoot, "sessions");
  const sessionId = `${taskSpec.id}-${fw}`;

  // The C + LVGL track exists for all 4 tasks and gets the C/LVGL-mapped prompts.
  const LVGL_PROMPTS: Record<TaskId, { system: string; phases: string[] }> = {
    clear: { system: LVGL_SYSTEM_PROMPT, phases: [LVGL_PHASE1_PROMPT, LVGL_PHASE2_PROMPT, LVGL_PHASE3_PROMPT] },
    lody: {
      system: LVGL_LODY_SYSTEM_PROMPT,
      phases: [LVGL_LODY_PHASE1_PROMPT, LVGL_LODY_PHASE2_PROMPT, LVGL_LODY_PHASE3_PROMPT],
    },
    linear: {
      system: LVGL_LINEAR_SYSTEM_PROMPT,
      phases: [LVGL_LINEAR_PHASE1_PROMPT, LVGL_LINEAR_PHASE2_PROMPT, LVGL_LINEAR_PHASE3_PROMPT],
    },
    affine: {
      system: LVGL_AFFINE_SYSTEM_PROMPT,
      phases: [LVGL_AFFINE_PHASE1_PROMPT, LVGL_AFFINE_PHASE2_PROMPT, LVGL_AFFINE_PHASE3_PROMPT],
    },
  };
  const HD_PROMPTS: Record<TaskId, { system: string; phases: string[] }> = {
    clear: { system: HD_SYSTEM_PROMPT, phases: [HD_PHASE1_PROMPT, HD_PHASE2_PROMPT, HD_PHASE3_PROMPT] },
    lody: {
      system: HD_LODY_SYSTEM_PROMPT,
      phases: [HD_LODY_PHASE1_PROMPT, HD_LODY_PHASE2_PROMPT, HD_LODY_PHASE3_PROMPT],
    },
    linear: {
      system: HD_LINEAR_SYSTEM_PROMPT,
      phases: [HD_LINEAR_PHASE1_PROMPT, HD_LINEAR_PHASE2_PROMPT, HD_LINEAR_PHASE3_PROMPT],
    },
    affine: {
      system: HD_AFFINE_SYSTEM_PROMPT,
      phases: [HD_AFFINE_PHASE1_PROMPT, HD_AFFINE_PHASE2_PROMPT, HD_AFFINE_PHASE3_PROMPT],
    },
  };
  const MOONBIT_PROMPTS: Record<TaskId, { system: string; phases: string[] }> = {
    clear: { system: MOONBIT_SYSTEM_PROMPT, phases: [MOONBIT_PHASE1_PROMPT, MOONBIT_PHASE2_PROMPT, MOONBIT_PHASE3_PROMPT] },
    lody: {
      system: MOONBIT_LODY_SYSTEM_PROMPT,
      phases: [MOONBIT_LODY_PHASE1_PROMPT, MOONBIT_LODY_PHASE2_PROMPT, MOONBIT_LODY_PHASE3_PROMPT],
    },
    linear: {
      system: MOONBIT_LINEAR_SYSTEM_PROMPT,
      phases: [MOONBIT_LINEAR_PHASE1_PROMPT, MOONBIT_LINEAR_PHASE2_PROMPT, MOONBIT_LINEAR_PHASE3_PROMPT],
    },
    affine: {
      system: MOONBIT_AFFINE_SYSTEM_PROMPT,
      phases: [MOONBIT_AFFINE_PHASE1_PROMPT, MOONBIT_AFFINE_PHASE2_PROMPT, MOONBIT_AFFINE_PHASE3_PROMPT],
    },
  };
  // The QML (Qt Quick 6) track gets the QML-mapped prompts.
  const QML_PROMPTS: Record<TaskId, { system: string; phases: string[] }> = {
    clear: { system: QML_SYSTEM_PROMPT, phases: [QML_PHASE1_PROMPT, QML_PHASE2_PROMPT, QML_PHASE3_PROMPT] },
    lody: {
      system: QML_LODY_SYSTEM_PROMPT,
      phases: [QML_LODY_PHASE1_PROMPT, QML_LODY_PHASE2_PROMPT, QML_LODY_PHASE3_PROMPT],
    },
    linear: {
      system: QML_LINEAR_SYSTEM_PROMPT,
      phases: [QML_LINEAR_PHASE1_PROMPT, QML_LINEAR_PHASE2_PROMPT, QML_LINEAR_PHASE3_PROMPT],
    },
    affine: {
      system: QML_AFFINE_SYSTEM_PROMPT,
      phases: [QML_AFFINE_PHASE1_PROMPT, QML_AFFINE_PHASE2_PROMPT, QML_AFFINE_PHASE3_PROMPT],
    },
  };
  const nativePrompts =
    fw === "qml"
      ? QML_PROMPTS[taskSpec.id]
      : fw === "lvgl"
      ? LVGL_PROMPTS[taskSpec.id]
      : fw === "hd"
        ? HD_PROMPTS[taskSpec.id]
        : fw === "moonbit"
          ? MOONBIT_PROMPTS[taskSpec.id]
          : undefined;
  const systemPrompt = nativePrompts ? nativePrompts.system : taskSpec.systemPrompt;
  const phasePrompts = nativePrompts ? nativePrompts.phases : taskSpec.phasePrompts;

  console.log(`[${taskSpec.id}/${fw}] scaffolding hermetic workspace...`);
  taskSpec.scaffold(fw, workspaceDir, difficulty);
  await verifyStarterWorkspace(taskSpec.id, fw, workspaceDir);

  const totalPhases = Math.min(difficulty.phases, phasePrompts.length) as 1 | 2 | 3;
  const phases: PhaseRecord[] = [];
  let prevSnap: Record<string, string> | null = null;

  for (let idx = 0; idx < totalPhases; idx++) {
    const phaseNum = (idx + 1) as 1 | 2 | 3;
    const isFinalPhase = phaseNum === totalPhases;
    console.log(
      `[${taskSpec.id}/${fw}] Phase ${phaseNum}/${totalPhases} starting (${model}, maxTurns=${difficulty.maxTurnsPerPhase || "inf"})...`,
    );
    const agent = await runPiPhase({
      workspaceDir,
      agentDir,
      sessionDir,
      sessionId,
      continueSession: idx > 0,
      provider,
      model,
      thinking,
      systemPrompt,
      prompt: phasePrompts[idx]!,
      transcriptPath: join(fwRoot, `phase${phaseNum}-transcript.jsonl`),
      timeoutMs,
      maxTurns: difficulty.maxTurnsPerPhase,
      env,
    });

    const snap = snapshotAuthoredSources(workspaceDir);
    const code = countLoc(snap);
    const diffFromPrev = prevSnap ? diffSnapshots(prevSnap, snap) : undefined;
    prevSnap = snap;

    // Only run the expensive PSP gate on the final phase (intermediate phases run fast WASM sim grading)
    const phaseDiff: DifficultyConfig = isFinalPhase ? difficulty : { ...difficulty, pspGate: "off" };
    const grade = await gradeWorkspaceIsolated(
      taskSpec.id,
      fw,
      workspaceDir,
      join(fwRoot, `grade-p${phaseNum}-dist`),
      phaseNum,
      phaseDiff,
    );

    phases.push({ phase: phaseNum, agent, grade, code, diffFromPrev });
    const passed = grade.checks.filter((c) => c.passed).length;
    console.log(
      `[${taskSpec.id}/${fw}] Phase ${phaseNum} done: checks=${passed}/${grade.checks.length} turns=${agent.turns}${agent.turnLimitExceeded ? "(CAP)" : ""} tokens=${agent.totalTokens} time=${Math.round(agent.durationMs / 1000)}s`,
    );
  }

  const firstGrade = phases[0]!.grade;
  const finalGrade = phases[phases.length - 1]!.grade;
  const p1PassedIds = new Set(firstGrade.checks.filter((c) => c.passed).map((c) => c.id));
  const finalPassedP1Ids = new Set(
    finalGrade.checks.filter((c) => c.phase === 1 && c.passed).map((c) => c.id),
  );
  const regressions = [...p1PassedIds].filter((id) => !finalPassedP1Ids.has(id));
  const recoveries = [...finalPassedP1Ids].filter((id) => !p1PassedIds.has(id));

  let totalAttempts = 0;
  let totalFails = 0;
  for (const p of phases) {
    totalAttempts += p.agent.checkAttempts + p.agent.buildAttempts + p.agent.simAttempts;
    totalFails += p.agent.checkFailures + p.agent.buildFailures + p.agent.simFailures;
  }
  const verificationFrictionRate = totalAttempts > 0 ? totalFails / totalAttempts : 0;

  const partial = {
    task: taskSpec.id,
    framework: fw,
    label: ADAPTERS[fw].label,
    model,
    difficulty,
    phases,
    finalGrade,
    regressions,
    recoveries,
    verificationFrictionRate,
  };
  const { compositeScore, strictPassed } = computeCompositeScore(partial);
  const fullReport: FrameworkTrialReport = { ...partial, compositeScore, strictPassed };

  writeFileSync(join(fwRoot, "report.json"), JSON.stringify(fullReport, null, 2) + "\n", "utf8");
  console.log(
    `[${taskSpec.id}/${fw}] FINAL: composite=${compositeScore.toFixed(1)} strictPass=${strictPassed} perf=${finalGrade.perfGatePassed} psp=${finalGrade.pspGate ? finalGrade.pspGate.passed : "off"}`,
  );
  return fullReport;
}

async function runPool<T, R>(items: T[], limit: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) return;
      results[idx] = await worker(items[idx]!);
    }
  });
  await Promise.all(runners);
  return results;
}

async function main() {
  const args = parseArgs();
  const runRoot = resolve(RUNS_DIR, args.runId);
  mkdirSync(runRoot, { recursive: true });

  if (args.scaffoldOnly) {
    for (const taskId of args.tasks) {
      const spec = TASKS[taskId];
      for (const fw of args.frameworks) {
        const ws = join(runRoot, taskId, fw, "workspace");
        spec.scaffold(fw, ws, args.difficulty);
        await verifyStarterWorkspace(taskId, fw, ws);
        console.log(`STARTER OK [${taskId}/${fw}] -> ${ws}`);
      }
    }
    return;
  }

  const env = loadApiEnv(args.provider);
  const agentDir = join(runRoot, "pi-agent-dir");
  preparePiAgentDir(agentDir, args.model, args.provider);
  const timeoutMs = args.timeoutMin * 60 * 1000;

  console.log(
    `Starting AX333 Benchmark (${args.runId})\n` +
      `  Tasks: ${args.tasks.join(", ")}\n` +
      `  Provider: ${args.provider}\n` +
      `  Model: ${args.model}${args.thinking ? ` (thinking=${args.thinking})` : ""}\n` +
      `  Frameworks: ${args.frameworks.join(", ")}\n` +
      `  Difficulty: ${formatDifficultySummary(args.difficulty)}\n` +
      `  Concurrency: ${args.concurrency}\n` +
      `  Artifacts: ${runRoot}\n`,
  );

  // 2D task × framework concurrent worker pool: runs independent (task, framework)
  // trials simultaneously up to `--concurrency`, while serializing the fast PSP gate
  // via `withPspLock` and writing each task's report as soon as all its frameworks finish.
  const allByTask: Record<string, FrameworkTrialReport[]> = {};
  const perTaskPending = new Map<TaskId, number>();
  const taskDirs = new Map<TaskId, string>();
  const jobs: Array<{ taskId: TaskId; fw: FrameworkId; fwIdx: number }> = [];

  for (const taskId of args.tasks) {
    const taskRoot = join(runRoot, taskId);
    mkdirSync(taskRoot, { recursive: true });
    taskDirs.set(taskId, taskRoot);
    allByTask[taskId] = new Array<FrameworkTrialReport>(args.frameworks.length);
    perTaskPending.set(taskId, args.frameworks.length);
    args.frameworks.forEach((fw, fwIdx) => {
      jobs.push({ taskId, fw, fwIdx });
    });
  }

  console.log(`Dispatching ${jobs.length} (task × framework) trials with 2D pool concurrency=${args.concurrency}...`);

  await runPool(jobs, args.concurrency, async ({ taskId, fw, fwIdx }) => {
    const spec = TASKS[taskId];
    const taskRoot = taskDirs.get(taskId)!;
    const report = await runFrameworkTrial(
      spec,
      fw,
      taskRoot,
      agentDir,
      args.provider,
      args.model,
      args.thinking,
      timeoutMs,
      args.difficulty,
      env,
      args.resume,
    );
    allByTask[taskId]![fwIdx] = report;

    const rem = (perTaskPending.get(taskId) ?? 1) - 1;
    perTaskPending.set(taskId, rem);
    if (rem === 0) {
      const reports = allByTask[taskId]!;
      const md = renderMarkdownReport(args.runId, taskId, args.model, args.difficulty, reports);
      const jsonPath = join(taskRoot, "summary.json");
      const mdPath = join(taskRoot, "report.md");
      writeFileSync(
        jsonPath,
        JSON.stringify(
          { runId: args.runId, task: taskId, model: args.model, difficulty: args.difficulty, reports },
          null,
          2,
        ) + "\n",
        "utf8",
      );
      writeFileSync(mdPath, md + "\n", "utf8");
      console.log("\n" + md);
      console.log(`\nSaved ${taskId} report:\n  ${mdPath}\n  ${jsonPath}`);
    }
    return report;
  });

  if (args.tasks.length > 1) {
    const masterMd = renderAggregateReport(args.runId, args.model, args.difficulty, allByTask);
    const masterMdPath = join(runRoot, "AX333-report.md");
    const masterJsonPath = join(runRoot, "AX333-summary.json");
    writeFileSync(masterMdPath, masterMd + "\n", "utf8");
    writeFileSync(
      masterJsonPath,
      JSON.stringify({ runId: args.runId, model: args.model, difficulty: args.difficulty, byTask: allByTask }, null, 2) + "\n",
      "utf8",
    );
    console.log("\n" + masterMd);
    console.log(`\nSaved AX333 master report:\n  ${masterMdPath}\n  ${masterJsonPath}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
