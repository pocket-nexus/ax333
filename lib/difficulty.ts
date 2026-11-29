// Continuous Difficulty Knob System for PocketJS Framework Eval.
//
// Lets benchmark operators dial difficulty smoothly via presets
// (`standard` | `hard` | `extreme`) or individual orthogonal knobs so the
// benchmark stays discriminative across model tiers (e.g., <50% single-shot
// pass rate on frontier models while remaining non-zero for DeepSeek-V4.1-Flash).

import type { PspGateLevel } from "./psp-gate.ts";

export type DifficultyPreset = "standard" | "hard" | "extreme";
export type PerfGateLevel = "off" | "soft" | "strict";
export type ScaffoldingLevel = "full" | "minimal";

export interface PerfBudgets {
  /** Max HostOps/frame allowed during idle frames (no input, no active animation). */
  maxIdleOpsPerFrame: number;
  /** Max HostOps/frame allowed during active gesture/scroll/stream updates. */
  maxActiveOpsPerFrame: number;
  /** Max live native tree nodes allowed (enforces virtualization/windowing). */
  maxLiveNodes: number;
}

export interface DifficultyConfig {
  preset: DifficultyPreset;
  /** Max agent turns per phase (0 = unlimited). Enforced live by pi-runner. */
  maxTurnsPerPhase: number;
  /** Number of phases to run (Clear: 1..3; Linear/Lody: 1..2). */
  phases: 1 | 2 | 3;
  /** HostOps & node-pool gate strictness. */
  perfGate: PerfGateLevel;
  perfBudgets: PerfBudgets;
  /** Real Sony PSP 333MHz (PPSSPPHeadless + 8MB arena) gate level. */
  pspGate: PspGateLevel;
  /** Amount of framework hint scaffolding in FRAMEWORK_GUIDE.md. */
  scaffolding: ScaffoldingLevel;
  /** Require hardware button dual-modality (BTN.UP/DOWN/CIRCLE) alongside touch. */
  dualModality: boolean;
}

export const DIFFICULTY_PRESETS: Record<DifficultyPreset, DifficultyConfig> = {
  standard: {
    preset: "standard",
    maxTurnsPerPhase: 60,
    phases: 2,
    perfGate: "soft",
    perfBudgets: {
      maxIdleOpsPerFrame: 12,
      maxActiveOpsPerFrame: 220,
      maxLiveNodes: 400,
    },
    pspGate: "boot",
    scaffolding: "full",
    dualModality: false,
  },
  hard: {
    preset: "hard",
    maxTurnsPerPhase: 32,
    phases: 3,
    perfGate: "strict",
    perfBudgets: {
      maxIdleOpsPerFrame: 1,
      maxActiveOpsPerFrame: 45,
      maxLiveNodes: 145,
    },
    pspGate: "60fps",
    scaffolding: "minimal",
    dualModality: true,
  },
  extreme: {
    preset: "extreme",
    maxTurnsPerPhase: 22,
    phases: 3,
    perfGate: "strict",
    perfBudgets: {
      maxIdleOpsPerFrame: 0,
      maxActiveOpsPerFrame: 25,
      maxLiveNodes: 115,
    },
    pspGate: "60fps",
    scaffolding: "minimal",
    dualModality: true,
  },
};

export interface DifficultyOverrides {
  preset?: DifficultyPreset;
  maxTurnsPerPhase?: number;
  phases?: 1 | 2 | 3;
  perfGate?: PerfGateLevel;
  pspGate?: PspGateLevel;
  scaffolding?: ScaffoldingLevel;
  dualModality?: boolean;
}

export function resolveDifficulty(overrides: DifficultyOverrides = {}): DifficultyConfig {
  const preset: DifficultyPreset = overrides.preset ?? "hard";
  const base = DIFFICULTY_PRESETS[preset];
  return {
    ...base,
    perfBudgets: { ...base.perfBudgets },
    ...(overrides.maxTurnsPerPhase !== undefined ? { maxTurnsPerPhase: overrides.maxTurnsPerPhase } : {}),
    ...(overrides.phases !== undefined ? { phases: overrides.phases } : {}),
    ...(overrides.perfGate !== undefined ? { perfGate: overrides.perfGate } : {}),
    ...(overrides.pspGate !== undefined ? { pspGate: overrides.pspGate } : {}),
    ...(overrides.scaffolding !== undefined ? { scaffolding: overrides.scaffolding } : {}),
    ...(overrides.dualModality !== undefined ? { dualModality: overrides.dualModality } : {}),
  };
}

export function formatDifficultySummary(cfg: DifficultyConfig): string {
  return (
    `preset=${cfg.preset} phases=${cfg.phases} maxTurns=${cfg.maxTurnsPerPhase || "inf"} ` +
    `perf=${cfg.perfGate}(idle<=${cfg.perfBudgets.maxIdleOpsPerFrame},active<=${cfg.perfBudgets.maxActiveOpsPerFrame},nodes<=${cfg.perfBudgets.maxLiveNodes}) ` +
    `psp=${cfg.pspGate} scaffold=${cfg.scaffolding} dualModality=${cfg.dualModality}`
  );
}
