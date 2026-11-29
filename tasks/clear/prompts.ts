// Two-phase Clear App benchmark prompts.
//
// Phase 1 measures greenfield authoring of a gesture-rich, animated mobile app.
// Phase 2 measures iteration friendliness, edit locality, and regression resistance
// when adding 4 cross-cutting features on top of the Phase 1 codebase.

export const SYSTEM_PROMPT = `You are a skilled frontend engineer implementing an application inside the current workspace directory ONLY.
Rules:
1. Read FRAMEWORK_GUIDE.md and the existing files in src/ first.
2. Only read/edit files inside your current workspace directory. Never search or inspect parent directories outside this workspace.
3. Use the framework configured for this workspace — do not switch frameworks or bypass the framework with raw host ops.
4. Keep src/main.* pointing to your real app entry at all times (never leave temporary probe scripts in src/main.*).
5. Always run \`bun run check\`, \`bun run build\`, and \`bun run sim\` to verify zero type/build/runtime errors, then conclude concisely without writing elaborate external test harnesses.
6. Keep your implementation clean, idiomatic to this framework, and faithful to every behavioral and visual requirement.`;

export const PHASE1_PROMPT = `Build **Pocket Clear** — the classic gesture-driven todo list app — inside this workspace using the workspace's framework.

Start by reading \`FRAMEWORK_GUIDE.md\` and the shared domain modules already provided in \`src/domain/\`:
- \`src/domain/model.ts\` — data model (\`seedLists\`, \`ordered\`, \`pendingCount\`, \`insertTodo\`, \`removeTodo\`, \`setDone\`, \`movePending\`, \`clearDone\`, \`MAX_TODOS\`)
- \`src/domain/palette.ts\` — HSL gradient color ramps (\`todoRowColors\`, \`listRowColors\`, \`DONE_FROM\`, \`DONE_TO\`, \`DONE_TEXT\`, \`GREEN_FROM\`, \`GREEN_TO\`, \`RED_FROM\`, \`RED_TO\`)
- \`src/domain/metrics.ts\` — screen size (\`320x480\`), \`ROW_H = 62\`, \`PULL_CREATE = 62\`, \`PULL_BACK = 124\`, \`PULL_CLEAR = 124\`, \`OVERSCROLL = 160\`, \`SWIPE_COMMIT = 62\`, \`PINCH_COMMIT = 30\`, \`LONG_PRESS_SEC = 0.45\`, \`SWITCH_MS = 260\`, \`KB_H = 160\`
- \`src/domain/keypad.ts\` — touch keypad geometry (\`KEYPAD_KEYS\`, \`KEYPAD_TOP\`, \`hitKey\`)

## Functional & Visual Specification (Phase 1)

### 1. Boot & Lists Screen (Initial Screen)
- Full-screen \`320x480\` container with black background (\`#000000\`, \`overflow-hidden\`).
- Initialize lists from \`seedLists()\`.
- Render each list as an absolute \`ROW_H = 62\` px tall row stacked vertically at \`y = index * ROW_H\` inside a scrollable canvas driven by \`createScroller\`.
- Each list row uses the blue vertical gradient \`listRowColors(index, lists.length)\` (\`gradFrom\`, \`gradTo\` with \`bg-gradient-to-b from-[#1a7ae8] to-[#1570d6]\` base class).
- Display the list's \`title\` left-aligned (\`pl-3\`, white bold \`text-xl font-bold text-white\`) and its pending item count \`String(pendingCount(list))\` right-aligned (\`pr-3\`).
- Support vertical kinetic scroll via \`createGesture({ axis: "y", ... })\` + \`createScroller\`.
- Tapping a list row opens that list and transitions to the Todos screen (displaying that list's todos).

### 2. Todos Screen Layout & Colors
- Display todos in \`ordered(list)\` order (pending items first, then completed items below), each \`ROW_H = 62\` px tall stacked vertically at \`y = index * ROW_H\` inside a scrollable canvas driven by \`createScroller({ max: ..., extent: () => SCREEN_H, overscroll: OVERSCROLL })\`.
- Pending todo rows use \`todoRowColors(index, pendingCount)\` warm red-to-amber vertical gradients with bold white text (\`text-xl font-bold text-white\`).
- Completed (\`done === true\`) todo rows use dark gradient \`DONE_FROM\` / \`DONE_TO\`, muted text \`DONE_TEXT\` (\`text-[#666666]\`), and a visible strike-through indicator.

### 3. Todo Gestures (all active on Todos screen when NOT editing)
- **Swipe Right to Complete / Uncomplete**: Horizontal pan (\`axis: "x"\`) on the row under \`startY\`. Follow finger horizontally (\`translateX\`), show green completion feedback (\`GREEN_FROM\`/\`GREEN_TO\`) when \`dx >= SWIPE_COMMIT\`. On release with \`dx >= SWIPE_COMMIT\`, call \`setDone(list, todo, !todo.done)\` and re-layout so completed rows move to the done pile at the bottom.
- **Swipe Left to Delete**: Horizontal pan (\`axis: "x"\`) leftward. On release with \`-dx >= SWIPE_COMMIT\`, call \`removeTodo(list, todo)\` and re-layout remaining rows cleanly.
- **Long-Press to Reorder**: \`createGesture\` with \`longPressSeconds: LONG_PRESS_SEC\` (0.45s). Holding a **pending** row picks it up (scale \`1.05\`, raised \`zIndex\`), dragging vertically moves it under the finger and previews the target slot, and releasing calls \`movePending(list, from, to)\` and settles all rows into their new order.
- **Pull Down to Create**: Vertical pan pulling past the top (\`overTop = -scroller.offset() > 0\`). Display a pull flap above row 0 showing \`"Pull to Create Item"\`, switching to \`"Release to Create Item"\` once \`overTop >= PULL_CREATE\`. Releasing when \`PULL_CREATE <= overTop < PULL_BACK\` snaps scroll to 0, calls \`insertTodo(list, 0, "")\`, and immediately opens the inline editor on that new row.
- **Pull Down Further to Switch Back to Lists**: When \`overTop >= PULL_BACK\`, show \`"Switch to Lists"\` hint. Releasing when \`overTop >= PULL_BACK\` navigates back to the Lists screen with refreshed pending counts.
- **Pull Up Past Bottom to Clear Done**: Below the last row (at \`Math.max(contentH, SCREEN_H)\`), show \`"Pull to Clear"\`. When \`overBottom = scroller.offset() - Math.max(0, contentH - SCREEN_H) >= PULL_CLEAR\` and at least one done item exists, releasing calls \`clearDone(list)\` and updates the list (pending items stay intact).
- **Pinch Two Rows Apart to Insert**: Two-finger vertical pinch (\`axis: "y"\`, \`onPinchStart\` / \`onPinchMove\` / \`onPinchEnd\`). Compute gap index \`Math.max(0, Math.min(pendingCount(list), Math.round((p.cy + scroller.offset()) / ROW_H)))\`. While pinching, visually separate rows below the gap by \`Math.max(0, Math.min(ROW_H, p.dspan))\`. On \`onPinchEnd\`, if max/final spread \`>= PINCH_COMMIT\`, call \`insertTodo(list, gap, "")\` and open the inline editor on the inserted row.

### 4. Inline Editor & Touch Keypad
- **Opening the editor**:
  - Tapping a pending row opens the inline editor for that todo.
  - Tapping a done row or empty space below the rows calls \`insertTodo(list, pendingCount(list), "")\` and opens the editor on the new row.
- **While editing**:
  - The edited row displays \`draft + "|"\` (trailing caret \`|\`).
  - Render the touch keypad docked at \`y = KEYPAD_TOP\` (\`SCREEN_H - KB_H = 320\`), height \`KB_H = 160\`, width \`SCREEN_W = 320\`, displaying every key from \`KEYPAD_KEYS\` at its exact \`(x, y, w, h)\` with its \`label\`.
  - Keypad gesture (registered LAST so it has highest priority) covers \`{ x: 0, y: KEYPAD_TOP, w: SCREEN_W, h: KB_H }\` when editing: on tap (or press/release), use \`hitKey(c.x, c.y)\`:
    - If \`key.ch\` is defined: append \`key.ch\` to \`draft\`.
    - If \`key.action === "backspace"\`: remove the last character from \`draft\`.
    - If \`key.action === "return"\`: commit the edit.
  - Tapping anywhere above the keypad (\`y < KEYPAD_TOP\`) while editing also commits the edit.
  - **Committing**: Trim \`draft\`; if empty, remove the todo via \`removeTodo(list, todo)\`; otherwise set \`todo.text = draft\` and close the editor (removing the \`|\` caret and hiding the keypad).

When done, run \`bun run check\`, \`bun run build\`, and \`bun run sim\` and confirm they all succeed cleanly.`;

