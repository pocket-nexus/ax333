// Two-phase prompts for Task 3: Brownfield Migration of LodyAI/Lody Frontend.

export const LODY_SYSTEM_PROMPT = `You are a skilled frontend engineer performing a brownfield migration of the Lody AI agent workspace frontend inside the current workspace directory ONLY.
Rules:
1. Read FRAMEWORK_GUIDE.md, legacy-react/*, and src/domain/* first.
2. Only read/edit files inside your current workspace directory. Never search or inspect parent directories outside this workspace.
3. Migrate the legacy React + Jotai code in legacy-react/ into clean, idiomatic code for THIS workspace's framework (do NOT import jotai or browser DOM elements!).
4. Keep src/main.* pointing to your real app entry at all times.
5. Always run \`bun run check\`, \`bun run build\`, and \`bun run sim\` to verify zero errors, low idle HostOps, and bounded live node count.`;

export const LODY_PHASE1_PROMPT = `Migrate the legacy React + Jotai **Lody AI Workspace** frontend in \`legacy-react/\` (distilled from \`LodyAI/Lody/packages/components/src/\`) onto PocketJS at \`480x272\` using this workspace's target framework!

Start by reading:
- \`FRAMEWORK_GUIDE.md\`
- \`legacy-react/atoms/sidebar-state.ts\` & \`legacy-react/atoms/session-send-status.ts\`
- \`legacy-react/components/sidebar-machine-card.tsx\`, \`session-list.tsx\`, \`chat/chat-workspace.tsx\`
- \`src/domain/lody-metrics.ts\` (exact \`480x272\` coordinates)
- \`src/domain/lody-transport.ts\` (\`createLodyTransport(after)\`, \`buildVisibleSessionRows\`, \`statusBadge\`)
- \`src/domain/theme.ts\` — **Mac OS X Aqua** visual tokens (\`AQUA\`: pure static PocketJS Tailwind class strings for brushed-metal toolbars, Finder blue-gray sidebar, iChat bubbles, warm approval sheets, and glossy blue/silver capsules — zero PocketUI runtime components!).

## Migration Requirements (Phase 1 — Full Behavioral Parity)

### 0. Mac OS X Aqua Visual System (Graded!)
- Style the workspace in authentic **Mac OS X Aqua** using \`AQUA\` tokens from \`src/domain/theme.ts\`: cool Finder source-list sidebar (\`#e6edf5\`) with glossy blue selected session rows, brushed-metal header & composer footer bars, crisp white transcript area with iChat blue/silver message bubbles, warm amber approval card, glossy blue gel primary capsules (\`Send Turn\`, \`Approve\`, \`Approve All\`, active \`Diff\`), and clear silver glass secondary capsules (\`By Space\`, \`All Hosts\`, \`+ Tab\`, \`Archive\`, \`Deny\`, \`Queue Turn\`). Use \`flex-row items-center\` for left-aligned single-line rows (and put padding on wrapping \`<View>\`, never leaf \`<Text>\`). Do NOT fall back to dark-mode Tailwind classes!

### 1. Sidebar (\`x: 0..148, y: 0..272\`)
- **Organize Mode Toggle** at \`ORGANIZE_BTN_RECT\` (\`x: 4, y: 4, w: 68, h: 20\`): toggles \`"workspace"\` (\`"By Space"\`) vs \`"status"\` (\`"By Status"\`).
- **Machine Status Strip** (\`y: 26..52\`): shows connected machines (\`"Mac Studio"\` \`"Online"\`, \`"Linux GPU"\` \`"Offline"\`).
- **Session List** starting at \`SESSION_ROW_RECT(0..N)\`:
  - Driven by \`buildVisibleSessionRows(sessions, machines, organizeMode, "all", collapsedByOpener)\`.
  - Each row renders \`statusBadge(session.executionState)\` (\`[ASK]\`, \`[RUN]\`, \`[IDL]\`, \`[ERR]\`) + \`session.title\`.
  - Rows with nested child sessions (\`hasChildren === true\`, e.g. \`sess-1\` -> \`sess-1a\` \`"Auth sub-tab"\`) show a disclosure glyph (\`"v"\` / \`">"\`) on the left (\`x <= 24\`). Tapping \`x <= 24\` on a parent row toggles \`collapsedByOpener[session.id]\` (hiding/showing child row \`"Auth sub-tab"\`!).
  - Tapping the rest of a session row (\`x > 24\`) switches \`activeSessionId\` to that session!
  - Highlight the active session visually.

### 2. Chat Workspace (\`x: 148..480, y: 0..272\`, shrinks width when Right Diff Panel is open)
- **Header** (\`y: 0..28\`): displays active session's \`title\` + \`"Diff"\` toggle button at \`DIFF_TAB_BTN_RECT\` (\`x: 368, y: 4, w: 50, h: 20\`).
- **Transcript Area**:
  - Renders the latest messages of the active session (keep visible slice concise so total nodes stay lean!).
  - **Collapsible Tool Call Card** at \`TOOL_TOGGLE_RECT\` (\`x: 156, y: 92, w: 184, h: 22\`): when \`session.toolCall\` exists, shows \`"Tool: " + toolCall.name\` (collapsed by default). Tapping toggles expanding/hiding \`toolCall.output\` (\`"18/18 auth tests passed in 140ms"\`)!
  - **Permission Approval Card**: when \`session.pendingApproval\` exists, displays \`"Approval: " + pendingApproval.action\` and two high-priority buttons:
    - \`APPROVE_BTN_RECT\` (\`x: 156, y: 158, w: 84, h: 24\`): \`"Approve"\` -> calls \`transport.resolveApproval(session.id, true)\` (clears approval, appends \`"Approved: ..."\`, updates sidebar badge from \`[ASK]\` to \`[IDL]\`!).
    - \`DENY_BTN_RECT\` (\`x: 246, y: 158, w: 84, h: 24\`): \`"Deny"\` -> calls \`transport.resolveApproval(session.id, false)\`.
  - **Pending Queued Sends Banner**: when \`pendingSends[session.id]\` is non-empty, displays \`"Queued (" + list.length + "): " + list[0].text\` and a \`"Withdraw"\` button at \`WITHDRAW_BTN_RECT\` (\`x: 266, y: 210, w: 72, h: 22\`) calling \`transport.withdrawQueued(session.id, list[0].id)\`!
- **Composer Footer** (\`y: 238..272\`):
  - \`SEND_TURN_RECT\` (\`x: 156, y: 240, w: 88, h: 26\`): \`"Send Turn"\` -> calls \`transport.sendTurn(session.id, "Check failing test")\`, streaming 6 assistant token chunks over 0.48 virtual seconds cleanly into the live transcript!
  - \`QUEUE_TURN_RECT\` (\`x: 250, y: 240, w: 92, h: 26\`): \`"Queue Turn"\` -> calls \`transport.queueTurn(session.id, "Follow-up lint")\`.

### 3. Right Diff Sidebar Toggle
- Tapping \`"Diff"\` (\`DIFF_TAB_BTN_RECT\`) toggles a right panel (\`x: 348..480, y: 28..238\`) displaying \`"Diff (" + session.diffFiles.length + ")"\` and each diff file's \`path\` + \`+added -removed\` (e.g. \`"src/auth.ts"\`). Tapping \`"Diff"\` again hides it.

### 4. Full Gamepad Accessibility (Zero-Touch Parity), Smooth Motion & PSP 333MHz Discipline
- **Smooth native motion (Graded!)**: Animate session switches, right Diff panel open/close, and approval/toast transitions with PocketJS \`animate()\` (NOT instant static swaps!).
- **Full gamepad a11y (Graded!)**: Support complete zero-touch hardware button control in \`onFrame(buttons)\` / \`useFrame(buttons)\`:
  - \`BTN.DOWN\` / \`BTN.UP\`: switch active session over currently visible sidebar rows (skipping collapsed children!).
  - \`BTN.LEFT\` / \`BTN.RIGHT\`: collapse / expand child rows if the active session has children (\`collapsedByOpener\`).
  - \`BTN.CIRCLE\`: if active session has \`pendingApproval\`, Approve it (\`transport.resolveApproval(id, true)\`); otherwise trigger \`Send Turn\`!
  - \`BTN.CROSS\`: if active session has \`pendingApproval\`, Deny it (\`transport.resolveApproval(id, false)\`); otherwise if \`Undo Archive\` toast is visible, restore the archived session!
  - \`BTN.TRIANGLE\`: toggle the active session's collapsible Tool Call card (\`toolExpanded[session.id]\`).
  - \`BTN.SQUARE\`: toggle the Right Diff panel.
  - \`BTN.LTRIGGER\` / \`BTN.RTRIGGER\`: toggle Organize mode (\`"By Space"\` <-> \`"By Status"\`) / cycle Machine filter (\`"All Hosts"\` -> \`"macOS"\` -> \`"Linux"\`, Phase 2).
  - \`BTN.START\`: spawn child sub-tab (\`"+ Tab"\`, Phase 3).
- Keep **idle frames at 0 HostOps**, streaming chunk updates \`<= 25/f\`, interactive peaks \`<= 45 ms\`, and live nodes \`<= 145\` so it runs at 60fps on Sony PSP 333MHz!

Verify with \`bun run check\`, \`bun run build\`, and \`bun run sim\`.`;

