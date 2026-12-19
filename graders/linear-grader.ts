// Deterministic hidden grader for Task 2: Pocket Linear (480x272, PSP-runnable).
//
// Tests:
//   Phase 1 (100 pts, 7 checks):
//     1. Boot, 3-pane layout, windowed 60-issue node budget (12 pts)
//     2. 0ms optimistic mutation across all 3 panes before 0.35s settle (18 pts)
//     3. Concurrent selective rollback: LIN-1 commits while LIN-2 rolls back + Retry succeeds (22 pts)
//     4. Stale out-of-order async race cancellation: Auth (0.60s) then Perf (0.15s) -> stays Perf (18 pts)
//     5. Offline queue ("Pending: 2") + reconnect flush + remote LIN-5 delta reconciliation (18 pts)
//     6. Hardware button navigation (BTN.DOWN + BTN.CIRCLE) (12 pts)
//   Phase 2 (100 pts, 3 checks):
//     1. Command Palette (Cmd+K -> "Set Urgent" / "Go to Backlog") (35 pts)
//     2. Conflict resolution modal on LIN-4 ("Keep Mine" / "Use Server") (35 pts)
//     3. Multi-select bulk triage with partial failure rollback on LIN-1 + LIN-2 (30 pts)
//   Plus strict HostOps/liveNodes perf gate & real Sony PSP 333MHz gate!

import { BTN } from "@pocketjs/framework/bench-sdk";
import { ADAPTERS, isNativeLvglFramework, type FrameworkId } from "../adapters/registry.ts";
import { resolveDifficulty, type DifficultyConfig } from "../lib/difficulty.ts";
import { runPspGate, type PspGateResult } from "../lib/psp-gate.ts";
import { __packTouch, bootBundle, treeHasText, type EvalSimWorld } from "../lib/sim-runner.ts";
import { bootLvglApp } from "../native/lvgl/sim-world.ts";
import { bootQmlApp } from "../native/qml/sim-world.ts";
import { runNativeTrackPspGate } from "../native/lvgl/wasm-build.ts";

type BootWorld = (viewport: { width: number; height: number; rasterDensity: number }) => Promise<EvalSimWorld>;
import {
  assertAnimatedTransition,
  assertBoxesDisjoint,
  assertIdleLeakFree,
  assertWin98Theme,
  findTextScreenLayout,
} from "./invariants.ts";
import {
  BLOCKER_FORCE_RECT,
  BLOCKER_JUMP_RECT,
  BULK_URGENT_RECT,
  CONFLICT_KEEP_MINE_RECT,
  CONFLICT_USE_SERVER_RECT,
  DETAIL_ASSIGN_RECT,
  DETAIL_CYCLE_PRIO_RECT,
  DETAIL_NEXT_STATUS_RECT,
  FILTER_RECTS,
  LIST_ROW_RECT,
  OFFLINE_BTN_RECT,
  PALETTE_BTN_RECT,
  PALETTE_ITEM_RECT,
  PRIO_FILTER_RECT,
  REDO_BTN_RECT,
  RETRY_BTN_RECT,
  SCREEN_H,
  SCREEN_W,
  SELECT_BTN_RECT,
  SORT_BTN_RECT,
  UNDO_BTN_RECT,
  VIEW_BTN_RECTS,
} from "../tasks/linear/metrics-ref.ts";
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