export const PHASE2_PROMPT = `Now implement **4 new features** on top of your existing Pocket Clear app, **without breaking any Phase 1 behavior**.

Check \`src/domain/metrics.ts\` (\`FILTER_BTN_RECT\`, \`UNDO_BANNER_RECT\`) and \`src/domain/model.ts\` (\`restoreTodoAt\`, \`addList\`, \`removeList\`) — those domain helpers are already ready for you.

## New Requirements (Phase 2)

### 1. Undo Delete Toast (3.0 Virtual Seconds)
- Whenever a todo is deleted via **swipe-left**, record the deleted \`todo\`, its \`list\`, and its pre-deletion \`displayIndex\` (returned by \`removeTodo(list, todo)\`).
- Immediately show an Undo toast overlay at \`UNDO_BANNER_RECT\` (\`x: 16, y: 424, w: 288, h: 44\`, high \`zIndex\`) displaying text containing \`"Undo"\` (e.g., \`"Deleted — Undo"\`).
- Start a **3.0 virtual second** timer using PocketJS's deterministic \`after(3.0, ...)\` (cancel any previous pending undo timer if another item is deleted).
- Register a high-priority tap gesture covering \`UNDO_BANNER_RECT\` while the toast is visible: tapping it cancels the timer, restores the todo via \`restoreTodoAt(list, todo, displayIndex)\`, hides the toast, and re-layouts the list!
- If 3.0 virtual seconds elapse without tapping, automatically hide the toast and discard the undo buffer.

### 2. Pending-Only Filter Toggle (Todos Screen)
- Render a compact toggle button on the Todos screen (hidden while editing or on Lists screen) positioned at \`FILTER_BTN_RECT\` (\`x: 236, y: 8, w: 76, h: 32\`, high \`zIndex\`).
- Default state: \`showCompleted = true\`, button text reads \`"All"\`.
- Register a high-priority tap gesture covering \`FILTER_BTN_RECT\` (active on Todos screen when not editing): tapping toggles \`showCompleted\`:
  - When \`showCompleted === false\`, button text reads \`"Active"\` and completed (\`done === true\`) todos are **hidden from the rendered tree** (NOT deleted from the data model!).
  - Tapping again sets \`showCompleted = true\`, button text reads \`"All"\`, and completed todos reappear immediately!
- Reset \`showCompleted = true\` (or keep consistent) when switching lists.

### 3. Pull Down to Create New List (Lists Screen)
- On the **Lists screen** (when not editing), pulling down past \`PULL_CREATE\` (\`-listsScroller.offset() >= PULL_CREATE\`) and releasing calls \`addList(lists, 0, "")\` and opens the inline editor + touch keypad on that new list row (showing \`draft + "|"\`).
- Typing keys on the keypad updates the new list's title; committing (via \`"Done"\` key or tapping above the keypad) keeps the list with its typed title (count \`"0"\`, tappable to open!) if non-empty, or removes it via \`removeList(lists, 0)\` if empty.

### 4. Swipe Left to Delete List (Lists Screen)
- On the **Lists screen** (when not editing), add a horizontal pan (\`axis: "x"\`) gesture on list rows.
- Swiping a list row left past \`SWIPE_COMMIT\` (\`-dx >= SWIPE_COMMIT\`) deletes that list via \`removeList(lists, index)\` and updates the remaining list rows' positions and blue gradients cleanly.

Make sure ALL Phase 1 gestures, layout, editing, and transitions continue to work without regressions.
Run \`bun run check\`, \`bun run build\`, and \`bun run sim\` to verify everything compiles and boots cleanly.`;

