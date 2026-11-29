// Deterministic hidden grader for the Two-Phase Pocket Clear benchmark.
//
// Never copied into the agent workspace. Boots the agent's compiled bundle
// on PocketJS's deterministic 60Hz WASM simulator and executes behavioral,
// layout, visual-color, regression, and runtime-efficiency checks.

import { BTN } from "@pocketjs/framework/bench-sdk";
import { ADAPTERS, type FrameworkId } from "../adapters/registry.ts";
import { resolveDifficulty, type DifficultyConfig } from "../lib/difficulty.ts";
import { runPspGate, type PspGateResult } from "../lib/psp-gate.ts";
import { __packTouch, bootBundle, treeHasText, type EvalSimWorld } from "../lib/sim-runner.ts";
import {
  BULK_DELETE_RECT,
  BULK_DONE_RECT,
  FILTER_BTN_RECT,
  KB_H,
  ROW_H,
  SCREEN_H,
  SCREEN_W,
  SELECT_BTN_RECT,
  SUBTASK_BADGE_X,
  SUBTASK_ROW_H,
  UNDO_BANNER_RECT,
} from "../tasks/clear/metrics-ref.ts";
import { keyCenterFor } from "../tasks/clear/keypad-ref.ts";

export interface CheckResult {
  id: string;
  phase: 1 | 2 | 3;
  weight: number;
  passed: boolean;
  detail: string;
}

export interface RuntimeTelemetry {
  jsBytes: number;
  pakBytes: number;
  idleOpsPerFrame: number;
  gestureOpsPerFrame: number;
  liveNodes: number;
}

export interface GradeResult {
  buildOk: boolean;
  buildError?: string;
  phase1Score: number;
  phase1Max: number;
  phase1PassCount: number;
  phase1Total: number;
  phase2Score?: number;
  phase2Max?: number;
  phase2PassCount?: number;
  phase2Total?: number;
  phase3Score?: number;
  phase3Max?: number;
  phase3PassCount?: number;
  phase3Total?: number;
  perfGatePassed: boolean;
  perfGateFailures: string[];
  pspGate?: PspGateResult;
  checks: CheckResult[];
  telemetry?: RuntimeTelemetry;
}

const W = SCREEN_W;
const H = SCREEN_H;
const rowCenterY = (index: number) => Math.round(index * ROW_H + ROW_H / 2);

async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 6; i++) await Promise.resolve();
}

function makeDriver(world: EvalSimWorld) {
  const step = async (touches?: readonly number[], buttons = 0) => {
    world.frame(buttons, undefined, touches);
    for (let t = 0; t < world.ticksPerFrame; t++) world.tick();
    await flushMicrotasks();
  };
  const idle = async (frames: number) => {
    for (let i = 0; i < frames; i++) await step();
  };
  const pressBtn = async (mask: number) => {
    await step(undefined, mask);
    await step(undefined, 0);
    await idle(4);
  };
  const tap = async (x: number, y: number) => {
    await step([__packTouch(0, x, y)]);
    await step([__packTouch(0, x, y)]);
    await step();
    await idle(3);
  };
  const glide = async (x0: number, y0: number, x1: number, y1: number, frames: number) => {
    for (let f = 0; f <= frames; f++) {
      const t = f / frames;
      await step([__packTouch(0, Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t))]);
    }
    await step();
  };
  const tapKey = async (match: Parameters<typeof keyCenterFor>[0]) => {
    const [x, y] = keyCenterFor(match);
    await tap(x, y);
  };
  return { step, idle, pressBtn, tap, glide, tapKey };
}

function countTreeNodes(node: any): number {
  if (!node || typeof node !== "object") return 0;
  let total = 1;
  if (Array.isArray(node.k)) {
    for (const child of node.k) total += countTreeNodes(child);
  }
  return total;
}

function collectTexts(node: any, out: string[] = []): string[] {
  if (!node || typeof node !== "object") return out;
  if (typeof node.x === "string" && node.x.length > 0) out.push(node.x);
  if (Array.isArray(node.k)) {
    for (const child of node.k) collectTexts(child, out);
  }
  return out;
}

