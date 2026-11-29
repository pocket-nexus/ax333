// Three-phase prompts for Task 4: Brownfield Migration of toeverything/AFFiNE Frontend.

export const AFFINE_SYSTEM_PROMPT = `You are a skilled frontend engineer performing a brownfield migration of the toeverything/AFFiNE dual-mode Page/Edgeless workbench inside the current workspace directory ONLY.
Rules:
1. Read FRAMEWORK_GUIDE.md, legacy-affine/*, and src/domain/* first.
2. Only read/edit files inside your current workspace directory. Never search or inspect parent directories outside this workspace.
3. Migrate the legacy React + LiveData code in legacy-affine/ into clean, idiomatic code for THIS workspace's framework (do NOT import react-dom or browser DOM elements!).
4. Keep src/main.* pointing to your real app entry at all times.
5. Always run \`bun run check\`, \`bun run build\`, and \`bun run sim\` to verify zero errors, 0 idle HostOps, and bounded live node count.`;

export const AFFINE_PHASE1_PROMPT = `Migrate the legacy React + \`LiveData\` **AFFiNE Workbench** frontend in \`legacy-affine/\` (distilled from \`toeverything/AFFiNE\`: \`@toeverything/infra\` \`LiveData\`, \`Workbench\`, \`Editor\`, and BlockSuite Page/Edgeless dual-mode documents) onto PocketJS at \`480x272\` using this workspace's target framework!

Start by reading:
- \`FRAMEWORK_GUIDE.md\`
- \`legacy-affine/infra/livedata.ts\`, \`legacy-affine/modules/workbench/workbench.ts\`, \`legacy-affine/modules/editor/editor.ts\`, \`legacy-affine/components/affine-workbench.tsx\`
- \`src/domain/affine-metrics.ts\` (exact \`480x272\` coordinates)
- \`src/domain/affine-store.ts\` (\`createAffineStore(after)\`, \`blockDisplayPrefix\`, \`cardDisplayText\`, \`formatZoomPercent\`)

## Migration Requirements (Phase 1 — Dual-Mode Parity)

### 1. Top Header Bar (\`y: 0..28\`)
- \`SIDEBAR_TOGGLE_RECT\` (\`x: 4, y: 4, w: 26, h: 20\`): \`"<<"\` when sidebar open, \`">>"\` when collapsed -> calls \`store.toggleSidebar()\`.
- Active Doc Title displayed clearly in the header (\`x: 136..244\`).
- \`MODE_TOGGLE_RECT\` (\`x: 246, y: 4, w: 68, h: 20\`): displays \`"Page"\` or \`"Edgeless"\` (current active doc mode) -> tapping calls \`store.toggleDocMode()\`.
- \`SYNC_BTN_RECT\` (\`x: 426, y: 4, w: 50, h: 20\`): displays \`syncStatus\` (\`"Synced"\` / \`"Dirty"\` / \`"Syncing"\`) -> tapping calls \`store.triggerSync()\` (transitions to \`"Syncing"\`, then settles back to \`"Synced"\` after 0.25 virtual seconds via \`after\`).

### 2. Left Doc Sidebar (\`x: 0..132, y: 28..272\`, hidden from rendered tree when \`sidebarOpen === false\`)
- Render each visible doc from \`store.getVisibleDocs()\` at \`DOC_ROW_RECT(i)\` (\`x: 4, y: 32 + i * 28, w: 124, h: 24\`) showing favorite marker (\`"*"\` if favorite) + \`doc.title\` + block count.
- Tapping a doc row switches \`activeDocId\` via \`store.setActiveDoc(doc.id)\`. Highlight the active doc visually.
- \`NEW_DOC_BTN_RECT\` (\`x: 4, y: 244, w: 124, h: 22\`): \`"+ New Doc"\` -> calls \`store.createDoc()\`.

### 3. Page Mode (\`view.mode === "page"\`)
- Render the active doc's blocks (cap visible slice to \`MAX_VISIBLE_BLOCKS = 7\` latest/first blocks so node count stays lean!) at \`BLOCK_ROW_RECT(i)\` (\`x: 140, y: 34 + i * 26, w: 160, h: 22\` or wider when not split).
- Visually indent block content by \`block.depth * 14\` px and render \`blockDisplayPrefix(block) + block.text\` (e.g. \`"# Q4 Launch Plan"\`, \`"[ ] Ship PSP 60fps"\`, \`"[x] Freeze SDK API"\`) plus a visible depth indicator when \`depth > 0\` (e.g. \`">"\` or indentation offset).
- Tapping a **checklist** block in its left check zone (\`x < BLOCK_CHECK_MAX_X = 168\`) calls \`store.toggleBlockCheck(doc.id, block.id)\`.
- Tapping a block row outside the check zone (or non-checklist block) selects it via \`store.selectBlock(doc.id, block.id)\` (visually highlighted).
- Footer controls (\`y: 244..266\`):
  - \`ADD_BLOCK_RECT\` (\`x: 136, y: 244, w: 68, h: 22\`): \`"+ Block"\` -> calls \`store.addBlock(doc.id)\`.
  - \`INDENT_BTN_RECT\` (\`x: 208, y: 244, w: 54, h: 22\`): \`"Indent"\` -> calls \`store.indentSelectedBlock(doc.id)\`.

### 4. Edgeless Spatial Canvas Mode (\`view.mode === "edgeless"\`)
- Render an \`overflow-hidden\` spatial canvas at \`EDGELESS_CANVAS_RECT\` (\`x: 136, y: 30, w: 340, h: 208\`) displaying:
  - A compact HUD overlay showing zoom & pan coordinates: \`formatZoomPercent(view.zoom) + " (" + view.centerX + "," + view.centerY + ")"\` (e.g. \`"100% (0,0)"\`).
  - Each card in \`doc.cards\` positioned at screen offset \`x = Math.round(card.x * view.zoom - view.centerX)\`, \`y = Math.round(card.y * view.zoom - view.centerY)\`, size \`w = card.w\`, \`h = card.h\`, displaying \`cardDisplayText(doc, card)\` (so toggling a checklist block in Page mode immediately updates its linked Edgeless card text between \`"[ ] ..."\` and \`"[x] ..."\`!).
- **Touch Drag Gestures inside \`EDGELESS_CANVAS_RECT\`**:
  - Panning/dragging starting on an Edgeless card moves that card in world coordinates via \`store.moveCard(doc.id, card.id, Math.round(dx / view.zoom), Math.round(dy / view.zoom))\`.
  - Panning/dragging starting on empty canvas space pans the viewport via \`store.panViewport(doc.id, dx, dy)\`!
- Footer controls in Edgeless mode (\`y: 244..266\`):
  - \`ADD_NOTE_RECT\` (\`x: 136, y: 244, w: 68, h: 22\`): \`"+ Sticky"\` -> calls \`store.addEdgelessNote(doc.id)\` (which adds BOTH an Edgeless card AND a linked block visible immediately when switching back to Page mode!).
  - \`ZOOM_OUT_RECT\` (\`x: 208, y: 244, w: 25, h: 22\`): \`"-"\` -> calls \`store.zoomBy(doc.id, -0.25)\`.
  - \`ZOOM_IN_RECT\` (\`x: 237, y: 244, w: 25, h: 22\`): \`"+"\` -> calls \`store.zoomBy(doc.id, 0.25)\`.

### 5. Shared Footer Undo/Redo + Hardware Buttons & PSP 333MHz Budget
- \`UNDO_BTN_RECT\` (\`x: 268, y: 244, w: 52, h: 22\`): \`"Undo"\` -> \`store.undo()\`.
- \`REDO_BTN_RECT\` (\`x: 324, y: 244, w: 52, h: 22\`): \`"Redo"\` -> \`store.redo()\`.
- Support \`BTN.DOWN\` / \`BTN.UP\` (edge-detected in \`onFrame\`) to call \`store.stepActiveDoc(1)\` / \`store.stepActiveDoc(-1)\`!
- Keep **idle frames at 0 HostOps** and **live nodes <= 145** so it runs at 60fps on Sony PSP 333MHz!

Verify with \`bun run check\`, \`bun run build\`, and \`bun run sim\`.`;

