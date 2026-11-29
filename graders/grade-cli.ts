// Subprocess CLI wrapper for isolated grading across all 4 benchmark tasks
// (`clear` | `linear` | `lody` | `affine`), giving every grading run a fresh JS process,
// globalThis, WASM core, and microtask queue.

import type { FrameworkId } from "../adapters/registry.ts";
import { resolveDifficulty, type DifficultyConfig } from "../lib/difficulty.ts";
import { gradeAffineWorkspace } from "./affine-grader.ts";
import { gradeWorkspace as gradeClear } from "./clear-grader.ts";
import { gradeLinearWorkspace } from "./linear-grader.ts";
import { gradeLodyWorkspace } from "./lody-grader.ts";

export type TaskId = "clear" | "linear" | "lody" | "affine";

const [taskArg, fwArg, workspaceDir, outdir, phaseArg, diffJson] = process.argv.slice(2);
if (!taskArg || !fwArg || !workspaceDir || !outdir) {
  console.error(
    "usage: bun graders/grade-cli.ts <clear|linear|lody|affine> <fw> <workspaceDir> <outdir> <phaseCount> [difficultyJson]",
  );
  process.exit(2);
}

const task = taskArg as TaskId;
const fw = fwArg as FrameworkId;
const phaseCount = (Number(phaseArg) || 1) as 1 | 2 | 3;
const difficulty: DifficultyConfig = diffJson
  ? (JSON.parse(diffJson) as DifficultyConfig)
  : resolveDifficulty({ preset: "standard" });

let result;
try {
  result =
    task === "clear"
      ? await gradeClear(fw, workspaceDir, outdir, phaseCount, difficulty)
      : task === "linear"
        ? await gradeLinearWorkspace(fw, workspaceDir, outdir, phaseCount, difficulty)
        : task === "lody"
          ? await gradeLodyWorkspace(fw, workspaceDir, outdir, phaseCount, difficulty)
          : await gradeAffineWorkspace(fw, workspaceDir, outdir, phaseCount, difficulty);
} catch (err: any) {
  const msg = err?.stack || err?.message || String(err);
  result = {
    buildOk: false,
    buildError: `Runtime boot/eval error: ${msg.slice(0, 1500)}`,
    phase1Score: 0,
    phase1Max: 100,
    phase1PassCount: 0,
    phase1Total: task === "clear" ? 12 : 6,
    ...(phaseCount >= 2 ? { phase2Score: 0, phase2Max: 100, phase2PassCount: 0, phase2Total: task === "clear" ? 4 : 3 } : {}),
    ...(phaseCount >= 3 ? { phase3Score: 0, phase3Max: 100, phase3PassCount: 0, phase3Total: 3 } : {}),
    perfGatePassed: false,
    perfGateFailures: ["runtime boot error"],
    checks: [],
  };
}

process.stdout.write(JSON.stringify(result) + "\n");
