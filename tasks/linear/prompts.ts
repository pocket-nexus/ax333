// Two-phase prompts for Task 2: Pocket Linear (Optimistic Issue Triage Workbench).

export const LINEAR_SYSTEM_PROMPT = `You are a skilled frontend engineer implementing Pocket Linear inside the current workspace directory ONLY.
Rules:
1. Read FRAMEWORK_GUIDE.md and src/domain/ files first.
2. Only read/edit files inside your current workspace directory. Never search or inspect parent directories outside this workspace.
3. Use the framework configured for this workspace — do not bypass it with raw host ops.
4. Keep src/main.* pointing to your real app entry at all times.
5. Always run \`bun run check\`, \`bun run build\`, and \`bun run sim\` to verify zero errors, low idle HostOps, and bounded live node count, then conclude concisely.`;

export const LINEAR_PHASE1_PROMPT = `Build **Pocket Linear** — a 60fps Linear-inspired optimistic issue triage workbench at \`480x272\` (native Sony PSP landscape) — inside this workspace using the workspace's framework.

Start by reading \`FRAMEWORK_GUIDE.md\` and the shared domain modules already provided in \`src/domain/\`:
- \`src/domain/linear-metrics.ts\` — exact \`480x272\` layout rects (\`VIEW_BTN_RECTS\`, \`OFFLINE_BTN_RECT\`, \`PALETTE_BTN_RECT\`, \`FILTER_RECTS\`, \`SELECT_BTN_RECT\`, \`DETAIL_NEXT_STATUS_RECT\`, \`DETAIL_CYCLE_PRIO_RECT\`, \`DETAIL_ASSIGN_RECT\`, \`RETRY_BTN_RECT\`, \`LIST_ROW_RECT\`, \`VISIBLE_ROWS = 8\`)
- \`src/domain/linear-sync.ts\` — deterministic mock sync client (\`LinearSyncClient\`, \`seedIssues\`, \`nextStatus\`, \`nextPriority\`, \`statusCode\`, \`priorityCode\`, \`matchesView\`, \`matchesFilter\`, \`countByView\`). Construct it with PocketJS's virtual clock: \`new LinearSyncClient(after)\`.
- \`src/domain/theme.ts\` — **Windows 98 Classic** visual tokens (\`WIN98\`: pure static PocketJS Tailwind class strings with 3D \`bevel-*\` borders and navy-to-sky titlebars — zero PocketUI runtime components!).

## Functional & Architectural Requirements (Phase 1)

### 1. Three-Pane Windows 98 Classic Workbench (\`480x272\`, Windowed List)
- **Theme Compliance (Graded!)**: Style the app in authentic **Windows 98 Classic** using the \`WIN98\` tokens from \`src/domain/theme.ts\` (\`#c0c0c0\` chrome, \`#000080 -> #1084d0\` navy titlebars, raised 3D \`bevel-*\` buttons, sunken white ListView well, cream \`#ffffe1\` pending/error wells, zero \`rounded*\` on beveled elements, zero overflow). Do NOT fall back to dark-mode Tailwind classes!
- **Left Sidebar** (\`w: 108\`):
  - Three view tabs at \`VIEW_BTN_RECTS.inbox\`, \`VIEW_BTN_RECTS.active\`, \`VIEW_BTN_RECTS.backlog\` showing tab name + live count (e.g. \`"Inbox (11)"\`, \`"Active (22)"\`, \`"Backlog (27)"\`). Counts MUST update at **0ms** when any issue changes status!
  - Sync queue badge showing \`"Pending: " + pendingCount\` (starts at \`"Pending: 0"\`).
  - Network toggle button at \`OFFLINE_BTN_RECT\` displaying \`"Online"\` (or \`"Offline"\` when offline). Tapping toggles \`syncClient.setOffline(!offline)\`.
- **Top Filter Bar** (\`x: 108..480, y: 0..32\`):
  - Three filter buttons at \`FILTER_RECTS.all\` (\`"All"\`), \`FILTER_RECTS.auth\` (\`"Auth"\`), \`FILTER_RECTS.perf\` (\`"Perf"\`).
- **Windowed Issue List** (\`x: 108..312, y: 32..244\`):
  - There are **60 issues** in total. You MUST window the rendered list to at most \`VISIBLE_ROWS = 8\` rows (prefer reusing 8 fixed row slots in place so switching view tabs never tears down & remounts 8 rows in one frame!) so total live native nodes stay lean (\`<= 145\` nodes for the entire app!).
  - Filter visible list items dynamically with \`matchesView(issue, activeView) && matchesFilter(issue, activeFilter)\` so changing an issue's status immediately moves it out of \`"inbox"\` into \`"active"\` at 0ms!
  - Render each visible row at \`LIST_ROW_RECT(i)\` displaying \`issue.id\`, \`statusCode(issue.status)\`, \`priorityCode(issue.priority)\`, and \`issue.title\` (with padding on the wrapping \`<View>\`, NOT on leaf \`<Text>\`).
  - Tapping a visible row selects that issue in the right detail pane.
- **Right Detail Pane** (\`x: 312..480, y: 32..244\`):
  - Displays selected issue's \`id\`, \`title\`, \`status\`, \`priority\`, \`assignee\`, and sync status (\`"Synced"\` / \`"Saving..."\` / \`"Failed"\`).
  - Three action buttons (high-priority tap gestures):
    - \`DETAIL_NEXT_STATUS_RECT\`: \`"Next Status"\` -> optimistically updates \`status: nextStatus(issue.status)\`
    - \`DETAIL_CYCLE_PRIO_RECT\`: \`"Cycle Priority"\` -> optimistically updates \`priority: nextPriority(issue.priority)\`
    - \`DETAIL_ASSIGN_RECT\`: \`"Assign Me"\` -> optimistically updates \`assignee: "Alice"\`

### 2. Zero-Latency Optimistic Mutations & Concurrent Selective Rollback
- Clicking any detail action button MUST update the issue's rendered state across **all 3 panes** (sidebar counts, list row, detail pane) **immediately (0ms, same frame)** before \`syncClient.mutateIssue(...)\` settles (which takes 0.35 virtual seconds).
- Track in-flight optimistic patches **per issue / per operation** (keeping the pre-mutation snapshot for rollback!).
- **Concurrent selective rollback**: If issue A (\`LIN-1\`) and issue B (\`LIN-2\`) are mutated concurrently while both are in flight, and \`LIN-2\` fails (\`res.ok === false\` with \`error: "503 Unavailable"\`) while \`LIN-1\` succeeds:
  - \`LIN-1\` MUST stay mutated!
  - **ONLY \`LIN-2\`** rolls back to its pre-mutation field values!
  - Show an error bar at \`y: 244\` containing the failed issue id / error AND a clickable \`"Retry"\` button at \`RETRY_BTN_RECT\` (\`x: 404, y: 244, w: 68, h: 24\`). Tapping \`"Retry"\` re-dispatches the failed mutation (which succeeds on retry!) and clears the error banner!

### 3. Stale Out-of-Order Async Race Cancellation
- Whenever the user changes the active view tab OR filter (\`"All"\` / \`"Auth"\` / \`"Perf"\`), call \`syncClient.fetchView(view, filter, cb)\` (in addition to keeping optimistic mutations consistent).
- **CRITICAL**: \`fetchView\` for \`"auth"\` takes \`0.60s\` while \`"perf"\` takes \`0.15s\`. You MUST guard with a request token / cancellation function so that tapping \`"Auth"\` and then immediately tapping \`"Perf"\` ignores/cancels the stale \`"Auth"\` callback when it arrives later — the rendered list MUST continue showing ONLY \`"perf"\` issues!

### 4. Offline Queue & Reconnect Remote Delta Reconciliation
- When toggled \`"Offline"\`, optimistic mutations STILL apply immediately (0ms) to the UI, and \`syncClient.mutateIssue(...)\` queues them so \`"Pending: N"\` increments live.
- When toggled back \`"Online"\`, the queue flushes (\`"Pending: 0"\`), local mutations commit cleanly, AND \`syncClient.onRemoteDelta\` delivers a remote update to \`LIN-5\` (\`assignee: "RemoteBob"\`, \`priority: "urgent"\`) which MUST merge into the live store without losing any local edits!

### 5. Full Gamepad Accessibility (Zero-Touch Parity), Smooth Motion & Performance Budget
- Support full hardware button control via edge-detected \`onFrame(buttons)\` / \`useFrame(buttons)\`:
  - \`BTN.DOWN\` / \`BTN.UP\`: move selected issue index (keeping selection visible in the 8-row window) with **smooth native animation** (\`animate()\` on a selection indicator/detail transition or kinetic \`createScroller\`, NOT \`immediate: true\`!).
  - \`BTN.CIRCLE\`: trigger \`"Next Status"\` on the selected issue.
  - \`BTN.TRIANGLE\`: trigger \`"Cycle Priority"\` on the selected issue.
  - \`BTN.SQUARE\`: trigger \`"Assign Me"\` on the selected issue.
  - \`BTN.LTRIGGER\` / \`BTN.RTRIGGER\`: switch active View tab (\`inbox\` <-> \`active\` <-> \`backlog\`).
  - \`BTN.SELECT\`: cycle Filter (\`all\` -> \`auth\` -> \`perf\` -> \`all\`).
  - \`BTN.CROSS\`: when a \`"Retry"\` error banner is visible, trigger Retry!
- Keep **idle frames at 0 HostOps**, active interaction ops \`<= 25/f\`, interactive frame peaks \`<= 45 ms\`, and total live nodes \`<= 145\` so it passes real Sony PSP 333MHz 60fps emulation!

Run \`bun run check\`, \`bun run build\`, and \`bun run sim\` to verify everything compiles and runs cleanly.`;