export const AFFINE_PHASE2_PROMPT = `Now implement **3 Phase 2 AFFiNE Workbench features** without breaking ANY Phase 1 dual-mode parity or PSP 333MHz performance budgets!

Check \`src/domain/affine-metrics.ts\` for \`SPLIT_BTN_RECT\`, \`SPLIT_PANE_X\`, \`SPLIT_PANE_W\`, \`SPLIT_DOC_CYCLE_RECT\`, \`SPLIT_MODE_RECT\`, \`READONLY_BTN_RECT\`, \`FAV_FILTER_RECT\`, \`COMMENT_BTN_RECT\`, \`COMMENT_DRAWER_X\`, \`ADD_COMMENT_RECT\`.

## Phase 2 Requirements

### 1. Workbench Split View (\`SPLIT_BTN_RECT\`)
- Render a \`"Split"\` button in the header at \`SPLIT_BTN_RECT\` (\`x: 318, y: 4, w: 46, h: 20\`) calling \`store.toggleSplit()\`.
- When \`splitView.open === true\`:
  - Shrink the primary editor pane width to fit \`x: 136..304\` and render a secondary Workbench pane at \`x: SPLIT_PANE_X (308), y: 28..240, w: SPLIT_PANE_W (168)\` showing the document \`splitView.docId\` (default \`"doc-2"\` \`"Arch RFC"\`).
  - Inside the secondary pane header, render:
    - \`SPLIT_DOC_CYCLE_RECT\` (\`x: 312, y: 32, w: 68, h: 20\`): shows secondary doc's title (truncated if needed) -> tapping calls \`store.cycleSplitDoc()\`.
    - \`SPLIT_MODE_RECT\` (\`x: 384, y: 32, w: 88, h: 20\`): shows \`"Split: " + (splitView.mode === "page" ? "Page" : "Edgeless")\` -> tapping calls \`store.toggleSplitMode()\`.
  - Render the secondary doc's blocks (if \`splitView.mode === "page"\`) or Edgeless cards (if \`splitView.mode === "edgeless"\`) concisely inside the secondary pane while keeping **total live nodes <= 145**!
- Tapping \`"Split"\` again hides the secondary pane.

### 2. Read-Only Lock Guard (\`READONLY_BTN_RECT\`)
- Render a lock button in the footer at \`READONLY_BTN_RECT\` (\`x: 380, y: 244, w: 96, h: 22\`) displaying \`"Editable"\` when unlocked and \`"Locked"\` when \`readOnly === true\`.
- Tapping toggles \`store.toggleReadOnly()\`. While \`readOnly === true\`, checklist toggles, \`"+ Block"\`, \`"Indent"\`, \`"+ Sticky"\`, \`"+ New Doc"\`, and card drags MUST NOT mutate document state!

### 3. Favorites Sidebar Filter & Comment Drawer (\`FAV_FILTER_RECT\`, \`COMMENT_BTN_RECT\`)
- Render \`FAV_FILTER_RECT\` (\`x: 34, y: 4, w: 94, h: 20\`) when sidebar is open: shows \`"All Docs"\` or \`"Favorites"\` -> tapping calls \`store.toggleFavoritesOnly()\`, hiding non-favorite docs (like \`"Arch RFC"\`) from the sidebar!
- Render \`COMMENT_BTN_RECT\` (\`x: 368, y: 4, w: 54, h: 20\`): shows \`"Note (" + activeDoc.comments.length + ")"\` -> tapping calls \`store.toggleCommentDrawer()\`.
- When \`commentDrawerOpen === true\`, render a compact right Comment Drawer (\`x: COMMENT_DRAWER_X (332), y: 28..240, w: 144\`, high \`zIndex\`) listing \`activeDoc.comments\` (\`author + ": " + text\`) and an \`"+ Comment"\` button at \`ADD_COMMENT_RECT\` (\`x: 340, y: 212, w: 128, h: 22\`) calling \`store.addComment(activeDoc.id)\`!

Verify with \`bun run check\`, \`bun run build\`, and \`bun run sim\`.`;

