// Deterministic hidden grader for Task 3: LodyAI/Lody Brownfield Frontend Migration.
//
// Tests:
//   Phase 1 (100 pts, 6 checks):
//     1. Boot, machine cards, sidebar sessions & active transcript (15 pts)
//     2. Organize mode switch ("By Space" <-> "By Status") & nested child tree collapse (18 pts)
//     3. Collapsible Tool Call card expand/collapse (15 pts)
//     4. Approval card Approve -> clears approval + updates sidebar badge & transcript (18 pts)
//     5. Live streaming turn (6 chunks) + queued send + Withdraw (18 pts)
//     6. Right Diff panel toggle + BTN.DOWN session switch (16 pts)
//   Phase 2 (100 pts, 3 checks):
//     1. Machine OS filter cycle ("All Hosts" -> "macOS" -> "Linux") (30 pts)
//     2. Session Archive + 3.0s virtual Undo Archive toast (35 pts)
//     3. Batch "Approve All (N)" across sessions (35 pts)
//   Plus strict HostOps/liveNodes perf gate & real Sony PSP 333MHz gate!

import { BTN } from "@pocketjs/framework/bench-sdk";
import { ADAPTERS, isNativeLvglFramework, type FrameworkId } from "../adapters/registry.ts";
import { resolveDifficulty, type DifficultyConfig } from "../lib/difficulty.ts";
import { runPspGate, type PspGateResult } from "../lib/psp-gate.ts";
import { __packTouch, bootBundle, treeHasText, type EvalSimWorld } from "../lib/sim-runner.ts";
import { bootLvglApp } from "../native/lvgl/sim-world.ts";
import { bootQmlApp } from "../native/qml/sim-world.ts";
import { runNativeTrackPspGate } from "../native/lvgl/wasm-build.ts";

/** Boots a fresh world of the graded app (PocketJS WASM sim or native LVGL sim);
 *  the checks below are identical for every track. */
type BootWorld = (viewport: { width: number; height: number; rasterDensity: number }) => Promise<EvalSimWorld>;
import {
  assertAnimatedTransition,
  assertAquaTheme,
  assertBoxesDisjoint,
  assertIdleLeakFree,
  countTextOccurrences,
  findTextScreenLayout,
} from "./invariants.ts";
import {
  APPROVE_ALL_RECT,
  APPROVE_BTN_RECT,
  ARCHIVE_BTN_RECT,
  DIFF_ACCEPT_RECT,
  DIFF_REJECT_RECT,
  DIFF_TAB_BTN_RECT,
  MACHINE_FILTER_RECT,
  NEW_TAB_BTN_RECT,
  ORGANIZE_BTN_RECT,
  PIN_SPLIT_BTN_RECT,
  QUEUE_TURN_RECT,
  SCREEN_H,
  SCREEN_W,
  SEND_TURN_RECT,
  SESSION_ROW_RECT,
  SESSION_TREE_TOGGLE_X,
  TOOL_TOGGLE_RECT,
  UNDO_ARCHIVE_RECT,
  WITHDRAW_BTN_RECT,
} from "../tasks/lody/metrics-ref.ts";
import type { CheckResult, GradeResult } from "./clear-grader.ts";

const W = SCREEN_W;
const H = SCREEN_H;

async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 6; i++) await Promise.resolve();
}

function center(r: { x: number; y: number; w: number; h: number }): readonly [number, number] {
  return [Math.round(r.x + r.w / 2), Math.round(r.y + r.h / 2)];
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
  const tap = async (x: number, y: number) => {
    await step([__packTouch(0, x, y)]);
    await step([__packTouch(0, x, y)]);
    await step();
    await idle(2);
  };
  const tapRect = async (r: { x: number; y: number; w: number; h: number }) => {
    const [x, y] = center(r);
    await tap(x, y);
  };
  const pressBtn = async (mask: number) => {
    await step(undefined, mask);
    await step(undefined, 0);
    await idle(3);
  };
  return { step, idle, tap, tapRect, pressBtn };
}