export const LODY_PHASE2_PROMPT = `Now add **3 Phase 2 features** onto your migrated Lody workspace without breaking ANY Phase 1 parity or performance/PSP budgets!

Check \`src/domain/lody-metrics.ts\` for \`MACHINE_FILTER_RECT\`, \`ARCHIVE_BTN_RECT\`, \`UNDO_ARCHIVE_RECT\`, \`APPROVE_ALL_RECT\`.

## Phase 2 Requirements

### 1. Machine OS Filter Cycle (\`MACHINE_FILTER_RECT\`)
- Render a filter button at \`MACHINE_FILTER_RECT\` (\`x: 76, y: 4, w: 68, h: 20\`) cycling \`machineFilter\`: \`"all"\` (\`"All Hosts"\`) -> \`"darwin"\` (\`"macOS"\`) -> \`"linux"\` (\`"Linux"\`) -> \`"all"\`.
- Pass \`machineFilter\` into \`buildVisibleSessionRows(...)\` so only sessions on matching machines render in the sidebar!

### 2. Archive Session + 3.0s Virtual Undo Toast
- Render an \`"Archive"\` button in the chat header at \`ARCHIVE_BTN_RECT\` (\`x: 422, y: 4, w: 54, h: 20\`).
- Tapping \`"Archive"\` archives the active session via \`transport.setArchived(activeId, true)\`, switches \`activeSessionId\` to the first remaining non-archived session, and displays an \`"Undo Archive"\` toast button at \`UNDO_ARCHIVE_RECT\` (\`x: 348, y: 240, w: 124, h: 26\`) for **3.0 virtual seconds** using \`after(3.0, ...)\`.
- Tapping \`"Undo Archive"\` before 3.0s cancels the timer, restores the session via \`transport.setArchived(archivedId, false)\`, selects it again, and hides the toast!
- After 3.0 virtual seconds without tapping, auto-hide the toast!

### 3. Batch "Approve All" Action (\`APPROVE_ALL_RECT\`)
- Whenever 1 or more non-archived sessions have \`pendingApproval\`, render an \`"Approve All (" + count + ")"\` button at \`APPROVE_ALL_RECT\` (\`x: 4, y: 246, w: 140, h: 22\`).
- Tapping it calls \`transport.approveAllPending()\`, clearing ALL pending approvals across every session simultaneously and hiding the button once count hits 0!

Make sure ALL Phase 1 features, 0 idle HostOps, live node cap, and PSP 333MHz 60fps pass cleanly.
Run \`bun run check\`, \`bun run build\`, and \`bun run sim\`.`;