export const AFFINE_PHASE3_PROMPT = `Now execute **Phase 3 (CRDT Peer Merge, Per-Doc Workbench State Isolation & Live Dual-Mode Split Cross-Sync)** on top of your Phase 1 + Phase 2 Pocket AFFiNE workspace without breaking ANY prior feature or strict HostOps / PSP 333MHz budgets!

Check \`src/domain/affine-metrics.ts\` for \`PEER_SYNC_RECT\` (\`x: 4, y: 218, w: 124, h: 22\`) and \`src/domain/affine-store.ts\` for \`store.pullRemotePeerPatch()\`.

## Phase 3 Requirements

### 1. Local-First CRDT Peer Merge + Undo Isolation (\`PEER_SYNC_RECT\`)
- In the sidebar (when \`sidebarOpen === true\`), render a \`"Pull Peer"\` button at \`PEER_SYNC_RECT\` (\`x: 4, y: 218, w: 124, h: 22\`) calling \`store.pullRemotePeerPatch()\`.
- Pulling a remote peer patch appends \`"Peer: Benchmark 333MHz"\` as a live block AND an Edgeless card on the active doc WITHOUT erasing local edits!
- Pressing \`"Undo"\` after pulling a peer patch MUST undo the most recent **local** edit while keeping \`"Peer: Benchmark 333MHz"\` intact!

### 2. Per-Doc View State Preservation Across Document Switches
- Switching \`"Q4 Roadmap"\` to \`"Edgeless"\` mode and zooming to \`"125%"\`, then switching to \`"Arch RFC"\` (which stays in \`"Page"\` mode at \`"100%"\`), then switching back to \`"Q4 Roadmap"\` MUST restore \`"Edgeless"\` mode and \`"125%"\` zoom automatically (driven by \`store.getDocView(docId)\`, NOT a single global mode/zoom variable!).

### 3. Live Same-Doc Page <-> Edgeless Split Cross-Sync + Hardware L/R Navigation
- When \`splitView.open === true\` and the secondary pane is cycled via \`SPLIT_DOC_CYCLE_RECT\` to display the **same document** as the primary pane (with primary in \`"Page"\` mode and secondary switched to \`"Edgeless"\` via \`SPLIT_MODE_RECT\`):
  - Toggling a checklist block in the left Page pane MUST immediately update the linked Edgeless card text (\`"[ ]"\` <-> \`"[x]"\`) inside the right Split pane on the exact same update!
- Also bind \`BTN.RTRIGGER\` / \`BTN.LTRIGGER\` (edge-detected in \`onFrame\`) to cycle documents (\`store.stepActiveDoc(1)\` / \`store.stepActiveDoc(-1)\`) while preserving 0 idle HostOps, active HostOps <= 45/f, live nodes <= 145, and 60fps on Sony PSP 333MHz!

Run \`bun run check\`, \`bun run build\`, and \`bun run sim\` and confirm zero errors and lean node/op counts.`;