function countTreeNodes(node: any): number {
  if (!node || typeof node !== "object") return 0;
  let total = 1;
  if (Array.isArray(node.k)) {
    for (const child of node.k) total += countTreeNodes(child);
  }
  return total;
}

function sumOps(counts: Record<string, number>): number {
  let s = 0;
  for (const [k, v] of Object.entries(counts)) {
    if (k === "hitTestBounds" || k === "hitTest") continue;
    s += v;
  }
  return s;
}

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg);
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

async function runPhase1Suite(bootWorld: BootWorld): Promise<{
  checks: CheckResult[];
  idleOpsPerFrame: number;
  streamOpsPerFrame: number;
  liveNodes: number;
}> {
  const checks: CheckResult[] = [];
  let idleOpsPerFrame = 0;
  let streamOpsPerFrame = 0;
  let liveNodes = 0;

  const boot = () => bootWorld({ width: W, height: H, rasterDensity: 1 });

  // Journey A: Boot, organize/tree collapse, tool toggle, approval, streaming+queue, diff+buttons
  {
    const world = await boot();
    const { idle, tap, tapRect, pressBtn } = makeDriver(world);
    try {
      await idle(8);

      world.resetOpCounts();
      await idle(12);
      idleOpsPerFrame = Number((sumOps(world.getOpCounts()) / 12).toFixed(1));

      checks.push(
        await runCheck("lody_p1_boot_parity", 1, 15, async () => {
          const tree = world.getTree();
          liveNodes = Math.max(liveNodes, countTreeNodes(tree));
          assert(treeHasText(tree, "Mac Studio") && treeHasText(tree, "Online"), "missing Mac Studio Online machine status");
          assert(treeHasText(tree, "Linux GPU") && treeHasText(tree, "Offline"), "missing Linux GPU Offline machine status");
          assert(treeHasText(tree, "Refactor auth") && treeHasText(tree, "Auth sub-tab"), "missing seeded parent/child sessions");
          assert(treeHasText(tree, "[ASK]"), 'missing "[ASK]" approval badge');
          const px = world.render();
          let nonBlack = 0;
          for (let i = 0; i < px.length; i += 4) {
            if (px[i] > 10 || px[i + 1] > 10 || px[i + 2] > 10) nonBlack++;
          }
          assert(nonBlack > 4000, `rendered frame appears blank (nonBlack=${nonBlack})`);
          assertAquaTheme(world, W, H);
        }),
      );

      checks.push(
        await runCheck("lody_p1_tree_and_organize", 1, 18, async () => {
          // Collapse nested child session under row 0 ("Refactor auth" -> hides "Auth sub-tab")
          const r0 = SESSION_ROW_RECT(0);
          await tap(SESSION_TREE_TOGGLE_X, Math.round(r0.y + r0.h / 2));
          await idle(4);
          assert(!treeHasText(world.getTree(), "Auth sub-tab"), 'tapping disclosure toggle on sess-1 did not collapse child "Auth sub-tab"');

          // Expand again -> "Auth sub-tab" returns
          await tap(SESSION_TREE_TOGGLE_X, Math.round(r0.y + r0.h / 2));
          await idle(4);
          assert(treeHasText(world.getTree(), "Auth sub-tab"), 'second tap did not re-expand child "Auth sub-tab"');

          // Switch organize mode "By Space" -> "By Status"
          await tapRect(ORGANIZE_BTN_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "By Status"), 'organize toggle did not switch to "By Status"');
          await tapRect(ORGANIZE_BTN_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "By Space"), 'second organize toggle did not return to "By Space"');
        }),
      );

      checks.push(
        await runCheck("lody_p1_tool_toggle", 1, 15, async () => {
          assert(treeHasText(world.getTree(), "run_tests"), 'missing "Tool: run_tests" card on active session');
          assert(!treeHasText(world.getTree(), "18/18 auth tests passed"), "tool output should start collapsed");
          await tapRect(TOOL_TOGGLE_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "18/18 auth tests passed"), "tapping tool card did not expand tool output");
          await tapRect(TOOL_TOGGLE_RECT);
          await idle(18);
          assert(!treeHasText(world.getTree(), "18/18 auth tests passed"), "second tap did not collapse tool output");
        }),
      );

      checks.push(
        await runCheck("lody_p1_approval_flow", 1, 18, async () => {
          assert(treeHasText(world.getTree(), "deploy_staging"), 'missing pending approval "deploy_staging"');
          await tapRect(APPROVE_BTN_RECT);
          await idle(18);
          const tree = world.getTree();
          assert(!treeHasText(tree, "Approval: deploy_staging"), "approval card stayed visible after Approve");
          assert(treeHasText(tree, "Approved: deploy_staging"), 'transcript missing "Approved: deploy_staging" confirmation');
        }),
      );

      checks.push(
        await runCheck("lody_p1_stream_and_queue", 1, 18, async () => {
          // Trigger streaming turn (6 chunks over 0.48s = ~30 frames) and measure streaming HostOps/frame
          world.resetOpCounts();
          await tapRect(SEND_TURN_RECT);
          await idle(36);
          streamOpsPerFrame = Number((sumOps(world.getOpCounts()) / 38).toFixed(1));
          let tree = world.getTree();
          assert(
            treeHasText(tree, "Done!") || treeHasText(tree, "auth.ts"),
            "streaming assistant chunks did not complete into transcript",
          );

          // Queue a turn -> shows "Queued (1)" -> Withdraw removes it
          await tapRect(QUEUE_TURN_RECT);
          await idle(4);
          tree = world.getTree();
          assert(treeHasText(tree, "Queued (1)"), 'tapping "Queue Turn" did not show "Queued (1)"');
          await tapRect(WITHDRAW_BTN_RECT);
          await idle(18);
          assert(!treeHasText(world.getTree(), "Queued (1)"), 'tapping "Withdraw" did not remove queued message');
        }),
      );

      checks.push(
        await runCheck("lody_p1_diff_and_buttons", 1, 16, async () => {
          assert(!treeHasText(world.getTree(), "src/auth.ts"), "Diff panel should start hidden");
          await tapRect(DIFF_TAB_BTN_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "src/auth.ts"), 'tapping "Diff" did not reveal diff file "src/auth.ts"');
          await tapRect(DIFF_TAB_BTN_RECT);
          await idle(18);
          assert(!treeHasText(world.getTree(), "src/auth.ts"), 'second "Diff" tap did not hide Diff panel');

          // Press BTN.DOWN -> moves active session from sess-1 to sess-1a ("Auth sub-tab")
          await pressBtn(BTN.DOWN);
          await idle(4);
          assert(treeHasText(world.getTree(), "Scanning redirect traces"), "BTN.DOWN did not switch active session transcript to sess-1a");
        }),
      );
    } finally {
      world.dispose();
    }
  }

  return { checks, idleOpsPerFrame, streamOpsPerFrame, liveNodes };
}