export const LODY_PHASE3_PROMPT = `Now execute **Phase 3 (Concurrent Multi-Session Streaming, Auto-Draining Queue & Child Sub-Tab Composition)** on top of your Phase 1 + Phase 2 Pocket Lody workspace without breaking ANY prior parity or performance/PSP budgets!

Check \`src/domain/lody-metrics.ts\` for \`PIN_SPLIT_BTN_RECT\` (\`x: 262, y: 4, w: 46, h: 20\`), \`NEW_TAB_BTN_RECT\` (\`x: 312, y: 4, w: 52, h: 20\`), \`DIFF_ACCEPT_RECT(index)\`, \`DIFF_REJECT_RECT(index)\`, and \`src/domain/lody-transport.ts\` for \`transport.spawnChildSession(activeId)\`.

## Phase 3 Requirements

### 1. Concurrent Multi-Session Streaming & Per-Session UI State Isolation
- Starting \`Send Turn\` on \`sess-1\` and immediately switching to \`sess-3\` mid-stream to also start \`Send Turn\` MUST allow BOTH streams to complete independently without cross-contaminating messages!
- Track \`toolExpanded\` **per session ID** (\`Record<string, boolean>\`), NOT as one global boolean, so expanding a tool card in one session never mutates another session's collapsed state.

### 2. Automatic Queued-Turn Drain When Active Stream Finishes
- Whenever a session has queued sends in \`pendingSends[sessionId]\` and transitions from \`executionState === "busy"\` back to \`"idle"\` (or \`"approval"\`), automatically pop the first queued message (\`transport.withdrawQueued(sessionId, first.id)\`) and dispatch it via \`transport.sendTurn(sessionId, first.text)\`!
- Keep manual \`"Withdraw"\` working when tapped before the active stream finishes.

### 3. Spawn Child Sub-Tab, Cascading Tree Archive/Undo & Idempotent Approvals
- Render a \`"+ Tab"\` button in the chat header at \`NEW_TAB_BTN_RECT\` (\`x: 312, y: 4, w: 52, h: 20\`).
- Tapping \`"+ Tab"\` calls \`transport.spawnChildSession(activeSessionId)\` — adding a nested child session (\`"Sub-tab 1"\`, \`"Sub-tab 2"\`, ...) under the root session in \`"By Space"\` mode.
- Collapsing a parent session MUST hide both pre-existing and newly spawned child tabs; toggling \`"By Space"\` -> \`"By Status"\` -> \`"By Space"\` MUST preserve \`collapsedByOpener\`; and pressing \`BTN.DOWN\` / \`BTN.UP\` MUST navigate strictly over the currently visible rows (skipping collapsed children!).
- **Cascading Tree Archive + Atomic Undo**: Archiving a parent session (e.g. \`sess-1\`) MUST atomically archive **BOTH** the parent AND every descendant child session (\`openedByRowSessionId === parent.id\`, e.g. \`Auth sub-tab\` and \`Sub-tab 1\`) via \`transport.setArchived(id, true)\` so zero orphaned children remain in the sidebar! Tapping \`"Undo Archive"\` within 3.0s MUST restore **the entire archived group** (parent + all children) atomically and re-select the parent!
- **Approve Idempotency**: Rapidly double-tapping \`Approve\` (even during an exit animation) MUST resolve the approval at most ONCE — never duplicating \`"Approved: ..."\` in the transcript!

### 4. Interactive Diff Hunk Resolution (\`Accept\` / \`Reject\`) & Workspace Reflow
- Inside the Right Diff panel (\`x: 348..480, y: 28..238\`), track pending (unresolved) diff files per session:
  - Display \`"Diff (" + pendingDiffs.length + ")"\` and live aggregate delta \`"+" + sumAdded + " -" + sumRemoved\` (e.g. \`"+61 -15"\` initially on \`sess-1\`).
  - Render each pending diff file row \`index\` starting at \`y = 52 + index * 46\` with its \`path\`, \`+added -removed\`, and two high-priority buttons at \`DIFF_ACCEPT_RECT(index)\` (\`"Accept"\`) and \`DIFF_REJECT_RECT(index)\` (\`"Reject"\`).
  - Tapping \`"Accept"\` or \`"Reject"\` removes that file from the session's pending diff list (updating \`"Diff (N)"\` and \`"+sumAdded -sumRemoved"\` immediately, e.g. \`"Diff (1)"\` & \`"+19 -4"\`) and appends a confirmation line (\`"Accepted: " + file.path\` or \`"Rejected: " + file.path\`) to the session's visible transcript!
- When the Right Diff panel is open, the Chat Workspace MUST shrink cleanly to \`x: 148..348\` so zero transcript cards or buttons overlap the Right Diff panel (\`x >= 348\`).

### 5. Dual-Pane Split Pin Mode (\`Pin\` / \`Unpin\`) & Leak-Free Concurrency
- Render a \`"Pin"\` toggle button in the chat header at \`PIN_SPLIT_BTN_RECT\` (\`x: 262, y: 4, w: 46, h: 20\`).
- Tapping \`"Pin"\` pins the current \`activeSessionId\` into the **left split pane** (\`x: 148..314\`, button label changes to \`"Unpin"\`). Selecting any other session in the sidebar (e.g. \`sess-3\`) renders that active session in the **right split pane** (\`x: 314..480\`) side-by-side with the pinned session — BOTH panes display their session title and live messages simultaneously with zero horizontal overlap!
- Tapping \`"Unpin"\` clears the pinned session and returns to single-pane layout.
- Rapidly switching sessions 5+ times and toggling Split/Diff MUST leave **0 leaked timers/HostOps** on idle frames (\`<= 1/f\`, \`liveNodes <= 145\`).

Run \`bun run check\`, \`bun run build\`, and \`bun run sim\` and confirm zero idle HostOps and bounded live nodes.`;
