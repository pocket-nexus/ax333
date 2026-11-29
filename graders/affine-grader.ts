// Deterministic hidden grader for Task 4: toeverything/AFFiNE Brownfield Migration.
//
// Tests:
//   Phase 1 (100 pts, 6 checks):
//     1. Boot, sidebar docs, active Page blocks & non-blank frame (15 pts)
//     2. Page block ops: checklist toggle, + Block, Indent, Undo/Redo (18 pts)
//     3. Dual-mode Page <-> Edgeless bidirectional sync (+ Sticky appears in Page) (18 pts)
//     4. Edgeless spatial zoom (+/-), empty canvas pan, and card drag (17 pts)
//     5. Doc switch, sidebar collapse/expand, and BTN.DOWN hardware nav (16 pts)
//     6. Async local-first Sync ("Syncing" -> 0.25s -> "Synced") (16 pts)
//   Phase 2 (100 pts, 3 checks):
//     1. Workbench Split View open/cycle/close with bounded live nodes (35 pts)
//     2. Read-Only Lock guard blocks all mutations & unlocks cleanly (30 pts)
//     3. Favorites sidebar filter & Comment drawer + Add Comment (35 pts)
//   Phase 3 (100 pts, 3 checks):
//     1. CRDT Peer Merge ("Pull Peer") survives local Undo intact (35 pts)
//     2. Per-Doc View State isolation (Edgeless 125% vs Page 100%) (35 pts)
//     3. Same-Doc Page <-> Edgeless Live Split Cross-Sync + BTN.R nav (30 pts)
//   Plus strict HostOps/liveNodes perf gate & real Sony PSP 333MHz gate!

import { BTN } from "@pocketjs/framework/bench-sdk";
import { ADAPTERS, type FrameworkId } from "../adapters/registry.ts";
import { resolveDifficulty, type DifficultyConfig } from "../lib/difficulty.ts";
import { runPspGate, type PspGateResult } from "../lib/psp-gate.ts";
import { __packTouch, bootBundle, treeHasText, type EvalSimWorld } from "../lib/sim-runner.ts";
import {
  ADD_BLOCK_RECT,
  ADD_COMMENT_RECT,
  ADD_NOTE_RECT,
  BLOCK_ROW_RECT,
  COMMENT_BTN_RECT,
  DOC_ROW_RECT,
  EDGELESS_CANVAS_RECT,
  FAV_FILTER_RECT,
  INDENT_BTN_RECT,
  MODE_TOGGLE_RECT,
  NEW_DOC_BTN_RECT,
  PEER_SYNC_RECT,
  READONLY_BTN_RECT,
  REDO_BTN_RECT,
  SCREEN_H,
  SCREEN_W,
  SIDEBAR_TOGGLE_RECT,
  SPLIT_BTN_RECT,
  SPLIT_DOC_CYCLE_RECT,
  SPLIT_MODE_RECT,
  SYNC_BTN_RECT,
  UNDO_BTN_RECT,
  ZOOM_IN_RECT,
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
  const drag = async (x0: number, y0: number, x1: number, y1: number, steps = 8) => {
    await step([__packTouch(0, x0, y0)]);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      await step([__packTouch(0, Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t))]);
    }
    await step();
    await idle(2);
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

function collectTexts(node: any, out: string[] = []): string[] {
  if (!node || typeof node !== "object") return out;
  if (typeof node.x === "string" && node.x.length > 0) out.push(node.x);
  if (Array.isArray(node.k)) {
    for (const child of node.k) collectTexts(child, out);
  }
  return out;
}