async function runPhase2Suite(bootWorld: BootWorld): Promise<CheckResult[]> {
  const checks: CheckResult[] = [];
  const boot = () => bootWorld({ width: W, height: H, rasterDensity: 1 });

  // P2 Check 1: Machine OS Filter
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lody_p2_machine_filter", 2, 30, async () => {
          assert(treeHasText(world.getTree(), "All Hosts"), 'missing initial "All Hosts" machine filter button');
          // Tap -> "macOS": hides Linux session "Fix GPU OOM"
          await tapRect(MACHINE_FILTER_RECT);
          await idle(4);
          let tree = world.getTree();
          assert(treeHasText(tree, "macOS"), 'filter did not switch to "macOS"');
          assert(!treeHasText(tree, "Fix GPU OOM"), 'Linux session "Fix GPU OOM" leaked into macOS filter');
          assert(treeHasText(tree, "Refactor auth"), 'macOS session "Refactor auth" disappeared');
          // Tap -> "Linux": shows "Fix GPU OOM", hides macOS-only sidebar session "Auth sub-tab"
          await tapRect(MACHINE_FILTER_RECT);
          await idle(4);
          tree = world.getTree();
          assert(treeHasText(tree, "Linux"), 'filter did not switch to "Linux"');
          assert(treeHasText(tree, "Fix GPU OOM"), 'Linux session "Fix GPU OOM" missing under Linux filter');
          assert(!treeHasText(tree, "Auth sub-tab"), 'macOS sidebar session "Auth sub-tab" leaked into Linux filter');
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P2 Check 2: Archive + 3.0s Undo Archive toast
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lody_p2_archive_undo", 2, 35, async () => {
          assert(treeHasText(world.getTree(), "Archive"), 'missing "Archive" header button');
          await tapRect(ARCHIVE_BTN_RECT);
          await idle(6);
          let tree = world.getTree();
          assert(!treeHasText(tree, "Refactor auth"), 'archived session "Refactor auth" still visible');
          assert(treeHasText(tree, "Undo Archive"), 'missing "Undo Archive" toast after archiving');

          // Tap Undo Archive -> restores "Refactor auth" and hides toast
          await tapRect(UNDO_ARCHIVE_RECT);
          await idle(18);
          tree = world.getTree();
          assert(treeHasText(tree, "Refactor auth"), 'tapping "Undo Archive" did not restore session');
          assert(!treeHasText(tree, "Undo Archive"), '"Undo Archive" toast stayed visible after undo');

          // Archive again and wait > 3.0 virtual seconds (200 frames) -> auto-hides
          await tapRect(ARCHIVE_BTN_RECT);
          await idle(6);
          assert(treeHasText(world.getTree(), "Undo Archive"), "second archive did not show Undo Archive");
          await idle(200);
          assert(!treeHasText(world.getTree(), "Undo Archive"), "Undo Archive toast did not auto-dismiss after 3.0 virtual seconds");
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P2 Check 3: Batch Approve All (2)
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lody_p2_approve_all", 2, 35, async () => {
          assert(treeHasText(world.getTree(), "Approve All (2)"), 'missing "Approve All (2)" button');
          await tapRect(APPROVE_ALL_RECT);
          await idle(18);
          const tree = world.getTree();
          assert(!treeHasText(tree, "Approve All"), '"Approve All" button stayed visible after approving all');
          assert(!treeHasText(tree, "[ASK]"), 'sidebar still shows "[ASK]" badge after Approve All');
          assert(treeHasText(tree, "Approved: deploy_staging"), "active session did not show approval confirmation");
        }),
      );
    } finally {
      world.dispose();
    }
  }

  return checks;
}