export const LINEAR_PHASE2_PROMPT = `Now implement **3 Phase 2 features** on top of your Pocket Linear workbench without breaking ANY Phase 1 behavior or performance/PSP budgets.

Check \`src/domain/linear-metrics.ts\` for \`PALETTE_BTN_RECT\`, \`PALETTE_ITEM_RECT\`, \`CONFLICT_KEEP_MINE_RECT\`, \`CONFLICT_USE_SERVER_RECT\`, \`SELECT_BTN_RECT\`, \`BULK_DONE_RECT\`, \`BULK_URGENT_RECT\`.

## Phase 2 Requirements

### 1. Command Palette (\`Cmd+K\` / \`BTN.START\`, Full Gamepad Support)
- Render a \`"Cmd+K"\` button in the sidebar at \`PALETTE_BTN_RECT\` (\`x: 6, y: 236, w: 96, h: 28\`).
- Tapping \`"Cmd+K"\` (or pressing \`BTN.START\`) opens a high-priority Command Palette modal overlay (with smooth \`animate()\` entrance!) displaying 4 executable actions at \`PALETTE_ITEM_RECT(0..3)\`:
  - \`0\`: \`"Mark Done"\` — sets the currently selected issue's status to \`"done"\` optimistically via \`mutateIssue\` and closes the palette.
  - \`1\`: \`"Set Urgent"\` — sets the currently selected issue's priority to \`"urgent"\` optimistically via \`mutateIssue\` and closes the palette.
  - \`2\`: \`"Go to Backlog"\` — switches active view tab to \`"backlog"\` and closes the palette.
  - \`3\`: \`"Toggle Offline"\` — toggles offline/online state and closes the palette.
- **Gamepad a11y (Graded!)**: While Command Palette is open, \`BTN.UP\` / \`BTN.DOWN\` moves a highlighted palette cursor (\`0..3\`), \`BTN.CIRCLE\` executes the focused action & closes the palette, and \`BTN.CROSS\` or \`BTN.START\` dismisses the palette cleanly.

### 2. Optimistic Conflict Resolution Modal (\`LIN-4\`, Zero Gamepad Deadlock!)
- Remember \`LinearSyncClient\` returns \`{ ok: false, error: "Conflict", conflictServerIssue }\` on the first non-forced mutation of \`LIN-4\`.
- When a mutation settles with \`conflictServerIssue\`, open a high-priority Conflict Resolution modal (with smooth \`animate()\` entrance!) displaying \`"Conflict"\`, the conflicting issue id (\`"LIN-4"\`), and two buttons:
  - \`CONFLICT_KEEP_MINE_RECT\`: \`"Keep Mine"\` — re-dispatches the local patch with \`{ forceOverwrite: true }\`, keeps the local optimistic state, and closes the modal.
  - \`CONFLICT_USE_SERVER_RECT\`: \`"Use Server"\` — adopts \`conflictServerIssue\` into the live store and closes the modal.
- **CRITICAL — Zero Gamepad Deadlock (Graded!)**: While the Conflict Modal is open, hardware buttons MUST resolve it without touch: \`BTN.LEFT\` / \`BTN.RIGHT\` toggles focus between \`"Keep Mine"\` (default) and \`"Use Server"\`, \`BTN.CIRCLE\` confirms the focused button, and \`BTN.CROSS\` selects \`"Use Server"\` and closes the modal. NEVER return early and swallow all buttons!

### 3. Multi-Select Bulk Triage with Partial Failure Rollback
- Render a \`"Select"\` toggle button in the top bar at \`SELECT_BTN_RECT\` (\`x: 344, y: 4, w: 62, h: 24\`).
- Tapping \`"Select"\` enters bulk selection mode (label becomes \`"Cancel"\`). While in bulk mode, tapping visible issue rows toggles their selection (displaying \`"[x]"\` on selected rows) instead of only moving selection.
- While in bulk mode, show a bottom action bar with:
  - \`BULK_DONE_RECT\`: \`"Bulk Done (" + count + ")"\` — optimistically sets \`status: "done"\` on all selected issues and dispatches \`mutateIssue\` for each.
  - \`BULK_URGENT_RECT\`: \`"Bulk Urgent (" + count + ")"\` — optimistically sets \`priority: "urgent"\` on all selected issues and dispatches \`mutateIssue\` for each.
- **Partial failure rollback**: If a bulk action includes \`LIN-1\` (succeeds) and \`LIN-2\` (fails with 503), \`LIN-1\` MUST stay updated while ONLY \`LIN-2\` rolls back and exposes the \`"Retry"\` banner!

Make sure ALL Phase 1 checks, 0 idle HostOps, windowed node budget (\`<= 150\`), and PSP 333MHz 60fps pass without regressions.
Run \`bun run check\`, \`bun run build\`, and \`bun run sim\`.`;