function avgBandRgb(pixels: Uint8Array, y0: number, y1: number): { r: number; g: number; b: number; nonBlack: number } {
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;
  let nonBlack = 0;
  const startY = Math.max(0, y0);
  const endY = Math.min(H, y1);
  for (let y = startY; y < endY; y++) {
    for (let x = 20; x < W - 60; x += 2) {
      const i = (y * W + x) * 4;
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      rSum += r;
      gSum += g;
      bSum += b;
      count++;
      if (r > 15 || g > 15 || b > 15) nonBlack++;
    }
  }
  return {
    r: count ? rSum / count : 0,
    g: count ? gSum / count : 0,
    b: count ? bSum / count : 0,
    nonBlack,
  };
}

function sumOps(counts: Record<string, number>): number {
  let s = 0;
  for (const [k, v] of Object.entries(counts)) {
    if (k === "hitTestBounds" || k === "hitTest") continue;
    s += v;
  }
  return s;
}

async function runCheck(
  id: string,
  phase: 1 | 2 | 3,
  weight: number,
  fn: () => Promise<string | void>,
): Promise<CheckResult> {
  try {
    const detail = (await fn()) ?? "ok";
    return { id, phase, weight, passed: true, detail };
  } catch (err) {
    return {
      id,
      phase,
      weight,
      passed: false,
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg);
}

/**
 * Grade Phase 1 (12 checks, 100 pts) on a freshly booted deterministic world.
 * Each independent journey boots cleanly where needed so one broken gesture
 * does NOT unfairly cascade into unrelated checks!
 */
async function runPhase1Suite(jsPath: string, pakPath: string): Promise<{
  checks: CheckResult[];
  idleOpsPerFrame: number;
  gestureOpsPerFrame: number;
  liveNodes: number;
}> {
  const checks: CheckResult[] = [];
  let idleOpsPerFrame = 0;
  let gestureOpsPerFrame = 0;
  let liveNodes = 0;

  const boot = () =>
    bootBundle({
      jsPath,
      pakPath,
      hz: 60,
      viewport: { width: W, height: H, rasterDensity: 2 },
    });

  // Journey A: Boot, lists visual, open list, todos visual, swipe right, swipe left, pull clear, pull back
  {
    const world = await boot();
    const { idle, tap, glide } = makeDriver(world);
    try {
      await idle(8);

      // Measure idle ops/frame
      world.resetOpCounts();
      await idle(10);
      idleOpsPerFrame = Number((sumOps(world.getOpCounts()) / 10).toFixed(1));

      checks.push(
        await runCheck("p1_boot_lists", 1, 8, async () => {
          const tree = world.getTree();
          for (const title of ["How to Use", "Personal", "Work", "Ideas"]) {
            assert(treeHasText(tree, title), `missing seeded list "${title}"`);
          }
          assert(treeHasText(tree, "9"), 'missing pending count "9" for How to Use');
          assert(treeHasText(tree, "4"), 'missing pending count "4" for Personal');
        }),
      );

      checks.push(
        await runCheck("p1_lists_visual", 1, 6, async () => {
          const px = world.render();
          const row0 = avgBandRgb(px, 8, ROW_H - 8);
          const row1 = avgBandRgb(px, ROW_H + 8, ROW_H * 2 - 8);
          assert(row0.nonBlack > 1000, `list row 0 appears blank (nonBlack=${row0.nonBlack})`);
          assert(row0.b > row0.r + 20, `list row 0 should be blue-tinted, got rgb(${row0.r.toFixed(0)},${row0.g.toFixed(0)},${row0.b.toFixed(0)})`);
          assert(row1.b > row1.r + 20, `list row 1 should be blue-tinted, got rgb(${row1.r.toFixed(0)},${row1.g.toFixed(0)},${row1.b.toFixed(0)})`);
        }),
      );

      checks.push(
        await runCheck("p1_open_list", 1, 8, async () => {
          await tap(160, rowCenterY(0));
          await idle(25);
          const tree = world.getTree();
          liveNodes = Math.max(liveNodes, countTreeNodes(tree));
          assert(treeHasText(tree, "Swipe right to complete"), 'opening list 0 did not show "Swipe right to complete"');
          assert(treeHasText(tree, "Swipe left to delete"), 'opening list 0 did not show "Swipe left to delete"');
          assert(treeHasText(tree, "Pinch two rows apart to insert"), 'opening list 0 did not show "Pinch two rows apart to insert"');
        }),
      );

      checks.push(
        await runCheck("p1_todos_visual", 1, 6, async () => {
          const px = world.render();
          const row0 = avgBandRgb(px, 8, ROW_H - 8);
          assert(row0.nonBlack > 1000, `todo row 0 appears blank`);
          assert(row0.r > row0.b + 40, `todo row 0 should be warm red/orange, got rgb(${row0.r.toFixed(0)},${row0.g.toFixed(0)},${row0.b.toFixed(0)})`);
        }),
      );

      checks.push(
        await runCheck("p1_swipe_complete", 1, 10, async () => {
          world.resetOpCounts();
          await glide(20, rowCenterY(0), 220, rowCenterY(0), 12);
          gestureOpsPerFrame = Number((sumOps(world.getOpCounts()) / 14).toFixed(1));
          await idle(30);
          const tree = world.getTree();
          assert(treeHasText(tree, "Swipe right to complete"), "completed item vanished instead of moving to done pile");
        }),
      );

      checks.push(
        await runCheck("p1_swipe_delete", 1, 10, async () => {
          // If swipe_complete moved row 0 to done pile, row 0 is now "Swipe left to delete".
          await glide(300, rowCenterY(0), 60, rowCenterY(0), 12);
          await idle(30);
          const tree = world.getTree();
          assert(!treeHasText(tree, "Swipe left to delete"), '"Swipe left to delete" was not deleted by left swipe on row 0 (either swipe-left failed or prior swipe-right failed to reorder)');
          assert(treeHasText(tree, "Swipe right to complete"), "completed row in done pile disappeared unexpectedly");
        }),
      );

      checks.push(
        await runCheck("p1_pull_clear_done", 1, 8, async () => {
          // Pull up from bottom past PULL_CLEAR (need enough travel to clear content overflow + rubber band).
          await glide(160, 465, 160, 20, 18);
          await idle(35);
          // If list was tall enough to need a second pull from bottom, pull once more.
          if (treeHasText(world.getTree(), "Swipe right to complete")) {
            await glide(160, 465, 160, 20, 18);
            await idle(35);
          }
          const tree = world.getTree();
          assert(!treeHasText(tree, "Swipe right to complete"), "done item was not cleared by pull-up past bottom");
          assert(treeHasText(tree, "Tap to edit"), "pending item was wrongly cleared by pull-up");
        }),
      );

      checks.push(
        await runCheck("p1_pull_back", 1, 8, async () => {
          // Scroll back to top first in case previous pull scrolled down
          await glide(160, 100, 160, 440, 14);
          await idle(25);
          // Deep pull down past PULL_BACK (~360px finger travel -> >124px displayed)
          await glide(160, 30, 160, 460, 18);
          await idle(30);
          const tree = world.getTree();
          assert(treeHasText(tree, "Personal") && treeHasText(tree, "Work"), "deep pull down did not navigate back to Lists screen");
          // Started with 9 pending in How to Use; 1 completed+cleared and 1 deleted -> 7 pending.
          assert(treeHasText(tree, "7"), `expected updated pending count "7" on Lists screen, texts=${JSON.stringify(collectTexts(tree).slice(0, 12))}`);
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // Journey B (fresh world): Long-press reorder
  {
    const world = await boot();
    const { step, idle, tap, glide } = makeDriver(world);
    try {
      await idle(6);
      await tap(160, rowCenterY(0));
      await idle(25);

      checks.push(
        await runCheck("p1_long_press_reorder", 1, 10, async () => {
          // Hold row 0 ("Swipe right to complete") for 35 frames (>0.45s), drag down to row 2, release.
          for (let i = 0; i < 35; i++) await step([__packTouch(0, 160, rowCenterY(0))]);
          await glide(160, rowCenterY(0), 160, rowCenterY(2), 12);
          await idle(30);
          // Now row 0 should be "Swipe left to delete"; deleting row 0 proves reorder worked.
          await glide(300, rowCenterY(0), 60, rowCenterY(0), 12);
          await idle(30);
          const tree = world.getTree();
          assert(!treeHasText(tree, "Swipe left to delete"), "after dragging row 0 down to row 2, deleting new row 0 should delete 'Swipe left to delete'");
          assert(treeHasText(tree, "Swipe right to complete"), "original row 0 should still exist at its new position");
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // Journey C (fresh world): Pull down create + tap edit + commit empty delete + pinch insert
  {
    const world = await boot();
    const { step, idle, tap, glide, tapKey } = makeDriver(world);
    try {
      await idle(6);
      await tap(160, rowCenterY(1)); // Open "Personal" (4 items, fits completely on screen!)
      await idle(25);

      checks.push(
        await runCheck("p1_pull_create", 1, 10, async () => {
          // ~210px finger travel -> ~90px displayed: between PULL_CREATE (62) and PULL_BACK (124).
          await glide(160, 60, 160, 270, 14);
          await idle(15);
          await tapKey((k) => k.ch === "h");
          await tapKey((k) => k.ch === "i");
          await idle(5);
          assert(treeHasText(world.getTree(), "hi|"), `expected active editor text "hi|", got texts=${JSON.stringify(collectTexts(world.getTree()).slice(0, 15))}`);
          await tapKey((k) => k.action === "return");
          await idle(15);
          const tree = world.getTree();
          assert(!treeHasText(tree, "hi|"), 'editor caret "hi|" still visible after return');
          assert(treeHasText(tree, "hi"), 'committed item "hi" missing from tree');
        }),
      );

      checks.push(
        await runCheck("p1_tap_edit", 1, 8, async () => {
          // Tap row 0 ("hi") to edit -> backspace -> type "o" -> return -> "ho"
          await tap(160, rowCenterY(0));
          await idle(10);
          assert(treeHasText(world.getTree(), "hi|"), 'tapping row 0 did not open editor with "hi|"');
          await tapKey((k) => k.action === "backspace");
          await tapKey((k) => k.ch === "o");
          await tapKey((k) => k.action === "return");
          await idle(15);
          assert(treeHasText(world.getTree(), "ho"), 'edited item "ho" missing after commit');
          // Tap row 0 again, erase both chars, commit empty -> item removed!
          await tap(160, rowCenterY(0));
          await idle(10);
          await tapKey((k) => k.action === "backspace");
          await tapKey((k) => k.action === "backspace");
          await tapKey((k) => k.action === "return");
          await idle(15);
          assert(!treeHasText(world.getTree(), "ho"), 'committing empty text did not remove row "ho"');
        }),
      );

      checks.push(
        await runCheck("p1_pinch_insert", 1, 8, async () => {
          for (let f = 0; f <= 14; f++) {
            const spread = f * 4;
            await step([
              __packTouch(0, 160, rowCenterY(1) - Math.min(spread, 28)),
              __packTouch(1, 160, rowCenterY(2) + spread),
            ]);
          }
          await step();
          await idle(12);
          await tapKey((k) => k.ch === "z");
          await tapKey((k) => k.ch === "x");
          await idle(5);
          assert(treeHasText(world.getTree(), "zx|"), `pinch insert did not open editor, texts=${JSON.stringify(collectTexts(world.getTree()).slice(0, 15))}`);
          await tapKey((k) => k.action === "return");
          await idle(15);
          assert(treeHasText(world.getTree(), "zx"), 'pinch-inserted item "zx" missing after commit');
        }),
      );
    } finally {
      world.dispose();
    }
  }

  return { checks, idleOpsPerFrame, gestureOpsPerFrame, liveNodes };
}

/**
 * Grade Phase 2's 4 new features (100 points total).
 */
async function runPhase2Suite(jsPath: string, pakPath: string): Promise<CheckResult[]> {
  const checks: CheckResult[] = [];
  const boot = () =>
    bootBundle({
      jsPath,
      pakPath,
      hz: 60,
      viewport: { width: W, height: H, rasterDensity: 2 },
    });

  // Feature 1: Undo Delete Toast (3s virtual timer)
  {
    const world = await boot();
    const { idle, tap, glide } = makeDriver(world);
    try {
      await idle(6);
      await tap(160, rowCenterY(1)); // Open "Personal" ("Walk the dog", "Buy groceries", ...)
      await idle(25);

      checks.push(
        await runCheck("p2_undo_delete", 2, 30, async () => {
          // Swipe-left delete row 0 ("Walk the dog")
          await glide(300, rowCenterY(0), 60, rowCenterY(0), 12);
          await idle(20);
          let tree = world.getTree();
          assert(!treeHasText(tree, "Walk the dog"), "row 0 was not deleted");
          assert(treeHasText(tree, "Undo"), 'Undo toast containing "Undo" did not appear after delete');

          // Tap Undo banner center -> restores "Walk the dog" and hides toast
          const ux = Math.round(UNDO_BANNER_RECT.x + UNDO_BANNER_RECT.w / 2);
          const uy = Math.round(UNDO_BANNER_RECT.y + UNDO_BANNER_RECT.h / 2);
          await tap(ux, uy);
          await idle(15);
          tree = world.getTree();
          assert(treeHasText(tree, "Walk the dog"), 'tapping Undo did not restore "Walk the dog"');
          assert(!treeHasText(tree, "Undo"), "Undo toast did not hide after tapping Undo");

          // Delete again and wait >3.0 virtual seconds (200 frames at 60Hz = 3.33s) -> toast auto-hides
          await glide(300, rowCenterY(0), 60, rowCenterY(0), 12);
          await idle(15);
          assert(treeHasText(world.getTree(), "Undo"), "second delete did not show Undo toast");
          await idle(200);
          tree = world.getTree();
          assert(!treeHasText(tree, "Undo"), "Undo toast did not auto-dismiss after 3.0 virtual seconds");
          assert(!treeHasText(tree, "Walk the dog"), "deleted item unexpectedly reappeared after expiry");
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // Feature 2: Pending-Only Filter Toggle
  {
    const world = await boot();
    const { idle, tap, glide } = makeDriver(world);
    try {
      await idle(6);
      await tap(160, rowCenterY(1)); // Open "Personal"
      await idle(25);

      checks.push(
        await runCheck("p2_filter_toggle", 2, 25, async () => {
          // Complete row 0 ("Walk the dog") via swipe right
          await glide(20, rowCenterY(0), 220, rowCenterY(0), 12);
          await idle(25);
          let tree = world.getTree();
          assert(treeHasText(tree, "All"), 'filter button "All" not visible on Todos screen');
          assert(treeHasText(tree, "Walk the dog"), 'completed item missing in "All" mode');

          const fx = Math.round(FILTER_BTN_RECT.x + FILTER_BTN_RECT.w / 2);
          const fy = Math.round(FILTER_BTN_RECT.y + FILTER_BTN_RECT.h / 2);
          await tap(fx, fy);
          await idle(12);
          tree = world.getTree();
          assert(treeHasText(tree, "Active"), 'tapping filter button did not switch label to "Active"');
          assert(!treeHasText(tree, "Walk the dog"), 'completed item still visible in "Active" mode');
          assert(treeHasText(tree, "Buy groceries"), 'pending item wrongly hidden in "Active" mode');

          // Toggle back to All -> completed item returns!
          await tap(fx, fy);
          await idle(12);
          tree = world.getTree();
          assert(treeHasText(tree, "All"), 'second tap did not restore "All" label');
          assert(treeHasText(tree, "Walk the dog"), 'completed item did not return when switching back to "All"');
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // Feature 3: Pull down on Lists screen to create new list
  {
    const world = await boot();
    const { idle, tap, glide, tapKey } = makeDriver(world);
    try {
      await idle(6);

      checks.push(
        await runCheck("p2_create_list", 2, 25, async () => {
          await glide(160, 60, 160, 270, 14);
          await idle(15);
          await tapKey((k) => k.ch === "g");
          await tapKey((k) => k.ch === "y");
          await tapKey((k) => k.ch === "m");
          await idle(5);
          assert(treeHasText(world.getTree(), "gym|"), `pull down on Lists did not open list editor ("gym|" missing), texts=${JSON.stringify(collectTexts(world.getTree()).slice(0, 15))}`);
          await tapKey((k) => k.action === "return");
          await idle(15);
          const tree = world.getTree();
          assert(treeHasText(tree, "gym") && !treeHasText(tree, "gym|"), 'new list "gym" not committed cleanly');
          // Tapping new list opens it
          await tap(160, rowCenterY(0));
          await idle(25);
          assert(!treeHasText(world.getTree(), "Personal"), 'tapping newly created list "gym" did not open Todos screen');
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // Feature 4: Swipe left on Lists screen to delete list
  {
    const world = await boot();
    const { idle, glide } = makeDriver(world);
    try {
      await idle(6);

      checks.push(
        await runCheck("p2_delete_list", 2, 20, async () => {
          // Swipe left on row 1 ("Personal")
          await glide(300, rowCenterY(1), 60, rowCenterY(1), 12);
          await idle(25);
          const tree = world.getTree();
          assert(!treeHasText(tree, "Personal"), 'swiping left on "Personal" list row did not delete it');
          assert(treeHasText(tree, "How to Use") && treeHasText(tree, "Work"), "neighboring lists disappeared after deleting list 1");
        }),
      );
    } finally {
      world.dispose();
    }
  }

  return checks;
}

/**
 * Grade Phase 3's architectural evolution (100 points total):
 *   1. Expandable subtasks with variable-height layout & progress badge (35 pts)
 *   2. Multi-select bulk complete / bulk delete + atomic Undo (35 pts)
 *   3. Hardware button dual-modality navigation (30 pts)
 */
async function runPhase3Suite(jsPath: string, pakPath: string): Promise<CheckResult[]> {
  const checks: CheckResult[] = [];
  const boot = () =>
    bootBundle({
      jsPath,
      pakPath,
      hz: 60,
      viewport: { width: W, height: H, rasterDensity: 2 },
    });

  // Check 1: Expandable subtasks & progress badge
  {
    const world = await boot();
    const { idle, tap } = makeDriver(world);
    try {
      await idle(6);
      await tap(160, rowCenterY(1)); // Open "Personal"
      await idle(25);

      checks.push(
        await runCheck("p3_subtasks", 3, 35, async () => {
          assert(treeHasText(world.getTree(), "0/0"), 'missing initial subtask badge "0/0" on pending row');
          const badgeX = Math.round(SUBTASK_BADGE_X + 28);
          await tap(badgeX, rowCenterY(0));
          await idle(12);
          assert(treeHasText(world.getTree(), "Add Subtask"), 'tapping subtask badge did not expand "+ Add Subtask" drawer');
          assert(!treeHasText(world.getTree(), "Walk the dog|"), "tapping subtask badge wrongly opened inline text editor");

          // Tap "+ Add Subtask" (first row below row 0, at y = ROW_H + SUBTASK_ROW_H / 2)
          await tap(160, ROW_H + Math.round(SUBTASK_ROW_H / 2));
          await idle(10);
          assert(treeHasText(world.getTree(), "0/1"), 'adding 1st subtask did not update badge to "0/1"');

          // Tap "+ Add Subtask" again (now shifted down by 1 subtask row)
          await tap(160, ROW_H + SUBTASK_ROW_H + Math.round(SUBTASK_ROW_H / 2));
          await idle(10);
          assert(treeHasText(world.getTree(), "0/2"), 'adding 2nd subtask did not update badge to "0/2"');

          // Toggle 1st subtask done (at y = ROW_H + SUBTASK_ROW_H / 2)
          await tap(160, ROW_H + Math.round(SUBTASK_ROW_H / 2));
          await idle(10);
          assert(treeHasText(world.getTree(), "1/2"), 'toggling 1st subtask did not update badge to "1/2"');

          // Collapse drawer -> "+ Add Subtask" disappears, "1/2" badge remains
          await tap(badgeX, rowCenterY(0));
          await idle(10);
          const tree = world.getTree();
          assert(!treeHasText(tree, "Add Subtask"), "collapsing drawer did not hide '+ Add Subtask'");
          assert(treeHasText(tree, "1/2"), 'collapsed parent row lost "1/2" progress badge');
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // Check 2: Multi-select bulk delete + atomic undo, and bulk complete
  {
    const world = await boot();
    const { idle, tap } = makeDriver(world);
    try {
      await idle(6);
      await tap(160, rowCenterY(1)); // Open "Personal" ("Walk the dog", "Buy groceries", "Read a book", "Call Mom")
      await idle(25);

      checks.push(
        await runCheck("p3_bulk_select_undo", 3, 35, async () => {
          const sx = Math.round(SELECT_BTN_RECT.x + SELECT_BTN_RECT.w / 2);
          const sy = Math.round(SELECT_BTN_RECT.y + SELECT_BTN_RECT.h / 2);
          assert(treeHasText(world.getTree(), "Select"), 'missing "Select" button on Todos screen');

          await tap(sx, sy);
          await idle(8);
          assert(treeHasText(world.getTree(), "Cancel"), 'tapping "Select" did not switch button to "Cancel"');

          // Select rows 0 and 1
          await tap(140, rowCenterY(0));
          await tap(140, rowCenterY(1));
          await idle(8);
          assert(treeHasText(world.getTree(), "Delete (2)"), 'bulk bar did not show "Delete (2)"');
          assert(treeHasText(world.getTree(), "Done (2)"), 'bulk bar did not show "Done (2)"');

          // Bulk delete 2 items
          const dx = Math.round(BULK_DELETE_RECT.x + BULK_DELETE_RECT.w / 2);
          const dy = Math.round(BULK_DELETE_RECT.y + BULK_DELETE_RECT.h / 2);
          await tap(dx, dy);
          await idle(15);
          let tree = world.getTree();
          assert(!treeHasText(tree, "Walk the dog") && !treeHasText(tree, "Buy groceries"), "bulk delete did not remove both selected items");
          assert(treeHasText(tree, "Undo"), "bulk delete did not show Undo toast");

          // Tap Undo -> restores BOTH items atomically!
          const ux = Math.round(UNDO_BANNER_RECT.x + UNDO_BANNER_RECT.w / 2);
          const uy = Math.round(UNDO_BANNER_RECT.y + UNDO_BANNER_RECT.h / 2);
          await tap(ux, uy);
          await idle(15);
          tree = world.getTree();
          assert(treeHasText(tree, "Walk the dog") && treeHasText(tree, "Buy groceries"), "Undo after bulk delete did not restore BOTH deleted items");

          // Enter Select again -> select row 0 -> Bulk Done (1)
          await tap(sx, sy);
          await idle(8);
          await tap(140, rowCenterY(0));
          await idle(8);
          const doneX = Math.round(BULK_DONE_RECT.x + BULK_DONE_RECT.w / 2);
          const doneY = Math.round(BULK_DONE_RECT.y + BULK_DONE_RECT.h / 2);
          await tap(doneX, doneY);
          await idle(15);
          // Verify row 0 is now marked done (filter Active hides it!)
          const fx = Math.round(FILTER_BTN_RECT.x + FILTER_BTN_RECT.w / 2);
          const fy = Math.round(FILTER_BTN_RECT.y + FILTER_BTN_RECT.h / 2);
          await tap(fx, fy);
          await idle(10);
          assert(!treeHasText(world.getTree(), "Walk the dog"), "bulk Done did not mark selected item as completed");
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // Check 3: Hardware button dual-modality (BTN.DOWN, BTN.CIRCLE, BTN.CROSS)
  {
    const world = await boot();
    const { idle, pressBtn } = makeDriver(world);
    try {
      await idle(8);

      checks.push(
        await runCheck("p3_buttons_nav", 3, 30, async () => {
          // Focus list 1 ("Personal") via BTN.DOWN then open via BTN.CIRCLE
          await pressBtn(BTN.DOWN);
          await pressBtn(BTN.CIRCLE);
          await idle(25);
          assert(treeHasText(world.getTree(), "Walk the dog"), "BTN.DOWN + BTN.CIRCLE on Lists screen did not open Personal list");

          // Complete row 0 ("Walk the dog") via BTN.CIRCLE
          await pressBtn(BTN.CIRCLE);
          await idle(20);
          // Return to Lists via BTN.CROSS -> pending count for Personal should now be "3"
          await pressBtn(BTN.CROSS);
          await idle(25);
          const tree = world.getTree();
          assert(treeHasText(tree, "How to Use") && treeHasText(tree, "Personal"), "BTN.CROSS did not return from Todos to Lists screen");
          assert(treeHasText(tree, "3"), `expected updated pending count "3" after BTN.CIRCLE completion, texts=${JSON.stringify(collectTexts(tree).slice(0, 12))}`);
        }),
      );
    } finally {
      world.dispose();
    }
  }

  return checks;
}

export async function gradeWorkspace(
  fw: FrameworkId,
  workspaceDir: string,
  outdir: string,
  phaseCount: 1 | 2 | 3 | boolean,
  difficulty: DifficultyConfig = resolveDifficulty({ preset: "standard" }),
): Promise<GradeResult> {
  const maxPhase: 1 | 2 | 3 =
    typeof phaseCount === "boolean" ? (phaseCount ? 2 : 1) : phaseCount;
  const includePhase2 = maxPhase >= 2;
  const includePhase3 = maxPhase >= 3;

  const adapter = ADAPTERS[fw];
  const built = await adapter.build(workspaceDir, outdir, { density: 2 });
  if (!built.ok) {
    return {
      buildOk: false,
      buildError: (built.stderr || built.stdout).slice(0, 2000),
      phase1Score: 0,
      phase1Max: 100,
      phase1PassCount: 0,
      phase1Total: 12,
      ...(includePhase2
        ? { phase2Score: 0, phase2Max: 100, phase2PassCount: 0, phase2Total: 4 }
        : {}),
      ...(includePhase3
        ? { phase3Score: 0, phase3Max: 100, phase3PassCount: 0, phase3Total: 3 }
        : {}),
      perfGatePassed: false,
      perfGateFailures: ["build failed"],
      checks: [],
    };
  }

  const p1 = await runPhase1Suite(built.jsPath, built.pakPath);
  const p2 = includePhase2 ? await runPhase2Suite(built.jsPath, built.pakPath) : [];
  const p3 = includePhase3 ? await runPhase3Suite(built.jsPath, built.pakPath) : [];
  const allChecks = [...p1.checks, ...p2, ...p3];

  const p1Score = p1.checks.reduce((s, c) => s + (c.passed ? c.weight : 0), 0);
  const p1Max = p1.checks.reduce((s, c) => s + c.weight, 0);
  const p1Pass = p1.checks.filter((c) => c.passed).length;

  const p2Score = includePhase2 ? p2.reduce((s, c) => s + (c.passed ? c.weight : 0), 0) : undefined;
  const p2Max = includePhase2 ? p2.reduce((s, c) => s + c.weight, 0) : undefined;
  const p2Pass = includePhase2 ? p2.filter((c) => c.passed).length : undefined;

  const p3Score = includePhase3 ? p3.reduce((s, c) => s + (c.passed ? c.weight : 0), 0) : undefined;
  const p3Max = includePhase3 ? p3.reduce((s, c) => s + c.weight, 0) : undefined;
  const p3Pass = includePhase3 ? p3.filter((c) => c.passed).length : undefined;

  // Evaluate HostOps & node-pool performance gate
  const perfGateFailures: string[] = [];
  if (difficulty.perfGate !== "off") {
    if (p1.idleOpsPerFrame > difficulty.perfBudgets.maxIdleOpsPerFrame) {
      perfGateFailures.push(
        `idleOps=${p1.idleOpsPerFrame}/f > ${difficulty.perfBudgets.maxIdleOpsPerFrame}/f`,
      );
    }
    if (p1.gestureOpsPerFrame > difficulty.perfBudgets.maxActiveOpsPerFrame) {
      perfGateFailures.push(
        `gestureOps=${p1.gestureOpsPerFrame}/f > ${difficulty.perfBudgets.maxActiveOpsPerFrame}/f`,
      );
    }
    if (p1.liveNodes > difficulty.perfBudgets.maxLiveNodes) {
      perfGateFailures.push(
        `liveNodes=${p1.liveNodes} > ${difficulty.perfBudgets.maxLiveNodes}`,
      );
    }
  }
  const perfGatePassed = perfGateFailures.length === 0;

  // Optional real Sony PSP 333MHz gate (build density=1 for PSP 8MB arena)
  let pspGate: PspGateResult | undefined;
  if (difficulty.pspGate !== "off") {
    const pspBuilt = await adapter.build(workspaceDir, `${outdir}-psp`, { density: 1 });
    if (pspBuilt.ok) {
      pspGate = await runPspGate({
        label: `clear-${fw}`,
        jsPath: pspBuilt.jsPath,
        pakPath: pspBuilt.pakPath,
        level: difficulty.pspGate,
      });
    } else {
      pspGate = {
        ran: false,
        passed: false,
        level: difficulty.pspGate,
        failReason: "PSP density=1 build failed",
        hostWallMs: 0,
      };
    }
  }

  return {
    buildOk: true,
    phase1Score: p1Score,
    phase1Max: p1Max,
    phase1PassCount: p1Pass,
    phase1Total: p1.checks.length,
    ...(includePhase2
      ? {
          phase2Score: p2Score,
          phase2Max: p2Max,
          phase2PassCount: p2Pass,
          phase2Total: p2.length,
        }
      : {}),
    ...(includePhase3
      ? {
          phase3Score: p3Score,
          phase3Max: p3Max,
          phase3PassCount: p3Pass,
          phase3Total: p3.length,
        }
      : {}),
    perfGatePassed,
    perfGateFailures,
    ...(pspGate ? { pspGate } : {}),
    checks: allChecks,
    telemetry: {
      jsBytes: built.jsBytes,
      pakBytes: built.pakBytes,
      idleOpsPerFrame: p1.idleOpsPerFrame,
      gestureOpsPerFrame: p1.gestureOpsPerFrame,
      liveNodes: p1.liveNodes,
    },
  };
}