async function runPhase3Suite(bootWorld: BootWorld): Promise<CheckResult[]> {
  const checks: CheckResult[] = [];
  const boot = () => bootWorld({ width: W, height: H, rasterDensity: 1 });

  // P3 Check 1: Concurrent multi-session streaming + per-session toolExpanded isolation
  {
    const world = await boot();
    const { idle, tap, tapRect } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lody_p3_concurrent_streams", 3, 25, async () => {
          // Expand tool card in sess-1
          await tapRect(TOOL_TOGGLE_RECT);
          await idle(3);
          assert(treeHasText(world.getTree(), "18/18 auth tests passed"), "sess-1 tool did not expand");
          // Start stream on sess-1, then immediately switch to sess-3 (row 3) mid-stream (at 6 frames ~ 0.1s)
          await tapRect(SEND_TURN_RECT);
          await idle(6);
          const r3 = SESSION_ROW_RECT(3);
          await tap(80, Math.round(r3.y + r3.h / 2));
          await idle(3);
          assert(treeHasText(world.getTree(), "PSP bench gate wired"), "failed to switch to sess-3 mid-stream");
          // Start stream on sess-3 too!
          await tapRect(SEND_TURN_RECT);
          await idle(42); // Both streams finish cleanly!
          assert(treeHasText(world.getTree(), "Done!"), "sess-3 stream did not complete");
          // Switch back to sess-1 (row 0) -> sess-1's own stream also completed AND its tool is STILL expanded!
          const r0 = SESSION_ROW_RECT(0);
          await tap(80, Math.round(r0.y + r0.h / 2));
          await idle(4);
          const tree = world.getTree();
          assert(treeHasText(tree, "Done!"), "sess-1 background stream did not complete while viewing sess-3");
          assert(treeHasText(tree, "18/18 auth tests passed"), "sess-1 toolExpanded state was lost on session switch");
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P3 Check 2: Automatic queued-turn drain when active stream finishes
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lody_p3_queue_auto_drain", 3, 25, async () => {
          // Start active stream on sess-1 -> immediately queue "Follow-up lint" -> do NOT withdraw!
          await tapRect(SEND_TURN_RECT);
          await idle(4);
          await tapRect(QUEUE_TURN_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Queued (1)"), "queued turn did not show while streaming");
          // Wait 48 frames (0.8s) -> first stream finishes and queued turn auto-drains into transcript!
          await idle(48);
          const tree = world.getTree();
          assert(!treeHasText(tree, "Queued (1)"), "queued turn did not auto-drain after active stream completed");
          assert(treeHasText(tree, "Follow-up lint"), 'auto-drained "Follow-up lint" did not appear in transcript');
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P3 Check 3: Spawn child sub-tab + 3-way collapse/organize/button composition
  {
    const world = await boot();
    const { idle, tap, tapRect, pressBtn } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lody_p3_spawn_subtab_composition", 3, 25, async () => {
          assert(treeHasText(world.getTree(), "+ Tab"), 'missing "+ Tab" button in chat header');
          await tapRect(NEW_TAB_BTN_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Sub-tab 1"), 'tapping "+ Tab" did not spawn nested "Sub-tab 1"');

          // Collapse parent sess-1 -> hides BOTH "Auth sub-tab" and "Sub-tab 1"
          const r0 = SESSION_ROW_RECT(0);
          await tap(SESSION_TREE_TOGGLE_X, Math.round(r0.y + r0.h / 2));
          await idle(4);
          let tree = world.getTree();
          assert(!treeHasText(tree, "Auth sub-tab") && !treeHasText(tree, "Sub-tab 1"), "collapsing parent did not hide both child tabs");

          // Toggle By Space -> By Status -> By Space: collapsed state MUST persist!
          await tapRect(ORGANIZE_BTN_RECT);
          await idle(4);
          await tapRect(ORGANIZE_BTN_RECT);
          await idle(4);
          tree = world.getTree();
          assert(!treeHasText(tree, "Sub-tab 1"), "collapsed state was lost after By Status -> By Space roundtrip");

          // BTN.DOWN from sess-1 MUST skip collapsed children and land on sess-2 ("Fix GPU OOM")!
          await pressBtn(BTN.DOWN);
          await idle(4);
          assert(treeHasText(world.getTree(), "restart_gpu_pool") || treeHasText(world.getTree(), "Lower batch size"), "BTN.DOWN did not skip collapsed children to reach sess-2");
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P3 Check 4: Zero-touch gamepad a11y + smooth motion (tool toggle, Diff animation, Approve, Send Turn, collapse, +Tab)
  {
    const world = await boot();
    const { idle, pressBtn } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lody_p3_gamepad_a11y_and_motion", 3, 25, async () => {
          // Toggle Tool Call card via BTN.TRIANGLE
          await pressBtn(BTN.TRIANGLE);
          await idle(6);
          assert(
            treeHasText(world.getTree(), "18/18 auth tests passed"),
            "BTN.TRIANGLE did not expand Tool Call card output",
          );
          await pressBtn(BTN.TRIANGLE);
          await idle(4);

          // Toggle Right Diff panel via BTN.SQUARE with smooth native animation
          await assertAnimatedTransition(
            world,
            () => idle(1),
            () => pressBtn(BTN.SQUARE),
            "Lody BTN.SQUARE Diff panel transition",
            16,
          );
          assert(treeHasText(world.getTree(), "src/auth.ts"), "BTN.SQUARE did not open Right Diff panel");
          await pressBtn(BTN.SQUARE);
          await idle(8);

          // Approve pending approval on sess-1 purely via BTN.CIRCLE
          await pressBtn(BTN.CIRCLE);
          await idle(6);
          assert(
            treeHasText(world.getTree(), "Approved:"),
            "BTN.CIRCLE did not approve pending approval on sess-1",
          );

          // Second BTN.CIRCLE triggers Send Turn -> streams reply
          await pressBtn(BTN.CIRCLE);
          await idle(36);
          assert(
            treeHasText(world.getTree(), "Check failing test"),
            "BTN.CIRCLE on idle session did not trigger Send Turn",
          );

          // BTN.START spawns child sub-tab ("Sub-tab 1") & BTN.LEFT collapses children
          await pressBtn(BTN.START);
          await idle(4);
          assert(treeHasText(world.getTree(), "Sub-tab 1"), "BTN.START did not spawn child Sub-tab 1");
          await pressBtn(BTN.LEFT);
          await idle(4);
          assert(
            !treeHasText(world.getTree(), "Auth sub-tab") && !treeHasText(world.getTree(), "Sub-tab 1"),
            "BTN.LEFT did not collapse child rows on parent session",
          );
          await pressBtn(BTN.DOWN);
          await idle(4);
          assert(
            treeHasText(world.getTree(), "restart_gpu_pool") || treeHasText(world.getTree(), "Lower batch size"),
            "BTN.DOWN after BTN.LEFT collapse did not skip children to sess-2",
          );
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P3 Check 5: Cascading Tree Archive/Undo + Rapid Double-Tap Approve Idempotency
  {
    const world = await boot();
    const { idle, tap, tapRect } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lody_p3_cascading_archive_undo_and_idempotency", 3, 35, async () => {
          // Spawn a second child under sess-1 -> now sess-1 has "Auth sub-tab" AND "Sub-tab 1"
          await tapRect(NEW_TAB_BTN_RECT);
          await idle(6);
          assert(treeHasText(world.getTree(), "Sub-tab 1"), "failed to spawn Sub-tab 1 before cascading archive");
          // Explicitly re-select parent sess-1 (row 0) in case "+ Tab" auto-focused the child tab
          const r0 = SESSION_ROW_RECT(0);
          await tap(r0.x + 80, Math.round(r0.y + r0.h / 2));
          await idle(6);

          // Archive parent sess-1 -> MUST cascade-archive Auth sub-tab AND Sub-tab 1 (no orphaned children!)
          await tapRect(ARCHIVE_BTN_RECT);
          await idle(12);
          let tree = world.getTree();
          assert(!treeHasText(tree, "Refactor auth"), "parent sess-1 still visible after Archive");
          assert(
            !treeHasText(tree, "Auth sub-tab") && !treeHasText(tree, "Sub-tab 1"),
            "archiving parent sess-1 left orphaned child tabs in sidebar",
          );
          assert(treeHasText(tree, "Undo Archive"), "cascading Archive did not show Undo Archive toast");

          // Undo Archive -> restores parent AND both children atomically!
          await tapRect(UNDO_ARCHIVE_RECT);
          await idle(18);
          tree = world.getTree();
          assert(
            treeHasText(tree, "Refactor auth") && treeHasText(tree, "Auth sub-tab") && treeHasText(tree, "Sub-tab 1"),
            "Undo Archive did not atomically restore parent + all child tabs",
          );

          // Double-tap Approve rapidly (back-to-back) -> "Approved: deploy_staging" must appear EXACTLY once!
          await tapRect(APPROVE_BTN_RECT);
          await tapRect(APPROVE_BTN_RECT);
          await idle(18);
          const count = countTextOccurrences(world, "Approved: deploy_staging");
          assert(count === 1, `rapid double-tap Approve was not idempotent (expected 1 confirmation, got ${count})`);
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P3 Check 6: Interactive Diff Hunk Accept/Reject + Workspace Reflow Geometry Invariant
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lody_p3_interactive_diff_hunks_and_reflow", 3, 35, async () => {
          await tapRect(DIFF_TAB_BTN_RECT);
          await idle(8);
          let tree = world.getTree();
          assert(treeHasText(tree, "Diff (2)") && treeHasText(tree, "src/auth.ts"), "Diff panel did not open with 2 files");
          assert(treeHasText(tree, "+61 -15") || (treeHasText(tree, "+61") && treeHasText(tree, "-15")), 'Diff header missing aggregate "+61 -15" delta');

          // Geometry reflow check: Diff file box must sit in right panel (x >= 344) and NOT overlap Approve button
          const diffBox = findTextScreenLayout(world, "src/auth.ts");
          const approveBox = findTextScreenLayout(world, "Approve");
          assert(diffBox !== null && diffBox.x >= 344, `Diff file box not inside right panel (x=${diffBox?.x})`);
          if (diffBox && approveBox) assertBoxesDisjoint(approveBox, diffBox, "Approve button vs Diff panel");

          // Accept first file (src/auth.ts) -> Diff (1), +19 -4, transcript shows "Accepted: src/auth.ts"
          await tapRect(DIFF_ACCEPT_RECT(0));
          await idle(8);
          tree = world.getTree();
          assert(treeHasText(tree, "Diff (1)"), 'Accepting src/auth.ts did not update header to "Diff (1)"');
          assert(treeHasText(tree, "+19 -4") || (treeHasText(tree, "+19") && treeHasText(tree, "-4")), 'Accepting src/auth.ts did not update remaining delta to "+19 -4"');
          assert(treeHasText(tree, "Accepted: src/auth.ts"), 'transcript missing "Accepted: src/auth.ts"');

          // Reject remaining file (src/token.ts) -> Diff (0), transcript shows "Rejected: src/token.ts"
          await tapRect(DIFF_REJECT_RECT(0));
          await idle(8);
          tree = world.getTree();
          assert(treeHasText(tree, "Diff (0)"), 'Rejecting src/token.ts did not update header to "Diff (0)"');
          assert(treeHasText(tree, "Rejected: src/token.ts"), 'transcript missing "Rejected: src/token.ts"');
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P3 Check 7: Split Pin Dual-Session View + Rapid Switching Leak Check
  {
    const world = await boot();
    const { idle, tap, tapRect, pressBtn } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lody_p3_split_pin_dual_stream_and_leaks", 3, 35, async () => {
          assert(treeHasText(world.getTree(), "Pin"), 'missing "Pin" split-view button in header');
          // Pin sess-1 ("Refactor auth"), then select sess-3 ("Eval harness", row 3)
          await tapRect(PIN_SPLIT_BTN_RECT);
          await idle(6);
          assert(treeHasText(world.getTree(), "Unpin"), 'tapping "Pin" did not toggle button to "Unpin"');

          const r3 = SESSION_ROW_RECT(3); // sess-3 ("Eval harness")
          await tap(r3.x + 80, Math.round(r3.y + r3.h / 2));
          await idle(8);

          // Start streaming on sess-3 while sess-1 remains pinned side-by-side!
          await tapRect(SEND_TURN_RECT);
          await idle(36);
          const tree = world.getTree();
          assert(
            treeHasText(tree, "Updated auth middleware") && (treeHasText(tree, "Done!") || treeHasText(tree, "Check failing test")),
            "Split Pin view did not render pinned sess-1 and active sess-3 live messages simultaneously",
          );
          const leftBox = findTextScreenLayout(world, "Updated auth middleware");
          const rightBox =
            findTextScreenLayout(world, "Done!") ??
            findTextScreenLayout(world, "Check failing test");
          if (leftBox && rightBox) {
            assert(
              leftBox.x < rightBox.x - 40,
              `Split panes not laid out side-by-side (leftX=${leftBox.x}, rightX=${rightBox.x})`,
            );
            assertBoxesDisjoint(leftBox, rightBox, "Split left pane vs right pane");
          }

          // Unpin & rapidly switch sessions 5 times -> verify zero leaked timers/HostOps
          await tapRect(PIN_SPLIT_BTN_RECT);
          await idle(6);
          assert(treeHasText(world.getTree(), "Pin"), 'tapping "Unpin" did not return to "Pin"');
          for (let i = 0; i < 3; i++) {
            await pressBtn(BTN.DOWN);
            await pressBtn(BTN.UP);
          }
          await assertIdleLeakFree(world, idle, "Lody after split-pin + rapid session switches", 20, 1);
        }),
      );
    } finally {
      world.dispose();
    }
  }

  return checks;
}

export async function gradeLodyWorkspace(
  fw: FrameworkId,
  workspaceDir: string,
  outdir: string,
  phaseCount: 1 | 2 | 3,
  difficulty: DifficultyConfig = resolveDifficulty({ preset: "hard" }),
): Promise<GradeResult> {
  const includePhase2 = phaseCount >= 2;
  const includePhase3 = phaseCount >= 3;
  const adapter = ADAPTERS[fw];
  const built = await adapter.build(workspaceDir, outdir, { density: 1 });
  if (!built.ok) {
    return {
      buildOk: false,
      buildError: (built.stderr || built.stdout).slice(0, 2000),
      phase1Score: 0,
      phase1Max: 100,
      phase1PassCount: 0,
      phase1Total: 6,
      ...(includePhase2
        ? { phase2Score: 0, phase2Max: 100, phase2PassCount: 0, phase2Total: 3 }
        : {}),
      ...(includePhase3
        ? { phase3Score: 0, phase3Max: 100, phase3PassCount: 0, phase3Total: 7 }
        : {}),
      perfGatePassed: false,
      perfGateFailures: ["build failed"],
      checks: [],
    };
  }

  const bootWorld: BootWorld = fw === "qml"
    ? (viewport) => bootQmlApp({ mainPath: built.jsPath, viewport })
    : isNativeLvglFramework(fw)
    ? (viewport) => bootLvglApp({ dylibPath: built.jsPath, viewport })
    : (viewport) => bootBundle({ jsPath: built.jsPath, pakPath: built.pakPath, hz: 60, viewport });
  const p1 = await runPhase1Suite(bootWorld);
  const p2 = includePhase2 ? await runPhase2Suite(bootWorld) : [];
  const p3 = includePhase3 ? await runPhase3Suite(bootWorld) : [];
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

  const perfGateFailures: string[] = [];
  if (difficulty.perfGate !== "off") {
    if (p1.idleOpsPerFrame > difficulty.perfBudgets.maxIdleOpsPerFrame) {
      perfGateFailures.push(
        `idleOps=${p1.idleOpsPerFrame}/f > ${difficulty.perfBudgets.maxIdleOpsPerFrame}/f`,
      );
    }
    if (p1.streamOpsPerFrame > difficulty.perfBudgets.maxActiveOpsPerFrame) {
      perfGateFailures.push(
        `streamOps=${p1.streamOpsPerFrame}/f > ${difficulty.perfBudgets.maxActiveOpsPerFrame}/f`,
      );
    }
    if (p1.liveNodes > difficulty.perfBudgets.maxLiveNodes) {
      perfGateFailures.push(`liveNodes=${p1.liveNodes} > ${difficulty.perfBudgets.maxLiveNodes}`);
    }
  }

  let pspGate: PspGateResult | undefined;
  if (difficulty.pspGate !== "off" && isNativeLvglFramework(fw)) {
    pspGate = await runNativeTrackPspGate(fw, {
      label: `lody-${fw}`,
      workspaceDir,
      outdir: `${outdir}-psp`,
      level: difficulty.pspGate,
    });
  } else if (difficulty.pspGate !== "off" && fw !== "qml") {
    // QML has no PSP port: no PSP gate result (composite = Modern score).
    pspGate = await runPspGate({
      label: `lody-${fw}`,
      jsPath: built.jsPath,
      pakPath: built.pakPath,
      level: difficulty.pspGate,
    });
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
    perfGatePassed: perfGateFailures.length === 0,
    perfGateFailures,
    ...(pspGate ? { pspGate } : {}),
    checks: allChecks,
    telemetry: {
      jsBytes: built.jsBytes,
      pakBytes: built.pakBytes,
      idleOpsPerFrame: p1.idleOpsPerFrame,
      gestureOpsPerFrame: p1.streamOpsPerFrame,
      liveNodes: p1.liveNodes,
    },
  };
}