function collectTexts(node: any, out: string[] = []): string[] {
  if (!node || typeof node !== "object") return out;
  if (typeof node.x === "string" && node.x.length > 0) out.push(node.x);
  if (Array.isArray(node.k)) {
    for (const child of node.k) collectTexts(child, out);
  }
  return out;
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
  activeOpsPerFrame: number;
  liveNodes: number;
}> {
  const checks: CheckResult[] = [];
  let idleOpsPerFrame = 0;
  let activeOpsPerFrame = 0;
  let liveNodes = 0;

  const boot = () => bootWorld({ width: W, height: H, rasterDensity: 1 });

  // Journey A: Boot + windowing + 0ms optimistic mutation + concurrent selective rollback + Retry
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(8);

      world.resetOpCounts();
      await idle(12);
      idleOpsPerFrame = Number((sumOps(world.getOpCounts()) / 12).toFixed(1));

      checks.push(
        await runCheck("lin_p1_boot_windowed", 1, 12, async () => {
          const tree = world.getTree();
          liveNodes = Math.max(liveNodes, countTreeNodes(tree));
          assert(treeHasText(tree, "Inbox") && treeHasText(tree, "Active") && treeHasText(tree, "Backlog"), "missing sidebar view tabs");
          assert(treeHasText(tree, "LIN-1") && treeHasText(tree, "LIN-2"), "missing initial Inbox issues LIN-1/LIN-2");
          assert(treeHasText(tree, "Pending: 0"), 'missing "Pending: 0" queue badge');
          // Verify list is actually windowed (60th issue LIN-60 must NOT be mounted in DOM/tree at scroll 0)
          assert(!treeHasText(tree, "LIN-60"), "list is not windowed: LIN-60 is mounted when only 8 rows should render");
          const px = world.render();
          let nonBlack = 0;
          for (let i = 0; i < px.length; i += 4) {
            if (px[i] > 10 || px[i + 1] > 10 || px[i + 2] > 10) nonBlack++;
          }
          assert(nonBlack > 4000, `rendered frame looks blank (nonBlack=${nonBlack})`);
          assertWin98Theme(world, W, H);
        }),
      );

      checks.push(
        await runCheck("lin_p1_optimistic_0ms", 1, 18, async () => {
          // Select row 0 (LIN-1: status=todo, priority=urgent, assignee=Alice)
          await tapRect(LIST_ROW_RECT(0));
          await idle(2);
          world.resetOpCounts();
          // Click "Next Status" -> LIN-1 transitions from todo -> in_progress at 0ms (BEFORE 0.35s = 21 frames!)
          await tapRect(DETAIL_NEXT_STATUS_RECT);
          activeOpsPerFrame = Number((sumOps(world.getOpCounts()) / 5).toFixed(1));
          const immediate = world.getTree();
          // Must reflect in_progress immediately (either in detail text or updated Active/Inbox count)
          assert(
            treeHasText(immediate, "in_progress") || treeHasText(immediate, "[P]") || !treeHasText(immediate, "Inbox (11)"),
            `0ms optimistic mutation not reflected immediately before 0.35s server settle; texts=${JSON.stringify(collectTexts(immediate).slice(0, 25))}`,
          );
          // Let server commit (30 frames = 0.5s)
          await idle(30);
          assert(
            !treeHasText(world.getTree(), "Failed"),
            "LIN-1 mutation unexpectedly failed",
          );
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // Journey A2 (isolated fresh boot): Concurrent selective rollback on LIN-2 (row 1) + LIN-3 (row 2)
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(6);

      checks.push(
        await runCheck("lin_p1_concurrent_rollback_retry", 1, 22, async () => {
          // Mutate LIN-2 (row 1 in fresh Inbox, fails first with 503) AND LIN-3 (row 2, succeeds) CONCURRENTLY!
          // Select LIN-2 (row 1), click "Cycle Priority" (high -> urgent)
          await tapRect(LIST_ROW_RECT(1));
          await tapRect(DETAIL_CYCLE_PRIO_RECT);
          // Immediately (within 5 frames, BEFORE 21-frame settle!) select LIN-3 (row 2) and click "Assign Me" (Unassigned -> Alice)
          await tapRect(LIST_ROW_RECT(2));
          await tapRect(DETAIL_ASSIGN_RECT);

          // Wait 30 frames (0.5s) for BOTH concurrent mutations to settle
          await idle(30);
          let tree = world.getTree();
          // LIN-3 MUST remain assigned to Alice!
          assert(treeHasText(tree, "Alice"), "concurrent mutation on LIN-3 was lost when LIN-2 rolled back");
          // Error banner with Retry MUST appear for LIN-2!
          assert(treeHasText(tree, "Retry"), `expected "Retry" banner after LIN-2 503 failure, texts=${JSON.stringify(collectTexts(tree).slice(-10))}`);

          // Re-select LIN-2 (row 1) and confirm priority rolled back to "high" (NOT stuck at "urgent")
          await tapRect(LIST_ROW_RECT(1));
          await idle(3);
          tree = world.getTree();
          assert(treeHasText(tree, "high") || treeHasText(tree, "P1"), "LIN-2 priority did not roll back to 'high'/'P1' after 503 failure");

          // Click "Retry" -> succeeds on second attempt -> LIN-2 becomes urgent/P0 and Retry clears!
          await tapRect(RETRY_BTN_RECT);
          await idle(30);
          tree = world.getTree();
          assert(treeHasText(tree, "urgent") || treeHasText(tree, "P0"), "Retrying LIN-2 did not apply priority 'urgent'/'P0'");
          assert(!treeHasText(tree, "Retry"), "Retry banner stayed visible after successful retry");
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // Journey B: Stale out-of-order async race cancellation
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(6);

      checks.push(
        await runCheck("lin_p1_stale_race_cancel", 1, 18, async () => {
          // Click "Auth" (0.60s = 36 frames slow fetch), then 4 frames later click "Perf" (0.15s = 9 frames fast fetch)
          await tapRect(FILTER_RECTS.auth);
          await idle(2);
          await tapRect(FILTER_RECTS.perf);
          await idle(14); // t ~ 0.25s: Perf resolved!
          assert(treeHasText(world.getTree(), "LIN-2"), 'Perf filter did not show "LIN-2" (Zero-copy glyph cache)');
          // Now wait 35 more frames so the slow 0.60s Auth fetch resolves!
          await idle(35);
          const tree = world.getTree();
          assert(treeHasText(tree, "LIN-2"), "stale 0.60s Auth response overwrote Perf results!");
          assert(!treeHasText(tree, "Fix SSO token refresh"), "stale Auth issue ('Fix SSO token refresh') leaked into Perf view!");
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // Journey C: Offline queue + reconnect flush + remote delta LIN-5
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(6);

      checks.push(
        await runCheck("lin_p1_offline_delta", 1, 18, async () => {
          // Go offline
          await tapRect(OFFLINE_BTN_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Offline"), 'tapping offline button did not switch label to "Offline"');

          // Mutate LIN-1 (Assign or Cycle Priority) and LIN-3 while offline
          await tapRect(LIST_ROW_RECT(0));
          await tapRect(DETAIL_CYCLE_PRIO_RECT);
          await tapRect(LIST_ROW_RECT(2));
          await tapRect(DETAIL_ASSIGN_RECT);
          await idle(6);
          assert(treeHasText(world.getTree(), "Pending: 2"), `expected "Pending: 2" after 2 offline mutations, texts=${JSON.stringify(collectTexts(world.getTree()).slice(0, 18))}`);

          // Reconnect -> queue drains to Pending: 0 AND remote delta updates LIN-5 (assignee "RemoteBob")
          await tapRect(OFFLINE_BTN_RECT);
          await idle(35);
          let tree = world.getTree();
          assert(treeHasText(tree, "Pending: 0"), "reconnecting did not drain offline queue back to Pending: 0");
          // Select LIN-5 (row 4 in Inbox) and verify remote delta applied ("RemoteBob")
          await tapRect(LIST_ROW_RECT(4));
          await idle(5);
          tree = world.getTree();
          assert(treeHasText(tree, "RemoteBob"), 'reconnecting did not merge remote delta assignee "RemoteBob" onto LIN-5');
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // Journey D: Hardware button navigation (BTN.DOWN + BTN.CIRCLE)
  {
    const world = await boot();
    const { idle, pressBtn } = makeDriver(world);
    try {
      await idle(6);

      checks.push(
        await runCheck("lin_p1_buttons", 1, 12, async () => {
          // Move down 2 issues via BTN.DOWN -> selects LIN-3 ("OAuth PKCE redirect race"), then BTN.CIRCLE advances status
          await pressBtn(BTN.DOWN);
          await pressBtn(BTN.DOWN);
          await idle(4);
          const mid = world.getTree();
          assert(treeHasText(mid, "LIN-3"), "BTN.DOWN navigation failed to highlight/select LIN-3");
          await pressBtn(BTN.CIRCLE);
          await idle(4);
          const afterAct = world.getTree();
          assert(
            treeHasText(afterAct, "in_progress") || treeHasText(afterAct, "[P]") || !treeHasText(afterAct, "Inbox (11)"),
            "BTN.CIRCLE did not trigger optimistic Next Status on selected issue",
          );
        }),
      );
    } finally {
      world.dispose();
    }
  }

  return { checks, idleOpsPerFrame, activeOpsPerFrame, liveNodes };
}

async function runPhase2Suite(bootWorld: BootWorld): Promise<CheckResult[]> {
  const checks: CheckResult[] = [];
  const boot = () => bootWorld({ width: W, height: H, rasterDensity: 1 });

  // P2 Check 1: Command Palette
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lin_p2_palette", 2, 35, async () => {
          await tapRect(PALETTE_BTN_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Mark Done") && treeHasText(world.getTree(), "Go to Backlog"), "Command Palette actions did not open");
          // Click item 2 ("Go to Backlog")
          await tapRect(PALETTE_ITEM_RECT(2));
          await idle(12);
          const tree = world.getTree();
          assert(!treeHasText(tree, "Mark Done"), "Command Palette did not close after executing action");
          assert(treeHasText(tree, "LIN-9") || treeHasText(tree, "LIN-10"), '"Go to Backlog" did not switch to Backlog issues');
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P2 Check 2: Conflict Resolution Modal on LIN-4
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lin_p2_conflict_modal", 2, 35, async () => {
          // Select LIN-4 (row 3 in Inbox) and trigger mutation -> triggers 0.35s conflict!
          await tapRect(LIST_ROW_RECT(3));
          await tapRect(DETAIL_CYCLE_PRIO_RECT);
          await idle(30);
          let tree = world.getTree();
          assert(treeHasText(tree, "Conflict"), "mutating LIN-4 did not open Conflict modal");
          assert(treeHasText(tree, "Keep Mine") && treeHasText(tree, "Use Server"), "Conflict modal missing Keep Mine / Use Server buttons");

          // Click "Use Server" -> adopts server priority="urgent" and closes modal
          await tapRect(CONFLICT_USE_SERVER_RECT);
          await idle(6);
          tree = world.getTree();
          assert(!treeHasText(tree, "Keep Mine"), "Conflict modal did not close after Use Server");
          assert(treeHasText(tree, "urgent") || treeHasText(tree, "P0"), "Use Server did not apply remote server priority 'urgent'");
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P2 Check 3: Multi-Select Bulk Triage with Partial Failure Rollback
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lin_p2_bulk_partial_rollback", 2, 30, async () => {
          await tapRect(SELECT_BTN_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Cancel"), "Select button did not toggle to Cancel");
          // Select LIN-1 (row 0) and LIN-2 (row 1) -> Bulk Urgent (2)
          await tapRect(LIST_ROW_RECT(0));
          await tapRect(LIST_ROW_RECT(1));
          await idle(4);
          assert(treeHasText(world.getTree(), "Bulk Urgent (2)"), 'missing "Bulk Urgent (2)" button');
          await tapRect(BULK_URGENT_RECT);
          await idle(30);
          const tree = world.getTree();
          // LIN-2 failed -> Retry banner must show; LIN-1 succeeded!
          assert(treeHasText(tree, "Retry"), "bulk action including LIN-2 did not trigger partial-failure Retry banner");
          // Select LIN-2 and verify it rolled back to high/P1
          await tapRect(LIST_ROW_RECT(1));
          await idle(4);
          assert(treeHasText(world.getTree(), "high") || treeHasText(world.getTree(), "P1"), "LIN-2 did not roll back after partial bulk failure");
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

  // P3 Check 1: Deep scroll to LIN-60 in Backlog + anchored mutation + node budget
  {
    const world = await boot();
    const { idle, tapRect, pressBtn } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lin_p3_deep_scroll_window", 3, 25, async () => {
          await tapRect(VIEW_BTN_RECTS.backlog);
          await idle(12);
          // Navigate down to the bottom of Backlog (28 items -> reach LIN-60)
          for (let i = 0; i < 32; i++) await pressBtn(BTN.DOWN);
          await idle(6);
          let tree = world.getTree();
          assert(treeHasText(tree, "LIN-60"), "scrolling to end of Backlog did not reveal LIN-60");
          const nodes = countTreeNodes(tree);
          assert(nodes <= 150, `deep scrolled tree blew node budget (liveNodes=${nodes} > 150)`);
          // Mutate LIN-60 (Cycle Priority) and verify LIN-60 remains visible (anchored scroll, no jump to top!)
          await tapRect(DETAIL_CYCLE_PRIO_RECT);
          await idle(6);
          tree = world.getTree();
          assert(treeHasText(tree, "LIN-60"), "mutating LIN-60 jumped scroll away from LIN-60");
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P3 Check 2: Compound offline race (LIN-1 ok + LIN-2 fail + LIN-5 remote delta) + Undo/Redo
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lin_p3_undo_offline_compound", 3, 25, async () => {
          await tapRect(OFFLINE_BTN_RECT);
          await idle(4);
          // Mutate LIN-1 (urgent -> low) and LIN-2 (high -> urgent, will 503 on reconnect!)
          await tapRect(LIST_ROW_RECT(0));
          await tapRect(DETAIL_CYCLE_PRIO_RECT);
          await tapRect(LIST_ROW_RECT(1));
          await tapRect(DETAIL_CYCLE_PRIO_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Pending: 2"), "offline compound queue did not show Pending: 2");

          // Reconnect -> LIN-1 commits, LIN-2 fails 503 & exposes Retry, LIN-5 remote delta arrives
          await tapRect(OFFLINE_BTN_RECT);
          await idle(36);
          let tree = world.getTree();
          assert(treeHasText(tree, "Pending: 0"), "reconnect did not clear Pending queue");
          assert(treeHasText(tree, "Retry"), "LIN-2 503 failure on offline flush did not expose Retry");

          // Tap Undo to revert LIN-1 cleanly, verify Undo/Redo exist & LIN-5 remote delta survives
          assert(treeHasText(tree, "Undo"), 'missing "Undo" button in top bar');
          await tapRect(UNDO_BTN_RECT);
          await idle(28);
          await tapRect(LIST_ROW_RECT(4)); // LIN-5
          await idle(4);
          assert(treeHasText(world.getTree(), "RemoteBob"), "Undo clobbered LIN-5 remote delta RemoteBob");
          // Tap Redo button
          assert(treeHasText(world.getTree(), "Redo"), 'missing "Redo" button after Undo');
          await tapRect(REDO_BTN_RECT);
          await idle(6);
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P3 Check 3: Strict modal hit-blocking + Conflict "Keep Mine" forceOverwrite
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lin_p3_modal_block_and_keep_mine", 3, 25, async () => {
          // Trigger LIN-4 conflict modal (row 3: priority=medium -> cycle to high; server has urgent)
          await tapRect(LIST_ROW_RECT(3));
          await tapRect(DETAIL_CYCLE_PRIO_RECT);
          await idle(30);
          assert(treeHasText(world.getTree(), "Conflict") && treeHasText(world.getTree(), "Keep Mine"), "LIN-4 Conflict modal did not open");

          // Attempt bleed-through tap on background row 0 (LIN-1) and Next Status while modal is open!
          await tapRect(LIST_ROW_RECT(0));
          await tapRect(DETAIL_NEXT_STATUS_RECT);
          await idle(4);
          // Modal MUST still be open AND LIN-1 must NOT have moved out of Inbox!
          let tree = world.getTree();
          assert(treeHasText(tree, "Keep Mine"), "background tap dismissed or broke modal");
          assert(treeHasText(tree, "LIN-1"), "background tap leaked through modal and mutated LIN-1");

          // Click "Keep Mine" -> forceOverwrite commits local priority="high" (NOT server's "urgent")
          await tapRect(CONFLICT_KEEP_MINE_RECT);
          await idle(30);
          tree = world.getTree();
          assert(!treeHasText(tree, "Keep Mine"), "Conflict modal did not close after Keep Mine");
          assert(treeHasText(tree, "high") || treeHasText(tree, "P1"), "Keep Mine did not preserve local priority 'high'/'P1'");
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P3 Check 4: Zero-touch gamepad a11y (Conflict modal zero-deadlock + Palette nav + Views + Smooth motion)
  {
    const world = await boot();
    const { idle, pressBtn } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lin_p3_gamepad_a11y_and_motion", 3, 25, async () => {
          // Navigate purely with BTN.DOWN to LIN-4 (row 3), asserting smooth animation on navigation
          await assertAnimatedTransition(
            world,
            () => idle(1),
            () => pressBtn(BTN.DOWN),
            "Linear BTN.DOWN selection transition",
            14,
          );
          await pressBtn(BTN.DOWN);
          await pressBtn(BTN.DOWN);
          assert(treeHasText(world.getTree(), "LIN-4"), "BTN.DOWN x3 did not select LIN-4");

          // Trigger LIN-4 conflict purely with BTN.TRIANGLE (Cycle Priority)
          await pressBtn(BTN.TRIANGLE);
          await idle(30);
          assert(
            treeHasText(world.getTree(), "Conflict") && treeHasText(world.getTree(), "Keep Mine"),
            "BTN.TRIANGLE on LIN-4 did not trigger Conflict modal",
          );

          // Resolve Conflict modal PURELY via hardware buttons (ZERO deadlock!)
          await pressBtn(BTN.RIGHT);
          await pressBtn(BTN.LEFT);
          await pressBtn(BTN.CIRCLE);
          await idle(30);
          assert(
            !treeHasText(world.getTree(), "Keep Mine"),
            "Conflict modal deadlocked gamepad-only user (BTN.CIRCLE could not resolve LIN-4 conflict)",
          );

          // Open Command Palette via BTN.START, navigate to "Go to Backlog" (index 2) via BTN.DOWN x2, execute via BTN.CIRCLE
          await pressBtn(BTN.START);
          await idle(8);
          assert(treeHasText(world.getTree(), "Go to Backlog"), "BTN.START did not open Command Palette");
          await pressBtn(BTN.DOWN);
          await pressBtn(BTN.DOWN);
          await pressBtn(BTN.CIRCLE);
          await idle(12);
          let tree = world.getTree();
          assert(!treeHasText(tree, "Go to Backlog"), "BTN.CIRCLE did not execute and close Command Palette");
          assert(treeHasText(tree, "LIN-9") || treeHasText(tree, "LIN-10") || treeHasText(tree, "LIN-33"), "Command Palette 'Go to Backlog' via gamepad did not switch to Backlog view");

          // Switch views via BTN.LTRIGGER/RTRIGGER & cycle filter via BTN.SELECT
          await pressBtn(BTN.LTRIGGER);
          await idle(8);
          await pressBtn(BTN.SELECT);
          await idle(12);
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P3 Check 5: Field-Level 3-Way Auto-Merge on LIN-6 (disjoint priority vs assignee edits -> NO modal!)
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lin_p3_three_way_automerge", 3, 30, async () => {
          await tapRect(VIEW_BTN_RECTS.active);
          await idle(12);
          await tapRect(LIST_ROW_RECT(0)); // LIN-6 ("Windowed list overscan", priority=high, assignee=Bob)
          await idle(4);
          assert(treeHasText(world.getTree(), "LIN-6"), "Active view row 0 did not select LIN-6");
          // Mutate priority (high -> urgent); server concurrently changes assignee -> "ServerEve"
          await tapRect(DETAIL_CYCLE_PRIO_RECT);
          await idle(60); // wait for initial conflict (0.35s) + silent forceOverwrite re-dispatch (0.35s)
          const tree = world.getTree();
          assert(!treeHasText(tree, "Keep Mine"), "disjoint 3-way edit on LIN-6 wrongly opened Conflict modal instead of auto-merging");
          assert(treeHasText(tree, "ServerEve"), "3-way auto-merge lost server's non-conflicting assignee 'ServerEve'");
          assert(treeHasText(tree, "urgent") || treeHasText(tree, "P0"), "3-way auto-merge lost local priority 'urgent'/'P0'");
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P3 Check 6: Blocker Dependency Guard (LIN-3 blocked by LIN-1 -> Jump to Blocker + Resolve + Unblock)
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lin_p3_blocker_dependency_guard", 3, 35, async () => {
          await tapRect(LIST_ROW_RECT(2)); // LIN-3 (blockedBy: ["LIN-1"])
          await idle(4);
          assert(treeHasText(world.getTree(), "Blocked by LIN-1"), 'LIN-3 detail pane missing "Blocked by LIN-1" indicator');

          // Try marking LIN-3 Done via Command Palette -> MUST open Blocker Guard instead of marking Done
          await tapRect(PALETTE_BTN_RECT);
          await idle(8);
          await tapRect(PALETTE_ITEM_RECT(0)); // "Mark Done"
          await idle(8);
          let tree = world.getTree();
          assert(treeHasText(tree, "Jump to Blocker") && treeHasText(tree, "Force Done"), "attempting to mark blocked LIN-3 Done did not open Blocker Guard");

          // Click "Jump to Blocker" -> dismisses guard and selects LIN-1
          await tapRect(BLOCKER_JUMP_RECT);
          await idle(12);
          tree = world.getTree();
          assert(!treeHasText(tree, "Jump to Blocker"), "Blocker Guard did not close after Jump to Blocker");
          assert(treeHasText(tree, "Fix SSO token refresh"), "Jump to Blocker did not select LIN-1");

          // Mark LIN-1 Done via Command Palette -> LIN-3 becomes unblocked!
          await tapRect(PALETTE_BTN_RECT);
          await idle(8);
          await tapRect(PALETTE_ITEM_RECT(0)); // Mark LIN-1 Done
          await idle(12);

          // Select LIN-3 (now row 1 in Inbox since LIN-1 moved to Backlog/Done) -> "Blocked by LIN-1" gone!
          await tapRect(LIST_ROW_RECT(1));
          await idle(6);
          tree = world.getTree();
          assert(treeHasText(tree, "OAuth PKCE redirect race"), "could not re-select LIN-3 after completing LIN-1");
          assert(!treeHasText(tree, "Blocked by LIN-1"), "LIN-3 still displayed Blocked by LIN-1 after LIN-1 was marked Done");

          // Now Mark Done on LIN-3 succeeds directly WITHOUT opening Blocker Guard!
          await tapRect(PALETTE_BTN_RECT);
          await idle(8);
          await tapRect(PALETTE_ITEM_RECT(0));
          await idle(10);
          assert(!treeHasText(world.getTree(), "Jump to Blocker"), "unblocked LIN-3 wrongly triggered Blocker Guard");
          assert(!treeHasText(world.getTree(), "LIN-3"), "unblocked LIN-3 did not move out of Inbox after Mark Done");
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P3 Check 7: Multi-Facet Filter + Sort + Focus Anchoring on Filter Ejection + Leak & Geometry Check
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("lin_p3_multifacet_sort_focus_and_leaks", 3, 35, async () => {
          // Verify sidebar controls exist and do not overlap
          assert(treeHasText(world.getTree(), "Prio: All") && treeHasText(world.getTree(), "Sort: ID"), 'missing "Prio: All" or "Sort: ID" sidebar controls');
          const prioBox = findTextScreenLayout(world, "Prio: All");
          const sortBox = findTextScreenLayout(world, "Sort: ID");
          if (prioBox && sortBox) assertBoxesDisjoint(prioBox, sortBox, "Prio Filter vs Sort button");

          // Enable Prio: P0/P1 + Sort: Prio -> LIN-4 (medium/P2) hidden, LIN-1 (urgent/P0) at top!
          await tapRect(PRIO_FILTER_RECT);
          await idle(6);
          await tapRect(SORT_BTN_RECT);
          await idle(6);
          let tree = world.getTree();
          assert(treeHasText(tree, "P0/P1") && treeHasText(tree, "Sort: Prio"), "Prio filter or Sort toggle did not update labels");
          assert(!treeHasText(tree, "LIN-4"), "medium-priority LIN-4 leaked into P0/P1 filter");
          assert(treeHasText(tree, "LIN-1"), "urgent LIN-1 missing under P0/P1 filter");

          // Select LIN-1 and cycle priority (urgent -> low) -> ejects LIN-1 from P0/P1 filter -> focus advances to next visible issue!
          await tapRect(LIST_ROW_RECT(0));
          await idle(4);
          await tapRect(DETAIL_CYCLE_PRIO_RECT);
          await idle(8);
          tree = world.getTree();
          const hasExactLin1 = collectTexts(tree).some(
            (t) => /\bLIN-1\b/.test(t) && !t.includes("Blocked by LIN-1"),
          );
          assert(!hasExactLin1, "LIN-1 (now low) stayed visible in P0/P1 filter");
          assert(treeHasText(tree, "Zero-copy glyph cache") || treeHasText(tree, "OAuth PKCE redirect race"), "focus did not advance to remaining visible issue after filter ejection");

          // Rapid filter switching + leak check
          for (let i = 0; i < 3; i++) {
            await tapRect(FILTER_RECTS.auth);
            await idle(2);
            await tapRect(FILTER_RECTS.perf);
            await idle(2);
          }
          await idle(45);
          await assertIdleLeakFree(world, idle, "Linear after rapid filter races + multi-facet sort", 20, 1);
        }),
      );
    } finally {
      world.dispose();
    }
  }

  return checks;
}

export async function gradeLinearWorkspace(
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
    if (p1.activeOpsPerFrame > difficulty.perfBudgets.maxActiveOpsPerFrame) {
      perfGateFailures.push(
        `activeOps=${p1.activeOpsPerFrame}/f > ${difficulty.perfBudgets.maxActiveOpsPerFrame}/f`,
      );
    }
    if (p1.liveNodes > difficulty.perfBudgets.maxLiveNodes) {
      perfGateFailures.push(`liveNodes=${p1.liveNodes} > ${difficulty.perfBudgets.maxLiveNodes}`);
    }
  }

  let pspGate: PspGateResult | undefined;
  if (difficulty.pspGate !== "off" && isNativeLvglFramework(fw)) {
    pspGate = await runNativeTrackPspGate(fw, {
      label: `linear-${fw}`,
      workspaceDir,
      outdir: `${outdir}-psp`,
      level: difficulty.pspGate,
    });
  } else if (difficulty.pspGate !== "off" && fw !== "qml") {
    // QML has no PSP port: no PSP gate result (composite = Modern score).
    pspGate = await runPspGate({
      label: `linear-${fw}`,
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
      gestureOpsPerFrame: p1.activeOpsPerFrame,
      liveNodes: p1.liveNodes,
    },
  };
}