export const PHASE3_PROMPT = `Now perform a **Phase 3 architectural evolution** on top of your Phase 1 + Phase 2 Pocket Clear app, **without breaking ANY Phase 1 or Phase 2 behavior**, while meeting strict HostOps efficiency and Sony PSP 333MHz runtime budgets.

Check \`src/domain/metrics.ts\` (\`SELECT_BTN_RECT\`, \`BULK_DONE_RECT\`, \`BULK_DELETE_RECT\`, \`SUBTASK_ROW_H\`, \`SUBTASK_BADGE_X\`) and \`src/domain/model.ts\` (\`Subtask\`, \`addSubtask\`, \`toggleSubtask\`, \`subtaskProgress\`).

## New Requirements (Phase 3)

### 1. Expandable Subtasks with Variable-Height Layout & Progress Badge
- Every pending todo row renders a compact subtask toggle badge near its right edge (\`x >= SUBTASK_BADGE_X = 256\`, width ~56px) displaying \`subtaskProgress(todo)\` (e.g. \`"0/0"\`, \`"1/2"\`).
- Tapping a pending row at \`x >= SUBTASK_BADGE_X\` toggles that todo's expanded subtask drawer **without** opening the inline text editor (tapping \`x < SUBTASK_BADGE_X\` still opens the inline editor as in Phase 1).
- When a todo is expanded, render its subtasks immediately below the parent row (each \`SUBTASK_ROW_H = 44\` px tall, pushing subsequent rows down cleanly!), followed by a \`SUBTASK_ROW_H = 44\` px \`"+ Add Subtask"\` row:
  - Tapping \`"+ Add Subtask"\` calls \`addSubtask(todo)\` and updates the parent badge immediately (e.g., \`"0/1"\`, \`"0/2"\`).
  - Tapping any subtask row calls \`toggleSubtask(todo, sub.id)\` (showing \`"[x] "\` vs \`"[ ] "\`) and updates the parent badge live (e.g., \`"1/2"\`).
- Tapping the parent's right-edge badge again collapses the drawer (hiding the subtask rows & \`"+ Add Subtask"\` from the rendered tree while keeping the \`"1/2"\` badge on the parent row).

### 2. Multi-Select Mode with Atomic Bulk Complete / Delete + Undo
- Render a \`"Select"\` toggle button on the Todos screen at \`SELECT_BTN_RECT\` (\`x: 8, y: 8, w: 76, h: 32\`, hidden on Lists screen & while editing, high \`zIndex\`).
- Tapping \`"Select"\` enters multi-select mode (button text changes to \`"Cancel"\`). Tapping \`"Cancel"\` exits multi-select mode and clears selection.
- While in multi-select mode, tapping any pending row toggles its selected state (visually marked with \`"[x]"\` / highlight) instead of opening the editor.
- While in multi-select mode, render a bottom action bar with two high-priority buttons:
  - \`BULK_DONE_RECT\` (\`x: 16, y: 424, w: 136, h: 44\`): text \`"Done (" + selectedCount + ")"\`. Tapping marks all selected todos done via \`setDone\`, exits multi-select mode, and re-layouts cleanly.
  - \`BULK_DELETE_RECT\` (\`x: 168, y: 424, w: 136, h: 44\`): text \`"Delete (" + selectedCount + ")"\`. Tapping deletes all selected todos atomically, exits multi-select mode, AND shows the 3.0s Undo toast at \`UNDO_BANNER_RECT\` — tapping \`"Undo"\` within 3.0 virtual seconds restores **all** bulk-deleted todos at once!

### 3. Hardware Button Dual-Modality (\`BTN\`)
- Support hardware button navigation in \`onFrame(buttons)\` / \`useFrame(buttons)\` (edge-detected via \`down = buttons & ~prev\`) when not editing:
  - \`BTN.DOWN\` / \`BTN.UP\` moves a \`focusedIndex\` cursor (clamped to valid row range) with a visible focus marker on the focused row.
  - \`BTN.CIRCLE\` opens the focused list (on Lists screen) or toggles completion on the focused todo (on Todos screen).
  - \`BTN.CROSS\` on the Todos screen navigates back to the Lists screen.

### 4. Performance & PSP 333MHz Discipline
- Keep **idle frames at 0 HostOps** (never re-render or write props on frames with no input/animation!).
- Keep gesture/drag frames lean (avoid full-tree rebuilds during drags).

Verify ALL Phase 1, Phase 2, and Phase 3 features compile and boot cleanly with \`bun run check\`, \`bun run build\`, and \`bun run sim\`.`;
