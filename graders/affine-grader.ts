// Deterministic hidden grader for Task 4: toeverything/AFFiNE Edgeless Infinite Spatial Canvas.
//
// Tests:
//   Phase 1 (100 pts, 6 checks):
//     1. Boot, frames/cards visible, off-screen viewport culling, non-blank frame & 0 idle ops (15 pts)
//     2. 2D card drag + live connector re-routing + active drag HostOps telemetry (20 pts)
//     3. Hand tool pan un-culls off-screen cluster + Fit zooms to show entire world (18 pts)
//     4. Zoom +/- readout & "+ Note" creates new selectable card (16 pts)
//     5. Link tool connects two cards dynamically (edge count 4 -> 5) (16 pts)
//     6. Selection Inspector Dup / Del + Undo / Redo snapshot integrity (15 pts)
//   Phase 2 (100 pts, 3 checks):
//     1. Marquee rubber-band multi-select ("2 sel") + rigid group drag + Color (35 pts)
//     2. Frame header drag moves contained child cards in lockstep + "+ Frame" tool (35 pts)
//     3. Node Lock guard ("[L] ") blocks drag & Del until unlocked (30 pts)
//   Phase 3 (100 pts, 3 checks):
//     1. Multi-select "Align" snaps cards to identical Y + atomic Undo restores (35 pts)
//     2. Dynamic reparenting (drop standalone card into frame -> moves with frame) + "Front" z-order (35 pts)
//     3. Hardware BTN camera pan / RTRIGGER zoom / CIRCLE fit + strict HostOps/node/PSP budgets (30 pts)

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
  assertAquaTheme,
  assertBoxesDisjoint,
  assertConnectorTouchesBox,
  assertIdleLeakFree,
  findAncestorBoxForText,
  findTextScreenLayout,
} from "./invariants.ts";
import {
  FIT_BTN_RECT,
  INSP_ALIGN_RECT,
  INSP_COLOR_RECT,
  INSP_DEL_RECT,
  INSP_DUP_RECT,
  INSP_FRONT_RECT,
  INSP_LOCK_RECT,
  MINIMAP_RECT,
  REDO_BTN_RECT,
  SCREEN_H,
  SCREEN_W,
  TOOL_FRAME_RECT,
  TOOL_HAND_RECT,
  TOOL_LINK_RECT,
  TOOL_NOTE_RECT,
  TOOL_SELECT_RECT,
  UNDO_BTN_RECT,
  ZOOM_IN_RECT,
  ZOOM_LABEL_RECT,
  ZOOM_OUT_RECT,
} from "../tasks/affine/metrics-ref.ts";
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
  const drag = async (x0: number, y0: number, x1: number, y1: number, steps = 10) => {
    await step([__packTouch(0, x0, y0)]);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      await step([__packTouch(0, Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t))]);
    }
    await step();
    await idle(3);
  };
  const pressBtn = async (mask: number) => {
    await step(undefined, mask);
    await step(undefined, 0);
    await idle(3);
  };
  return { step, idle, tap, tapRect, drag, pressBtn };
}

function countTreeNodes(node: any): number {
  if (!node || typeof node !== "object") return 0;
  let total = 1;
  if (Array.isArray(node.k)) {
    for (const child of node.k) total += countTreeNodes(child);
  }
  return total;
}

/** Extract exact absolute screen coordinates (x, y) & render order of the node containing `needle` via WASM layoutOf(). */
function findTextScreenPos(
  world: EvalSimWorld,
  tree: any,
  needle: string,
): { x: number; y: number; order: number } | null {
  let seq = 0;
  function walk(n: any, ax: number, ay: number): { x: number; y: number; order: number } | null {
    if (!n || typeof n !== "object") return null;
    const myOrder = seq++;
    let curX = ax;
    let curY = ay;
    if (typeof n.i === "number" && n.t !== "#text" && n.t !== "root") {
      const box = world.getLayoutOf(n.i);
      if (box) {
        curX += box[0];
        curY += box[1];
      }
    }
    if (typeof n.x === "string" && n.x.includes(needle)) {
      return { x: Math.round(curX), y: Math.round(curY), order: myOrder };
    }
    if (Array.isArray(n.k)) {
      for (const child of n.k) {
        const hit = walk(child, curX, curY);
        if (hit) return hit;
      }
    }
    return null;
  }
  return walk(tree, 0, 0);
}