export const LINEAR_PHASE3_PROMPT = `Now execute **Phase 3 (Compound Concurrency, Deep Windowing & Modal Isolation)** on top of your Phase 1 + Phase 2 Pocket Linear app without breaking ANY prior checks or performance/PSP budgets!

Check \`src/domain/linear-metrics.ts\` for \`UNDO_BTN_RECT\` (\`x: 282, y: 4, w: 58, h: 24\`), \`REDO_BTN_RECT\` (\`x: 410, y: 4, w: 62, h: 24\`), \`PRIO_FILTER_RECT\` (\`x: 6, y: 134, w: 96, h: 28\`), \`SORT_BTN_RECT\` (\`x: 6, y: 168, w: 96, h: 28\`), \`BLOCKER_JUMP_RECT\` (\`x: 114, y: 204, w: 120, h: 28\`), and \`BLOCKER_FORCE_RECT\` (\`x: 246, y: 204, w: 120, h: 28\`).

## Phase 3 Requirements

### 1. Kinetic Touch Scroll + Deep Anchored Windowing
- Support vertical touch pan scrolling (\`createGesture({ axis: "y", ... })\` + \`createScroller\`) on the issue list (\`x: 108..312, y: 32..244\`) alongside \`BTN.UP\`/\`BTN.DOWN\`.
- Scrolling down to the end of \`"Backlog"\` MUST reach \`"LIN-60"\` while keeping total rendered rows \`<= VISIBLE_ROWS = 8\` and \`liveNodes <= 145\`.
- Mutating a deep scrolled issue (e.g. \`LIN-60\`) MUST keep the scroll offset anchored so \`"LIN-60"\` remains visible (do NOT reset scroll to 0!).

### 2. Multi-Step Optimistic Undo / Redo + Compound Offline Failure Reconciliation
- Render \`"Undo"\` at \`UNDO_BTN_RECT\` and \`"Redo"\` at \`REDO_BTN_RECT\` in the top bar (whenever their stacks are non-empty, or disabled when empty).
- Every user mutation records \`{ issueId, prevPatch, nextPatch }\` onto the Undo stack (clearing Redo).
- Tapping \`"Undo"\` dispatches an optimistic mutation restoring \`prevPatch\` and pushes the entry to Redo; tapping \`"Redo"\` re-applies \`nextPatch\`.
- **Compound Offline Race**: If the user goes Offline, mutates \`LIN-1\` AND \`LIN-2\`, and reconnects: \`LIN-1\` commits, \`LIN-2\` fails 503 and rolls back (exposing \`"Retry"\`), AND \`LIN-5\` remote delta (\`"RemoteBob"\`) merges cleanly — then tapping \`"Undo"\` reverts \`LIN-1\` cleanly without losing \`LIN-5\`'s remote delta!

### 3. Strict Modal Hit-Blocking & Field-Level 3-Way Auto-Merge vs Same-Field Conflict
- Whenever the Conflict Modal, Blocker Guard, OR Command Palette is open, register a full-screen (\`0, 0, 480, 272\`) modal backdrop gesture BEFORE the modal's own buttons (and AFTER all background workspace gestures) so tapping behind the modal at \`LIST_ROW_RECT(0)\` or \`DETAIL_NEXT_STATUS_RECT\` NEVER leaks through to change selection or mutate an issue!
- **3-Way Field-Level Auto-Merge**: When ANY mutation returns \`conflictServerIssue\`, compare the fields changed by your local \`patch\` against the fields changed between your pre-mutation \`base\` snapshot and \`conflictServerIssue\`:
  - If the changed fields are **disjoint** (e.g. on \`LIN-6\`, local changed \`priority\` while server changed \`assignee: "ServerEve"\`), **auto-merge silently** WITHOUT opening the Conflict Modal: apply \`{ ...conflictServerIssue, ...localPatch }\` into the live store and re-dispatch with \`{ forceOverwrite: true }\` so BOTH server's \`"ServerEve"\` AND local's \`priority\` persist!
  - If any changed field **overlaps** (e.g. \`LIN-4\`, where both local and server changed \`priority\`), open the Conflict Modal as in Phase 2, and ensure \`"Keep Mine"\` (\`CONFLICT_KEEP_MINE_RECT\`) re-dispatches with \`{ forceOverwrite: true }\`.

### 4. Blocker Dependency Guard (\`blockedBy\`)
- \`LIN-3\` is seeded with \`blockedBy: ["LIN-1"]\`.
- In the right detail pane, whenever the selected issue has any blocker ID whose current status is NOT \`"done"\`, display \`"Blocked by " + blockerId\` (e.g. \`"Blocked by LIN-1"\`).
- Attempting to set a blocked issue's status to \`"done"\` (via Command Palette \`"Mark Done"\`, \`"Next Status"\`, or Bulk Done) MUST open a high-priority **Blocker Guard** modal showing \`"Blocked by LIN-1"\` and two buttons (plus gamepad parity: \`BTN.LEFT\`/\`RIGHT\` + \`BTN.CIRCLE\` confirm, \`BTN.CROSS\` dismiss):
  - \`BLOCKER_JUMP_RECT\`: \`"Jump to Blocker"\` — closes the guard, switches to the view containing the open blocker (resetting conflicting filters if needed), selects it, and scrolls it into view!
  - \`BLOCKER_FORCE_RECT\`: \`"Force Done"\` — overrides the guard and optimistically marks the issue \`"done"\`!
- Once \`LIN-1\`'s status becomes \`"done"\`, \`LIN-3\` is immediately unblocked (\`"Blocked by LIN-1"\` disappears) and can be marked \`"done"\` directly without triggering the guard!

### 5. Multi-Facet Filter (\`Prio: All\` / \`Prio: P0/P1\`), Live Sort (\`Sort: ID\` / \`Sort: Prio\`) & Focus Anchoring
- In the left sidebar (between Backlog and Offline), render:
  - \`PRIO_FILTER_RECT\` (\`x: 6, y: 134, w: 96, h: 28\`): toggles between \`"Prio: All"\` (default) and \`"Prio: P0/P1"\` (keeps only \`urgent\` / \`high\` issues, composing with View + Tag filter!).
  - \`SORT_BTN_RECT\` (\`x: 6, y: 168, w: 96, h: 28\`): toggles between \`"Sort: ID"\` (default numeric ID order) and \`"Sort: Prio"\` (\`urgent -> high -> medium -> low\`, ties by ID).
- **Focus Anchoring on Filter Ejection**: If mutating the currently selected issue causes it to leave the active view/filter (e.g. changing \`LIN-1\` from \`urgent\` to \`low\` while \`"Prio: P0/P1"\` is active), automatically advance selection to the next remaining visible issue in the filtered list so the detail pane never shows an orphaned/stale issue!
- Keep **idle frames at 0 HostOps** (even after repeated rapid \`Auth -> Perf -> All\` switches — cancel stale timers cleanly with zero leaks) and \`liveNodes <= 145\`.

Run \`bun run check\`, \`bun run build\`, and \`bun run sim\` and confirm zero idle HostOps and bounded live nodes.`;