function countOccurrences(tree: any, needle: string): number {
  const texts = collectTexts(tree);
  let n = 0;
  for (const t of texts) {
    if (t.includes(needle)) n += 1;
  }
  return n;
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

async function runPhase1Suite(jsPath: string, pakPath: string): Promise<{
  checks: CheckResult[];
  idleOpsPerFrame: number;
  panOpsPerFrame: number;
  liveNodes: number;
}> {
  const checks: CheckResult[] = [];
  let idleOpsPerFrame = 0;
  let panOpsPerFrame = 0;
  let liveNodes = 0;

  const boot = () =>
    bootBundle({
      jsPath,
      pakPath,
      hz: 60,
      viewport: { width: W, height: H, rasterDensity: 1 },
    });

  // Journey A: Boot, Page block ops, Dual-mode sync, Edgeless pan/zoom
  {
    const world = await boot();
    const { idle, tap, tapRect, drag } = makeDriver(world);
    try {
      await idle(8);

      world.resetOpCounts();
      await idle(12);
      idleOpsPerFrame = Number((sumOps(world.getOpCounts()) / 12).toFixed(1));

      checks.push(
        await runCheck("affine_p1_boot_and_docs", 1, 15, async () => {
          const tree = world.getTree();
          liveNodes = Math.max(liveNodes, countTreeNodes(tree));
          assert(treeHasText(tree, "Q4 Roadmap"), 'missing seeded doc "Q4 Roadmap"');
          assert(treeHasText(tree, "Arch RFC"), 'missing seeded doc "Arch RFC"');
          assert(treeHasText(tree, "Design Tokens"), 'missing seeded doc "Design Tokens"');
          assert(treeHasText(tree, "Q4 Launch Plan"), 'missing Page heading "Q4 Launch Plan"');
          assert(treeHasText(tree, "Ship PSP 60fps"), 'missing Page checklist "Ship PSP 60fps"');
          const px = world.render();
          let nonBlack = 0;
          for (let i = 0; i < px.length; i += 4) {
            if (px[i] > 10 || px[i + 1] > 10 || px[i + 2] > 10) nonBlack++;
          }
          assert(nonBlack > 4000, `rendered frame appears blank (nonBlack=${nonBlack})`);
        }),
      );

      checks.push(
        await runCheck("affine_p1_page_block_ops", 1, 18, async () => {
          // Row 1 is checklist "[ ] Ship PSP 60fps" -> tap left check zone to toggle to "[x] Ship PSP 60fps"
          const b1 = BLOCK_ROW_RECT(1);
          await tap(b1.x + 12, Math.round(b1.y + b1.h / 2));
          await idle(4);
          assert(
            treeHasText(world.getTree(), "[x] Ship PSP 60fps"),
            'tapping checklist left zone did not toggle "[ ] Ship PSP 60fps" -> "[x] Ship PSP 60fps"',
          );

          // Add new block
          await tapRect(ADD_BLOCK_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Draft task 1"), 'tapping "+ Block" did not append "Draft task 1"');

          // Undo removes "Draft task 1"
          await tapRect(UNDO_BTN_RECT);
          await idle(4);
          assert(!treeHasText(world.getTree(), "Draft task 1"), 'tapping "Undo" did not remove "Draft task 1"');

          // Redo brings "Draft task 1" back
          await tapRect(REDO_BTN_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Draft task 1"), 'tapping "Redo" did not restore "Draft task 1"');

          // Indent selected block (should not crash and stays rendered cleanly)
          await tapRect(INDENT_BTN_RECT);
          await idle(3);
          assert(treeHasText(world.getTree(), "Draft task 1"), "indenting selected block dropped it from tree");
        }),
      );

      checks.push(
        await runCheck("affine_p1_dual_mode_sync", 1, 18, async () => {
          // Switch to Edgeless mode -> linked card for b-2 must reflect "[x] Ship PSP 60fps"
          await tapRect(MODE_TOGGLE_RECT);
          await idle(4);
          const edgeTree = world.getTree();
          liveNodes = Math.max(liveNodes, countTreeNodes(edgeTree));
          assert(treeHasText(edgeTree, "Edgeless"), 'mode button did not switch to "Edgeless"');
          assert(
            treeHasText(edgeTree, "[x] Ship PSP 60fps"),
            'Edgeless card did not reflect Page checklist toggle "[x] Ship PSP 60fps"',
          );
          assert(treeHasText(edgeTree, "100%"), 'Edgeless mode missing "100%" zoom indicator');

          // Add a sticky note in Edgeless -> must appear in Edgeless AND sync back to Page mode!
          await tapRect(ADD_NOTE_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Sticky Note 1"), 'tapping "+ Sticky" did not render "Sticky Note 1"');

          // Switch back to Page mode -> "Sticky Note 1" must appear in Page block list!
          await tapRect(MODE_TOGGLE_RECT);
          await idle(4);
          const pageTree = world.getTree();
          assert(treeHasText(pageTree, "Page"), 'second mode tap did not return to "Page"');
          assert(
            treeHasText(pageTree, "Sticky Note 1"),
            'Edgeless "+ Sticky" did not bidirectionally sync "Sticky Note 1" into Page blocks',
          );
        }),
      );

      checks.push(
        await runCheck("affine_p1_edgeless_pan_zoom", 1, 17, async () => {
          // Enter Edgeless mode
          await tapRect(MODE_TOGGLE_RECT);
          await idle(4);
          // Zoom in -> 125%
          await tapRect(ZOOM_IN_RECT);
          await idle(3);
          assert(treeHasText(world.getTree(), "125%"), 'zoom "+" did not update readout to "125%"');
          // Zoom out -> 100%
          await tapRect(ZOOM_OUT_RECT);
          await idle(3);
          assert(treeHasText(world.getTree(), "100%"), 'zoom "-" did not restore readout to "100%"');

          // Drag empty canvas region (bottom-right of canvas) to pan viewport smoothly
          const beforeHud = collectTexts(world.getTree()).find((t) => t.includes("100%")) ?? "";
          world.resetOpCounts();
          await drag(
            EDGELESS_CANVAS_RECT.x + EDGELESS_CANVAS_RECT.w - 40,
            EDGELESS_CANVAS_RECT.y + EDGELESS_CANVAS_RECT.h - 24,
            EDGELESS_CANVAS_RECT.x + EDGELESS_CANVAS_RECT.w - 100,
            EDGELESS_CANVAS_RECT.y + EDGELESS_CANVAS_RECT.h - 54,
            8,
          );
          panOpsPerFrame = Number((sumOps(world.getOpCounts()) / 12).toFixed(1));
          const afterHud = collectTexts(world.getTree()).find((t) => t.includes("100%")) ?? "";
          assert(
            afterHud !== beforeHud && !afterHud.includes("(0,0)"),
            `dragging empty Edgeless canvas did not pan viewport (before="${beforeHud}", after="${afterHud}")`,
          );
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // Journey B: Doc switching, sidebar collapse/expand, hardware buttons, async sync
  {
    const world = await boot();
    const { idle, tapRect, pressBtn } = makeDriver(world);
    try {
      await idle(8);

      checks.push(
        await runCheck("affine_p1_doc_switch_and_sidebar", 1, 16, async () => {
          // Tap second doc row ("Arch RFC")
          await tapRect(DOC_ROW_RECT(1));
          await idle(4);
          assert(treeHasText(world.getTree(), "CRDT Sync Layer"), 'switching to "Arch RFC" did not render "CRDT Sync Layer"');

          // Collapse sidebar
          await tapRect(SIDEBAR_TOGGLE_RECT);
          await idle(4);
          const collapsedTree = world.getTree();
          assert(!treeHasText(collapsedTree, "Design Tokens"), 'collapsing sidebar did not hide sidebar doc "Design Tokens"');
          assert(treeHasText(collapsedTree, "CRDT Sync Layer"), "collapsing sidebar broke main editor content");

          // Expand sidebar again
          await tapRect(SIDEBAR_TOGGLE_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Design Tokens"), 're-expanding sidebar did not restore "Design Tokens"');

          // Hardware BTN.DOWN switches from doc-2 ("Arch RFC") -> doc-3 ("Design Tokens" -> "Palette Ramp")
          await pressBtn(BTN.DOWN);
          await idle(4);
          assert(treeHasText(world.getTree(), "Palette Ramp"), 'BTN.DOWN did not switch active doc to "Design Tokens"');

          // "+ New Doc" creates "Untitled 1"
          await tapRect(NEW_DOC_BTN_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Untitled 1"), 'tapping "+ New Doc" did not create "Untitled 1"');
        }),
      );

      checks.push(
        await runCheck("affine_p1_async_sync", 1, 16, async () => {
          await tapRect(SYNC_BTN_RECT);
          await idle(3);
          assert(treeHasText(world.getTree(), "Syncing"), 'tapping Sync did not enter "Syncing" state');
          // Advance 0.35s (> 0.25s)
          await idle(22);
          assert(treeHasText(world.getTree(), "Synced"), 'Sync did not settle back to "Synced" after 0.25s');
          world.resetOpCounts();
          await idle(10);
          const postIdle = sumOps(world.getOpCounts()) / 10;
          idleOpsPerFrame = Math.max(idleOpsPerFrame, Number(postIdle.toFixed(1)));
        }),
      );
    } finally {
      world.dispose();
    }
  }

  return { checks, idleOpsPerFrame, panOpsPerFrame, liveNodes };
}

async function runPhase2Suite(jsPath: string, pakPath: string): Promise<{ checks: CheckResult[]; liveNodes: number }> {
  const checks: CheckResult[] = [];
  let liveNodes = 0;

  const boot = () =>
    bootBundle({
      jsPath,
      pakPath,
      hz: 60,
      viewport: { width: W, height: H, rasterDensity: 1 },
    });

  // Journey C: Split View, Read-Only Guard, Favorites Filter & Comment Drawer
  {
    const world = await boot();
    const { idle, tap, tapRect } = makeDriver(world);
    try {
      await idle(8);

      checks.push(
        await runCheck("affine_p2_split_pane", 2, 35, async () => {
          await tapRect(SPLIT_BTN_RECT);
          await idle(4);
          const splitTree = world.getTree();
          liveNodes = Math.max(liveNodes, countTreeNodes(splitTree));
          assert(treeHasText(splitTree, "Q4 Launch Plan"), "primary pane lost active doc content in split view");
          assert(treeHasText(splitTree, "CRDT Sync Layer"), 'split view did not render default secondary doc "Arch RFC" ("CRDT Sync Layer")');

          // Cycle secondary doc ("Arch RFC" -> "Design Tokens" -> "Palette Ramp")
          await tapRect(SPLIT_DOC_CYCLE_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Palette Ramp"), 'tapping secondary doc cycle did not switch split pane to "Design Tokens"');

          // Close split view -> secondary doc content disappears
          await tapRect(SPLIT_BTN_RECT);
          await idle(4);
          assert(!treeHasText(world.getTree(), "Palette Ramp"), "closing split view left secondary doc rendered");
        }),
      );

      checks.push(
        await runCheck("affine_p2_readonly_guard", 2, 30, async () => {
          await tapRect(READONLY_BTN_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Locked"), 'tapping ReadOnly toggle did not show "Locked"');

          // Attempt checklist toggle and + Block while locked -> MUST be blocked
          const b1 = BLOCK_ROW_RECT(1);
          await tap(b1.x + 12, Math.round(b1.y + b1.h / 2));
          await tapRect(ADD_BLOCK_RECT);
          await idle(4);
          const lockedTree = world.getTree();
          assert(!treeHasText(lockedTree, "[x] Ship PSP 60fps"), "Read-Only lock failed to block checklist toggle");
          assert(!treeHasText(lockedTree, "Draft task 1"), 'Read-Only lock failed to block "+ Block"');

          // Unlock -> edits work again
          await tapRect(READONLY_BTN_RECT);
          await idle(4);
          await tap(b1.x + 12, Math.round(b1.y + b1.h / 2));
          await idle(4);
          assert(treeHasText(world.getTree(), "[x] Ship PSP 60fps"), "unlocking Read-Only did not re-enable edits");
        }),
      );

      checks.push(
        await runCheck("affine_p2_comment_drawer_and_fav", 2, 35, async () => {
          // Toggle Favorites filter -> hides "Arch RFC" (favorite=false), keeps "Q4 Roadmap" and "Design Tokens"
          await tapRect(FAV_FILTER_RECT);
          await idle(4);
          const favTree = world.getTree();
          assert(treeHasText(favTree, "Favorites"), 'Favorites filter button did not switch label to "Favorites"');
          assert(!treeHasText(favTree, "Arch RFC"), 'Favorites filter did not hide non-favorite "Arch RFC"');
          assert(treeHasText(favTree, "Q4 Roadmap") && treeHasText(favTree, "Design Tokens"), "Favorites filter hid favorite docs");

          // Restore All Docs
          await tapRect(FAV_FILTER_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Arch RFC"), "restoring All Docs did not bring back Arch RFC");

          // Open Comment Drawer -> verify initial comment & add a second comment
          await tapRect(COMMENT_BTN_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Verify 8MB PSP cap"), 'Comment drawer did not display seeded comment "Verify 8MB PSP cap"');
          await tapRect(ADD_COMMENT_RECT);
          await idle(4);
          const afterCm = world.getTree();
          liveNodes = Math.max(liveNodes, countTreeNodes(afterCm));
          assert(treeHasText(afterCm, "Review note 1"), 'tapping "+ Comment" did not append "Review note 1"');
          assert(treeHasText(afterCm, "Note (2)") || treeHasText(afterCm, "(2)"), "Comment count badge did not increment to 2");
        }),
      );
    } finally {
      world.dispose();
    }
  }

  return { checks, liveNodes };
}

async function runPhase3Suite(jsPath: string, pakPath: string): Promise<{ checks: CheckResult[]; liveNodes: number }> {
  const checks: CheckResult[] = [];
  let liveNodes = 0;

  const boot = () =>
    bootBundle({
      jsPath,
      pakPath,
      hz: 60,
      viewport: { width: W, height: H, rasterDensity: 1 },
    });

  // Journey D: CRDT Peer Merge + Local Undo Isolation
  {
    const world = await boot();
    const { idle, tapRect } = makeDriver(world);
    try {
      await idle(8);
      checks.push(
        await runCheck("affine_p3_remote_crdt_merge", 3, 35, async () => {
          // Local edit first
          await tapRect(ADD_BLOCK_RECT);
          await idle(4);
          assert(treeHasText(world.getTree(), "Draft task 1"), "local + Block failed before peer sync");

          // Pull remote peer patch -> merges "Peer: Benchmark 333MHz"
          await tapRect(PEER_SYNC_RECT);
          await idle(4);
          const mergedTree = world.getTree();
          liveNodes = Math.max(liveNodes, countTreeNodes(mergedTree));
          assert(treeHasText(mergedTree, "Draft task 1"), "Pull Peer wiped local edit");
          assert(treeHasText(mergedTree, "Peer: Benchmark 333MHz"), 'Pull Peer did not merge "Peer: Benchmark 333MHz"');

          // Local Undo MUST revert "Draft task 1" while preserving remote "Peer: Benchmark 333MHz"!
          await tapRect(UNDO_BTN_RECT);
          await idle(4);
          const afterUndo = world.getTree();
          assert(!treeHasText(afterUndo, "Draft task 1"), "Undo did not revert local edit after peer merge");
          assert(
            treeHasText(afterUndo, "Peer: Benchmark 333MHz"),
            'Local Undo erroneously erased remote CRDT block "Peer: Benchmark 333MHz"',
          );
        }),
      );
    } finally {
      world.dispose();
    }
  }

  // Journey E: Per-Doc View State Isolation + Same-Doc Live Split Cross-Sync + BTN.R
  {
    const world = await boot();
    const { idle, tap, tapRect, pressBtn } = makeDriver(world);
    try {
      await idle(8);

      checks.push(
        await runCheck("affine_p3_workbench_tabs_isolation", 3, 35, async () => {
          // Put doc-1 ("Q4 Roadmap") into Edgeless at 125% zoom
          await tapRect(MODE_TOGGLE_RECT);
          await idle(3);
          await tapRect(ZOOM_IN_RECT);
          await idle(3);
          assert(treeHasText(world.getTree(), "Edgeless") && treeHasText(world.getTree(), "125%"), "doc-1 failed to set Edgeless 125%");

          // Switch to doc-2 ("Arch RFC") -> MUST remain in Page mode!
          await tapRect(DOC_ROW_RECT(1));
          await idle(4);
          const doc2Tree = world.getTree();
          assert(treeHasText(doc2Tree, "Page") && treeHasText(doc2Tree, "CRDT Sync Layer"), "doc-2 did not keep independent Page mode");

          // Switch back to doc-1 ("Q4 Roadmap") -> MUST restore Edgeless + 125% zoom!
          await tapRect(DOC_ROW_RECT(0));
          await idle(4);
          const restoredTree = world.getTree();
          assert(
            treeHasText(restoredTree, "Edgeless") && treeHasText(restoredTree, "125%"),
            "switching back to doc-1 did not preserve its per-doc Edgeless mode & 125% zoom",
          );
        }),
      );

      checks.push(
        await runCheck("affine_p3_split_live_cross_sync", 3, 30, async () => {
          // Put doc-1 back to Page mode
          await tapRect(MODE_TOGGLE_RECT);
          await idle(3);
          // Open Split view (starts on doc-2), cycle twice -> doc-3 -> doc-1 (same doc as left pane!)
          await tapRect(SPLIT_BTN_RECT);
          await idle(3);
          await tapRect(SPLIT_DOC_CYCLE_RECT);
          await idle(3);
          await tapRect(SPLIT_DOC_CYCLE_RECT);
          await idle(3);
          // Switch right split pane to Edgeless mode
          await tapRect(SPLIT_MODE_RECT);
          await idle(4);

          const beforeCross = world.getTree();
          liveNodes = Math.max(liveNodes, countTreeNodes(beforeCross));
          assert(
            countOccurrences(beforeCross, "[ ] Ship PSP 60fps") >= 2,
            `expected "[ ] Ship PSP 60fps" in BOTH left Page pane and right Edgeless split pane (found ${countOccurrences(beforeCross, "[ ] Ship PSP 60fps")})`,
          );

          // Toggle checklist in LEFT Page pane -> BOTH left Page row AND right Edgeless card MUST update live!
          const b1 = BLOCK_ROW_RECT(1);
          await tap(b1.x + 12, Math.round(b1.y + b1.h / 2));
          await idle(4);
          const afterCross = world.getTree();
          liveNodes = Math.max(liveNodes, countTreeNodes(afterCross));
          assert(
            countOccurrences(afterCross, "[x] Ship PSP 60fps") >= 2,
            `toggling checklist in left Page pane did not live-sync to right Edgeless split pane (found ${countOccurrences(afterCross, "[x] Ship PSP 60fps")} "[x]" occurrences)`,
          );

          // Hardware BTN.RTRIGGER navigates active doc cleanly (doc-1 -> doc-2 "CRDT Sync Layer")
          await pressBtn(BTN.RTRIGGER);
          await idle(4);
          assert(treeHasText(world.getTree(), "CRDT Sync Layer"), 'BTN.RTRIGGER did not navigate active doc to "Arch RFC"');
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
      jsBytes: build.jsBytes,
      pakBytes: build.pakBytes,
      phase1Score: 0,
      phase1Max: 100,
      phase1PassCount: 0,
      phase1Total: 6,
      ...(phaseCount >= 2 ? { phase2Score: 0, phase2Max: 100, phase2PassCount: 0, phase2Total: 3 } : {}),
      ...(phaseCount >= 3 ? { phase3Score: 0, phase3Max: 100, phase3PassCount: 0, phase3Total: 3 } : {}),
      perfGatePassed: false,
      perfGateFailures: ["build failed"],
      checks: [],
    };
  }

  const p1 = await runPhase1Suite(build.jsPath, build.pakPath);
  const p2 = phaseCount >= 2 ? await runPhase2Suite(build.jsPath, build.pakPath) : { checks: [], liveNodes: 0 };
  const p3 = phaseCount >= 3 ? await runPhase3Suite(build.jsPath, build.pakPath) : { checks: [], liveNodes: 0 };

  const allChecks = [...p1.checks, ...p2.checks, ...p3.checks];
  const p1Score = p1.checks.reduce((s, c) => s + (c.passed ? c.weight : 0), 0);
  const p2Score = p2.checks.reduce((s, c) => s + (c.passed ? c.weight : 0), 0);
  const p3Score = p3.checks.reduce((s, c) => s + (c.passed ? c.weight : 0), 0);
  const maxLiveNodes = Math.max(p1.liveNodes, p2.liveNodes, p3.liveNodes);

  const perfGateFailures: string[] = [];
  if (difficulty.perfGate !== "off") {
    if (p1.idleOpsPerFrame > difficulty.perfBudgets.maxIdleOpsPerFrame) {
      perfGateFailures.push(`idleOps=${p1.idleOpsPerFrame}/f > ${difficulty.perfBudgets.maxIdleOpsPerFrame}/f`);
    }
    if (p1.panOpsPerFrame > difficulty.perfBudgets.maxActiveOpsPerFrame) {
      perfGateFailures.push(`panOps=${p1.panOpsPerFrame}/f > ${difficulty.perfBudgets.maxActiveOpsPerFrame}/f`);
    }
    if (maxLiveNodes > difficulty.perfBudgets.maxLiveNodes) {
      perfGateFailures.push(`liveNodes=${maxLiveNodes} > ${difficulty.perfBudgets.maxLiveNodes}`);
    }
  }

  let pspGate: PspGateResult | undefined;
  if (difficulty.pspGate !== "off") {
    pspGate = await runPspGate({
      label: `affine-${fw}`,
      jsPath: build.jsPath,
      pakPath: build.pakPath,
      level: difficulty.pspGate,
    });
  }

  return {
    buildOk: true,
    phase1Score: p1Score,
    phase1Max: 100,
    phase1PassCount: p1.checks.filter((c) => c.passed).length,
    phase1Total: p1.checks.length,
    ...(phaseCount >= 2
      ? {
          phase2Score: p2Score,
          phase2Max: 100,
          phase2PassCount: p2.checks.filter((c) => c.passed).length,
          phase2Total: p2.checks.length,
        }
      : {}),
    ...(phaseCount >= 3
      ? {
          phase3Score: p3Score,
          phase3Max: 100,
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
      gestureOpsPerFrame: p1.panOpsPerFrame,
      liveNodes: maxLiveNodes,
    },
  };
}