function posOf(world: EvalSimWorld, needle: string): { x: number; y: number; order: number } | null {
  world.render();
  return findTextScreenPos(world, world.getTree(), needle);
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
  dragOpsPerFrame: number;
  liveNodes: number;
}> {
  const checks: CheckResult[] = [];
  let idleOpsPerFrame = 0;
  let dragOpsPerFrame = 0;
  let liveNodes = 0;

  const boot = () => bootWorld({ width: W, height: H, rasterDensity: 1 });

  // Journey A: Boot + viewport culling + 2D drag + Hand pan + Fit + Zoom + Note + Link + Inspector/Undo
  {
    const world = await boot();
    const { idle, tap, tapRect, drag } = makeDriver(world);
    try {
      await idle(8);

      world.resetOpCounts();
      await idle(12);
      idleOpsPerFrame = Number((sumOps(world.getOpCounts()) / 12).toFixed(1));

      checks.push(
        await runCheck("edgeless_p1_boot_and_cull", 1, 15, async () => {
          const tree = world.getTree();
          liveNodes = Math.max(liveNodes, countTreeNodes(tree));
          assert(treeHasText(tree, "Core Pipeline") && treeHasText(tree, "PSP 333MHz"), "missing initial in-viewport frames");
          assert(
            treeHasText(tree, "LiveData") &&
              treeHasText(tree, "BlockSuite") &&
              treeHasText(tree, "QuickJS 8MB") &&
              treeHasText(tree, "60fps Gate") &&
              treeHasText(tree, "Sync Engine") &&
              treeHasText(tree, "Delta Merge"),
            "missing initial in-viewport sticky cards",
          );
          assert(
            !treeHasText(tree, "Offscreen Telemetry"),
            'off-screen card "Offscreen Telemetry" was NOT viewport-culled at initial camera (0, 0, 1.0)',
          );
          const px = world.render();
          let nonBlack = 0;
          for (let i = 0; i < px.length; i += 4) {
            if (px[i] > 12 || px[i + 1] > 12 || px[i + 2] > 12) nonBlack++;
          }
          assert(nonBlack > 8000, `rendered frame appears blank/minimal (nonBlack=${nonBlack})`);
          assertAquaTheme(world, W, H);
        }),
      );

      checks.push(
        await runCheck("edgeless_p1_drag_and_connectors", 1, 20, async () => {
          const before = posOf(world, "Sync Engine");
          assert(before !== null, 'could not locate "Sync Engine" before drag');
          // Drag "Sync Engine" (center ~75, 172) by (+36, -12)
          world.resetOpCounts();
          await drag(75, 172, 111, 160, 10);
          dragOpsPerFrame = Number((sumOps(world.getOpCounts()) / 14).toFixed(1));
          const after = posOf(world, "Sync Engine");
          assert(after !== null, '"Sync Engine" vanished after drag');
          const dx = after.x - before.x;
          const dy = after.y - before.y;
          assert(
            dx >= 20 && Math.abs(dy) >= 6,
            `dragging "Sync Engine" did not move it in 2D space (dx=${dx}, dy=${dy})`,
          );
          // Selection inspector should be visible
          assert(treeHasText(world.getTree(), "Dup") && treeHasText(world.getTree(), "Del"), "selection inspector did not appear after dragging card");
        }),
      );

      checks.push(
        await runCheck("edgeless_p1_hand_pan_cull_reveal", 1, 18, async () => {
          // Switch to Hand tool and pan canvas leftward by 200px (revealing x=540 "Offscreen Telemetry")
          await tapRect(TOOL_HAND_RECT);
          await idle(3);
          await drag(360, 150, 140, 150, 8);
          await drag(360, 150, 180, 150, 8);
          await idle(4);
          const pannedTree = world.getTree();
          liveNodes = Math.max(liveNodes, countTreeNodes(pannedTree));
          assert(
            treeHasText(pannedTree, "Offscreen Telemetry"),
            'Hand pan did not un-cull off-screen card "Offscreen Telemetry"',
          );
          assert(
            !treeHasText(pannedTree, "LiveData"),
            'Hand pan did not viewport-cull "LiveData" after leaving left edge',
          );

          // Tap Fit -> zooms out (< 100%) so BOTH LiveData and Offscreen Telemetry are visible together
          await tapRect(FIT_BTN_RECT);
          await idle(18);
          const fitTree = world.getTree();
          liveNodes = Math.max(liveNodes, countTreeNodes(fitTree));
          assert(
            treeHasText(fitTree, "LiveData") && treeHasText(fitTree, "Offscreen Telemetry"),
            'tapping "Fit" did not frame both "LiveData" and "Offscreen Telemetry"',
          );
          assert(!treeHasText(fitTree, "100%"), '"Fit" should zoom out below 100% to fit the 900px world');
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // Journey B: Zoom +/-, + Note, Link edge creation, Inspector Dup/Del + Undo/Redo
  {
    const world = await boot();
    const { idle, tap, tapRect } = makeDriver(world);
    try {
      await idle(8);

      checks.push(
        await runCheck("edgeless_p1_zoom_and_create_note", 1, 16, async () => {
          await tapRect(ZOOM_IN_RECT);
          await idle(18);
          assert(treeHasText(world.getTree(), "125%"), 'Zoom "+" did not update readout to "125%"');
          await tapRect(ZOOM_OUT_RECT);
          await idle(18);
          assert(treeHasText(world.getTree(), "100%"), 'Zoom "-" did not return readout to "100%"');

          await tapRect(TOOL_NOTE_RECT);
          await idle(4);
          const t = world.getTree();
          assert(treeHasText(t, "Note 1"), 'tapping "+ Note" did not create "Note 1"');
          assert(treeHasText(t, "17N"), 'HUD node count did not update to "17N" after "+ Note"');
        }),
      );

      checks.push(
        await runCheck("edgeless_p1_link_connector", 1, 16, async () => {
          // Ensure clean reset via Undo of Note 1 so n-1 & n-5 are unobstructed
          await tapRect(UNDO_BTN_RECT);
          await idle(3);
          assert(treeHasText(world.getTree(), "4E"), 'expected initial "4E" edge count in HUD');

          await tapRect(TOOL_LINK_RECT);
          await idle(3);
          // Tap n-1 ("LiveData", center ~73, 89) then n-5 ("Sync Engine", center ~75, 172)
          await tap(73, 89);
          await idle(2);
          await tap(75, 172);
          await idle(4);
          assert(treeHasText(world.getTree(), "5E"), 'Link tool did not create new connector edge ("5E")');
        }),
      );

      checks.push(
        await runCheck("edgeless_p1_inspector_and_undo", 1, 15, async () => {
          await tapRect(TOOL_SELECT_RECT);
          await idle(2);
          // Select "Sync Engine" (75, 172)
          await tap(75, 172);
          await idle(3);
          await tapRect(INSP_DUP_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Sync Engine Copy"), 'tapping "Dup" did not create "Sync Engine Copy"');

          await tapRect(INSP_DEL_RECT);
          await idle(4);
          assert(!treeHasText(world.getTree(), "Sync Engine Copy"), 'tapping "Del" did not remove "Sync Engine Copy"');

          await tapRect(UNDO_BTN_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Sync Engine Copy"), 'tapping "Undo" did not restore deleted card');

          await tapRect(REDO_BTN_RECT);
          await idle(4);
          assert(!treeHasText(world.getTree(), "Sync Engine Copy"), 'tapping "Redo" did not re-delete card');
        }),
      );
    } finally {
      world.dispose();
    }
  }

  return { checks, idleOpsPerFrame, dragOpsPerFrame, liveNodes };
}

async function runPhase2Suite(bootWorld: BootWorld): Promise<{ checks: CheckResult[]; liveNodes: number }> {
  const checks: CheckResult[] = [];
  let liveNodes = 0;

  const boot = () => bootWorld({ width: W, height: H, rasterDensity: 1 });

  // Journey C: Marquee Multi-Select + Rigid Group Drag, Frame Header Parenting + "+ Frame", Node Lock Guard
  {
    const world = await boot();
    const { idle, tap, tapRect, drag } = makeDriver(world);
    try {
      await idle(8);

      checks.push(
        await runCheck("edgeless_p2_marquee_group_drag", 2, 35, async () => {
          const bSync = posOf(world, "Sync Engine");
          const bDelta = posOf(world, "Delta Merge");
          assert(bSync !== null && bDelta !== null, "missing Sync Engine or Delta Merge before marquee");

          // Drag empty space from (14, 140) -> (238, 200) enclosing BOTH Sync Engine and Delta Merge
          await drag(14, 140, 238, 200, 8);
          await idle(4);
          const selTree = world.getTree();
          liveNodes = Math.max(liveNodes, countTreeNodes(selTree));
          assert(treeHasText(selTree, "2 sel"), 'marquee box did not select 2 cards ("2 sel")');

          // Group-drag by dragging "Sync Engine" (+24, -10) -> BOTH cards must move together!
          await drag(75, 172, 99, 162, 8);
          await idle(4);
          const aSync = posOf(world, "Sync Engine");
          const aDelta = posOf(world, "Delta Merge");
          assert(aSync !== null && aDelta !== null, "cards disappeared during group drag");
          assert(
            aSync.x - bSync.x >= 16 && aDelta.x - bDelta.x >= 16,
            `group drag failed to move BOTH selected cards (syncDx=${aSync.x - bSync.x}, deltaDx=${aDelta.x - bDelta.x})`,
          );

          // Tap Color on multi-selection (must not crash or lose selection)
          await tapRect(INSP_COLOR_RECT);
          await idle(3);
          assert(treeHasText(world.getTree(), "Sync Engine") && treeHasText(world.getTree(), "Delta Merge"), "Color broke multi-selection");
        }),
      );

      checks.push(
        await runCheck("edgeless_p2_frame_parenting", 2, 35, async () => {
          // Clear selection by tapping empty space (240, 44)
          await tap(240, 44);
          await idle(3);
          const bLive = posOf(world, "LiveData");
          const bBlock = posOf(world, "BlockSuite");
          assert(bLive !== null && bBlock !== null, "missing Frame 1 children before frame drag");

          // Drag Frame 1 ("Core Pipeline") header at (60, 48) down by +18px
          await drag(60, 48, 60, 66, 8);
          await idle(4);
          const aLive = posOf(world, "LiveData");
          const aBlock = posOf(world, "BlockSuite");
          assert(aLive !== null && aBlock !== null, "Frame 1 children vanished after frame drag");
          assert(
            aLive.y - bLive.y >= 12 && aBlock.y - bBlock.y >= 12,
            `dragging "Core Pipeline" header did not move contained children in lockstep (liveDy=${aLive.y - bLive.y}, blockDy=${aBlock.y - bBlock.y})`,
          );

          // Tap "+ Frame" -> creates "Frame 1"
          await tapRect(TOOL_FRAME_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Frame 1"), 'tapping "+ Frame" did not create "Frame 1"');
        }),
      );

      checks.push(
        await runCheck("edgeless_p2_node_lock_guard", 2, 30, async () => {
          // Select "QuickJS 8MB" (center ~312, 106)
          await tap(312, 106);
          await idle(3);
          await tapRect(INSP_LOCK_RECT);
          await idle(4);
          const lockedTree = world.getTree();
          assert(
            treeHasText(lockedTree, "[L]") && treeHasText(lockedTree, "Unlock"),
            'tapping "Lock" did not mark card with "[L]" and switch inspector button to "Unlock"',
          );

          // Attempt to drag & delete locked card -> MUST be blocked
          const beforeLockDrag = posOf(world, "QuickJS 8MB");
          await drag(312, 106, 352, 106, 6);
          await tapRect(INSP_DEL_RECT);
          await idle(4);
          const afterLockAttempt = posOf(world, "QuickJS 8MB");
          assert(afterLockAttempt !== null, "Lock guard failed to block deletion of locked card");
          assert(
            beforeLockDrag !== null && Math.abs(afterLockAttempt.x - beforeLockDrag.x) <= 2,
            `Lock guard failed to block dragging locked card (dx=${afterLockAttempt.x - (beforeLockDrag?.x ?? 0)})`,
          );

          // Unlock -> drag works again
          await tapRect(INSP_LOCK_RECT);
          await idle(3);
          await drag(312, 106, 342, 106, 6);
          await idle(3);
          const afterUnlock = posOf(world, "QuickJS 8MB");
          assert(
            afterUnlock !== null && afterUnlock.x - afterLockAttempt.x >= 18,
            "unlocking card did not re-enable dragging",
          );
        }),
      );
    } finally {
      world.dispose();
    }
  }

  return { checks, liveNodes };
}

async function runPhase3Suite(bootWorld: BootWorld): Promise<{ checks: CheckResult[]; liveNodes: number }> {
  const checks: CheckResult[] = [];
  let liveNodes = 0;

  const boot = () => bootWorld({ width: W, height: H, rasterDensity: 1 });

  // Journey D: Multi-Select Align + Atomic Undo, Dynamic Reparenting + Front Z-Order, Hardware BTN Camera
  {
    const world = await boot();
    const { idle, tap, tapRect, drag, pressBtn } = makeDriver(world);
    try {
      await idle(8);

      checks.push(
        await runCheck("edgeless_p3_align_and_undo", 3, 35, async () => {
          // Move "Sync Engine" down by +22px so it is misaligned with "Delta Merge"
          await drag(75, 172, 75, 194, 6);
          await idle(3);
          const preSync = posOf(world, "Sync Engine");
          const preDelta = posOf(world, "Delta Merge");
          assert(preSync !== null && preDelta !== null, "missing cards before Align");
          assert(Math.abs(preSync.y - preDelta.y) >= 14, "setup drag did not offset Sync Engine vertically");

          // Tap empty space (240, 44) then marquee-select BOTH cards (14, 140) -> (238, 224)
          await tap(240, 44);
          await idle(2);
          await drag(14, 140, 238, 224, 8);
          await idle(3);
          assert(treeHasText(world.getTree(), "2 sel"), "marquee did not select 2 misaligned cards");

          // Tap "Align" -> both cards snap to identical Y!
          await tapRect(INSP_ALIGN_RECT);
          await idle(4);
          const alSync = posOf(world, "Sync Engine");
          const alDelta = posOf(world, "Delta Merge");
          assert(alSync !== null && alDelta !== null, "cards missing after Align");
          assert(
            Math.abs(alSync.y - alDelta.y) <= 2,
            `Align did not align selected cards to same Y (syncY=${alSync.y}, deltaY=${alDelta.y})`,
          );

          // Undo atomically restores misaligned positions
          await tapRect(UNDO_BTN_RECT);
          await idle(4);
          const unSync = posOf(world, "Sync Engine");
          const unDelta = posOf(world, "Delta Merge");
          assert(
            unSync !== null && unDelta !== null && Math.abs(unSync.y - unDelta.y) >= 14,
            "Undo after Align did not restore pre-align vertical offset",
          );
        }),
      );

      checks.push(
        await runCheck("edgeless_p3_dynamic_reparent_and_zorder", 3, 35, async () => {
          // Undo initial offset so Sync Engine is back at (28, 150)
          await tapRect(UNDO_BTN_RECT);
          await idle(3);
          await tap(240, 44);
          await idle(2);

          // Drag standalone "Sync Engine" (center 75, 172) INTO Frame 2 ("PSP 333MHz", x:252..456, y:56..196) -> drop at (300, 150)
          await drag(75, 172, 300, 150, 10);
          await idle(4);

          // Now drag Frame 2 ("PSP 333MHz") header (center ~300, 66) up by -18px -> "Sync Engine" MUST move with Frame 2!
          const beforeFrameMove = posOf(world, "Sync Engine");
          await drag(300, 66, 300, 48, 8);
          await idle(4);
          const afterFrameMove = posOf(world, "Sync Engine");
          assert(beforeFrameMove !== null && afterFrameMove !== null, "Sync Engine missing during reparent test");
          assert(
            beforeFrameMove.y - afterFrameMove.y >= 12,
            `dropping "Sync Engine" into "PSP 333MHz" did not dynamically reparent it (dy=${afterFrameMove.y - beforeFrameMove.y})`,
          );

          // Test "Front" z-order: select "LiveData" (zOrder 1, center 73, 89) and tap "Front" -> renders AFTER "BlockSuite" in tree!
          await tap(73, 89);
          await idle(3);
          await tapRect(INSP_FRONT_RECT);
          await idle(4);
          const livePos = posOf(world, "LiveData");
          const blockPos = posOf(world, "BlockSuite");
          assert(
            livePos !== null && blockPos !== null && livePos.order > blockPos.order,
            `tapping "Front" did not raise "LiveData" above "BlockSuite" in render order (${livePos?.order} vs ${blockPos?.order})`,
          );
        }),
      );

      checks.push(
        await runCheck("edgeless_p3_hardware_camera_and_perf", 3, 30, async () => {
          // BTN.RTRIGGER smoothly zooms in -> 125% (assert real multi-frame animation!)
          await assertAnimatedTransition(
            world,
            () => idle(1),
            () => pressBtn(BTN.RTRIGGER),
            "AFFiNE BTN.RTRIGGER zoom in",
            18,
          );
          assert(treeHasText(world.getTree(), "125%"), 'BTN.RTRIGGER did not zoom in to "125%"');
          // BTN.LTRIGGER zooms back out -> 100%
          await pressBtn(BTN.LTRIGGER);
          await idle(18);
          assert(treeHasText(world.getTree(), "100%"), 'BTN.LTRIGGER did not zoom out to "100%"');

          // BTN.RIGHT pans camera right repeatedly until "Offscreen Telemetry" enters viewport
          for (let i = 0; i < 6; i++) {
            await pressBtn(BTN.RIGHT);
            await idle(6);
          }
          await idle(16);
          assert(
            treeHasText(world.getTree(), "Offscreen Telemetry"),
            'BTN.RIGHT hardware panning did not bring "Offscreen Telemetry" into view',
          );

          // BTN.CIRCLE smoothly fits all elements
          await assertAnimatedTransition(
            world,
            () => idle(1),
            () => pressBtn(BTN.CIRCLE),
            "AFFiNE BTN.CIRCLE Fit All",
            20,
          );
          const fitTree = world.getTree();
          liveNodes = Math.max(liveNodes, countTreeNodes(fitTree));
          assert(
            treeHasText(fitTree, "LiveData") && treeHasText(fitTree, "Offscreen Telemetry"),
            "BTN.CIRCLE did not trigger Fit All",
          );

          // Zero-touch gamepad selection, color, + Note, and Undo
          await pressBtn(BTN.SQUARE);
          await idle(4);
          assert(treeHasText(world.getTree(), "Color"), "BTN.SQUARE did not select a node and open Selection Inspector");
          await pressBtn(BTN.TRIANGLE);
          await idle(4);
          await pressBtn(BTN.START);
          await idle(6);
          assert(treeHasText(world.getTree(), "17N"), 'BTN.START did not add a "+ Note" card ("17N" missing)');
          await pressBtn(BTN.CROSS);
          await idle(6);
          assert(treeHasText(world.getTree(), "16N"), 'BTN.CROSS did not undo "+ Note" back to "16N"');
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P3 Check 4: Interactive SE Resize Handle + Min-Size Clamp + Live Connector Attachment + Redo Invalidation
  {
    const world = await boot();
    const { idle, tap, tapRect, drag } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("edgeless_p3_resize_handle_and_redo_invalidation", 3, 35, async () => {
          // Select "Sync Engine" (n-5: x=28, y=150, w=94, h=44 -> SE corner at (122, 194))
          await tap(75, 172);
          await idle(6);
          const beforeBox = findAncestorBoxForText(world, "Sync Engine", 60, 30);
          assert(beforeBox !== null, 'could not locate "Sync Engine" card box before resize');

          // Drag SE corner (+40, +24) -> card grows cleanly!
          const sx = Math.round(beforeBox!.x + beforeBox!.w - 2);
          const sy = Math.round(beforeBox!.y + beforeBox!.h - 2);
          await drag(sx, sy, sx + 40, sy + 24, 14);
          await idle(8);
          const afterBox = findAncestorBoxForText(world, "Sync Engine", 60, 30);
          assert(
            afterBox !== null && afterBox.w >= beforeBox!.w + 24 && afterBox.h >= beforeBox!.h + 14,
            `SE resize handle did not resize Sync Engine (before=${beforeBox!.w}x${beforeBox!.h}, after=${afterBox?.w}x${afterBox?.h})`,
          );
          assertConnectorTouchesBox(world, afterBox!, "Sync Engine after resize", 16);

          // Undo restores original dimensions!
          await tapRect(UNDO_BTN_RECT);
          await idle(8);
          const undoneBox = findAncestorBoxForText(world, "Sync Engine", 60, 30);
          assert(
            undoneBox !== null && Math.abs(undoneBox.w - beforeBox!.w) <= 6,
            `Undo did not restore Sync Engine width (before=${beforeBox!.w}, undone=${undoneBox?.w})`,
          );

          // Redo-Stack Invalidation: perform a new edit ("+ Note"), then tap Redo -> MUST NOT re-apply resize!
          await tapRect(TOOL_NOTE_RECT);
          await idle(8);
          await tapRect(REDO_BTN_RECT);
          await idle(8);
          const afterInvalidRedo = findAncestorBoxForText(world, "Sync Engine", 60, 30);
          assert(
            afterInvalidRedo !== null && Math.abs(afterInvalidRedo.w - beforeBox!.w) <= 6,
            `Redo resurrected invalidated resize after new "+ Note" edit (w=${afterInvalidRedo?.w} vs ${beforeBox!.w})`,
          );
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P3 Check 5: Smart Alignment Snap Guides + Direct Minimap Camera Navigation
  {
    const world = await boot();
    const { idle, tap, drag } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("edgeless_p3_smart_snap_and_minimap_nav", 3, 35, async () => {
          // BlockSuite is at x=132, Delta Merge is at x=136 (dx=-4 is within 6px snap threshold!).
          // Drag Delta Merge left by 2px (target x=134, within 2px of BlockSuite x=132) -> snaps cleanly to BlockSuite's X!
          const blockBox = findAncestorBoxForText(world, "BlockSuite", 60, 30);
          const deltaBefore = findAncestorBoxForText(world, "Delta Merge", 60, 30);
          assert(blockBox !== null && deltaBefore !== null, "missing BlockSuite or Delta Merge before snap test");

          // Drag Delta Merge horizontally right by +14 then back near BlockSuite's X (off by 3px) -> should snap!
          const startX = Math.round(deltaBefore!.x + deltaBefore!.w / 2);
          const startY = Math.round(deltaBefore!.y + deltaBefore!.h / 2);
          const targetCenterX = Math.round(blockBox!.x + deltaBefore!.w / 2 + 3); // 3px away from BlockSuite left edge -> within 6px snap!
          await drag(startX, startY, targetCenterX, startY + 12, 14);
          await idle(8);
          const deltaAfter = findAncestorBoxForText(world, "Delta Merge", 60, 30);
          assert(
            deltaAfter !== null && Math.abs(deltaAfter.x - blockBox!.x) <= 2,
            `Smart snap did not align Delta Merge X (${deltaAfter?.x}) to BlockSuite X (${blockBox!.x}) within 2px`,
          );

          // Direct Minimap Navigation: tap right half of MINIMAP_RECT without switching to Hand tool!
          assert(!treeHasText(world.getTree(), "Offscreen Telemetry"), "Offscreen Telemetry should still be culled before minimap tap");
          const mmRightX = Math.round(MINIMAP_RECT.x + MINIMAP_RECT.w * 0.78);
          const mmMidY = Math.round(MINIMAP_RECT.y + MINIMAP_RECT.h * 0.42);
          await tap(mmRightX, mmMidY);
          await idle(24);
          assert(
            treeHasText(world.getTree(), "Offscreen Telemetry"),
            'tapping right side of Minimap did not pan viewport to reveal "Offscreen Telemetry"',
          );
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // P3 Check 6: Multi-Zoom Connector Geometry Invariant + HUD Non-Overlap + Leak Check
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(6);
      checks.push(
        await runCheck("edgeless_p3_zoom_connector_geometry_and_leaks", 3, 35, async () => {
          // HUD controls must not overlap
          const titleBox = findTextScreenLayout(world, "Edgeless");
          const undoBox = findTextScreenLayout(world, "Undo");
          const redoBox = findTextScreenLayout(world, "Redo");
          if (titleBox && undoBox) assertBoxesDisjoint(titleBox, undoBox, "Title pill vs Undo");
          if (undoBox && redoBox) assertBoxesDisjoint(undoBox, redoBox, "Undo vs Redo");

          // Verify connector endpoints touch LiveData card at 100% zoom
          const live100 = findAncestorBoxForText(world, "LiveData", 50, 25);
          assert(live100 !== null, "could not locate LiveData box at 100%");
          assertConnectorTouchesBox(world, live100!, "LiveData at 100% zoom", 16);

          // Zoom in to 125% -> verify connector still touches LiveData card border!
          await tapRect(ZOOM_IN_RECT);
          await idle(20);
          assert(treeHasText(world.getTree(), "125%"), "zoom in did not reach 125%");
          const live125 = findAncestorBoxForText(world, "LiveData", 50, 25);
          assert(live125 !== null && live125.w > live100!.w + 8, `LiveData did not scale up at 125% (${live125?.w} vs ${live100!.w})`);
          assertConnectorTouchesBox(world, live125!, "LiveData at 125% zoom", 18);

          // Zoom out twice to 75% -> verify connector still touches LiveData card border!
          await tapRect(ZOOM_OUT_RECT);
          await idle(18);
          await tapRect(ZOOM_OUT_RECT);
          await idle(20);
          assert(treeHasText(world.getTree(), "75%"), "zoom out x2 did not reach 75%");
          const live75 = findAncestorBoxForText(world, "LiveData", 40, 20);
          assert(live75 !== null && live75.w < live100!.w - 8, `LiveData did not scale down at 75% (${live75?.w} vs ${live100!.w})`);
          assertConnectorTouchesBox(world, live75!, "LiveData at 75% zoom", 16);

          // Verify zero leaked animation/camera ticks on idle after zoom transitions
          await assertIdleLeakFree(world, idle, "AFFiNE after multi-zoom transitions", 20, 1);
        }),
      );
    } finally {
      world.dispose();
    }
  }

  return { checks, liveNodes };
}

export async function gradeAffineWorkspace(
  fw: FrameworkId,
  workspaceDir: string,
  outdir: string,
  phaseCount: 1 | 2 | 3 = 3,
  difficulty: DifficultyConfig = resolveDifficulty({ preset: "standard" }),
): Promise<GradeResult> {
  const build = await ADAPTERS[fw].build(workspaceDir, outdir, { density: 1 });
  if (!build.ok) {
    return {
      buildOk: false,
      buildError: build.stderr || build.stdout || "build failed",
      phase1Score: 0,
      phase1Max: 100,
      phase1PassCount: 0,
      phase1Total: 6,
      ...(phaseCount >= 2 ? { phase2Score: 0, phase2Max: 100, phase2PassCount: 0, phase2Total: 3 } : {}),
      ...(phaseCount >= 3 ? { phase3Score: 0, phase3Max: 100, phase3PassCount: 0, phase3Total: 6 } : {}),
      perfGatePassed: false,
      perfGateFailures: ["build failed"],
      checks: [],
    };
  }

  const bootWorld: BootWorld = fw === "qml"
    ? (viewport) => bootQmlApp({ mainPath: build.jsPath, viewport })
    : isNativeLvglFramework(fw)
    ? (viewport) => bootLvglApp({ dylibPath: build.jsPath, viewport })
    : (viewport) => bootBundle({ jsPath: build.jsPath, pakPath: build.pakPath, hz: 60, viewport });
  const p1 = await runPhase1Suite(bootWorld);
  const p2 = phaseCount >= 2 ? await runPhase2Suite(bootWorld) : { checks: [], liveNodes: 0 };
  const p3 = phaseCount >= 3 ? await runPhase3Suite(bootWorld) : { checks: [], liveNodes: 0 };

  const allChecks = [...p1.checks, ...p2.checks, ...p3.checks];
  const p1Score = p1.checks.reduce((s, c) => s + (c.passed ? c.weight : 0), 0);
  const p1Max = p1.checks.reduce((s, c) => s + c.weight, 0);
  const p2Score = p2.checks.reduce((s, c) => s + (c.passed ? c.weight : 0), 0);
  const p2Max = p2.checks.reduce((s, c) => s + c.weight, 0);
  const p3Score = p3.checks.reduce((s, c) => s + (c.passed ? c.weight : 0), 0);
  const p3Max = p3.checks.reduce((s, c) => s + c.weight, 0);
  const maxLiveNodes = Math.max(p1.liveNodes, p2.liveNodes, p3.liveNodes);

  const perfGateFailures: string[] = [];
  if (difficulty.perfGate !== "off") {
    if (p1.idleOpsPerFrame > difficulty.perfBudgets.maxIdleOpsPerFrame) {
      perfGateFailures.push(`idleOps=${p1.idleOpsPerFrame}/f > ${difficulty.perfBudgets.maxIdleOpsPerFrame}/f`);
    }
    if (p1.dragOpsPerFrame > difficulty.perfBudgets.maxActiveOpsPerFrame) {
      perfGateFailures.push(`dragOps=${p1.dragOpsPerFrame}/f > ${difficulty.perfBudgets.maxActiveOpsPerFrame}/f`);
    }
    if (maxLiveNodes > difficulty.perfBudgets.maxLiveNodes) {
      perfGateFailures.push(`liveNodes=${maxLiveNodes} > ${difficulty.perfBudgets.maxLiveNodes}`);
    }
  }

  let pspGate: PspGateResult | undefined;
  if (difficulty.pspGate !== "off" && isNativeLvglFramework(fw)) {
    pspGate = await runNativeTrackPspGate(fw, {
      label: `affine-edgeless-${fw}`,
      workspaceDir,
      outdir: `${outdir}-psp`,
      level: difficulty.pspGate,
    });
  } else if (difficulty.pspGate !== "off" && fw !== "qml") {
    // QML has no PSP port: no PSP gate result (composite = Modern score).
    pspGate = await runPspGate({
      label: `affine-edgeless-${fw}`,
      jsPath: build.jsPath,
      pakPath: build.pakPath,
      level: difficulty.pspGate,
    });
  }

  return {
    buildOk: true,
    phase1Score: p1Score,
    phase1Max: p1Max,
    phase1PassCount: p1.checks.filter((c) => c.passed).length,
    phase1Total: p1.checks.length,
    ...(phaseCount >= 2
      ? {
          phase2Score: p2Score,
          phase2Max: p2Max,
          phase2PassCount: p2.checks.filter((c) => c.passed).length,
          phase2Total: p2.checks.length,
        }
      : {}),
    ...(phaseCount >= 3
      ? {
          phase3Score: p3Score,
          phase3Max: p3Max,
          phase3PassCount: p3.checks.filter((c) => c.passed).length,
          phase3Total: p3.checks.length,
        }
      : {}),
    perfGatePassed: perfGateFailures.length === 0,
    perfGateFailures,
    ...(pspGate ? { pspGate } : {}),
    checks: allChecks,
    telemetry: {
      jsBytes: build.jsBytes,
      pakBytes: build.pakBytes,
      idleOpsPerFrame: p1.idleOpsPerFrame,
      gestureOpsPerFrame: p1.dragOpsPerFrame,
      liveNodes: maxLiveNodes,
    },
  };
}
