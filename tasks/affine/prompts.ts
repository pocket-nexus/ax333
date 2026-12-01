// Three-phase prompts for Task 4: toeverything/AFFiNE Edgeless Infinite Spatial Canvas.

export const AFFINE_SYSTEM_PROMPT = `You are a skilled frontend engineer implementing the toeverything/AFFiNE Edgeless infinite spatial whiteboard inside the current workspace directory ONLY.
Rules:
1. Read FRAMEWORK_GUIDE.md, legacy-affine/*, and src/domain/* first.
2. Only read/edit files inside your current workspace directory. Never search or inspect parent directories outside this workspace.
3. Implement all interactive canvas state (camera, viewport culling, selection, drag, live connectors, marquee, frame parenting, undo/redo) idiomatically using THIS workspace's framework (do NOT import react-dom or browser DOM elements!).
4. Keep src/main.* pointing to your real app entry at all times.
5. Always run \`bun run check\`, \`bun run build\`, and \`bun run sim\` to verify zero errors, 0 idle HostOps, lean drag HostOps, and bounded live node count.`;

export const AFFINE_PHASE1_PROMPT = `Build **AFFiNE Edgeless** — a crisp, 60fps infinite spatial whiteboard at \`480x272\` (native Sony PSP landscape) distilled from \`toeverything/AFFiNE\`'s BlockSuite Edgeless surface — using this workspace's target framework!

Start by reading:
- \`FRAMEWORK_GUIDE.md\`
- \`legacy-affine/infra/livedata.ts\`, \`legacy-affine/edgeless/gfx-controller.ts\`, \`legacy-affine/edgeless/edgeless-canvas.tsx\`
- \`src/domain/edgeless-metrics.ts\` (exact \`480x272\` HUD, Inspector, Floating Tool Dock rects, \`MIN_NODE_W\`, \`MIN_NODE_H\`, \`SNAP_THRESHOLD_PX\`, \`RESIZE_HANDLE_SIZE\`)
- \`src/domain/edgeless-model.ts\` (pure seed data types ONLY: light Aqua \`NODE_COLORS\`, \`LiveData\`, \`seedEdgelessScene\`, \`cloneScene\`, \`formatZoomPercent\`)
- \`src/domain/theme.ts\` — **Mac OS X Aqua** studio visual tokens (\`AQUA_CANVAS\`: pure static PocketJS Tailwind class strings for light drafting surface, brushed-metal floating HUD/dock, glossy blue/silver capsules, and shadowed frames/cards — zero PocketUI runtime components!).

Note: \`src/domain/edgeless-model.ts\` provides ONLY pure seed data — **YOU must implement all spatial math & reactive canvas state in your framework**: world↔screen projection (\`sx = (wx - cam.cx) * cam.zoom\`, \`sy = (wy - cam.cy) * cam.zoom\`), viewport culling, top-most zOrder hit-testing, orthogonal 2px connector routing whose endpoints touch source/target card borders, fit-all camera computation, drag/pan gestures, and undo/redo history (where any new edit clears the Redo stack)!

## Visual & Functional Requirements (Phase 1)

### 1. Spatial Infinite Canvas (\`480x272\`, Mac OS X Aqua Light Studio Surface — Graded!) & Viewport Culling
- Style the canvas and chrome in authentic **Mac OS X Aqua** using \`AQUA_CANVAS\` from \`src/domain/theme.ts\` (\`#eef2f7\` crisp light studio canvas, brushed-metal floating title pill / inspector / tool dock with glossy Aqua capsules, crisp white frames, and pastel shadowed sticky cards). Do NOT fall back to dark-mode Tailwind classes!
- Smoothly animate camera transitions (\`-\`, \`+\`, \`Fit\`, and button pan/zoom) over ~10–15 frames (stopping cleanly when settled so idle frames emit 0 HostOps!).
- Initialize scene from \`seedEdgelessScene()\` (3 frames, 16 sticky cards, 4 connectors) and camera \`{ cx: 0, cy: 0, zoom: 1.0 }\`.
- **CRITICAL — Viewport Culling**: Implement screen-space intersection culling and render ONLY frames and cards intersecting the \`480x272\` viewport! Off-screen cards (like \`"Offscreen Telemetry"\` at \`x: 540\`) MUST NOT be in the rendered tree at initial camera \`(0, 0, 1.0)\` so total \`liveNodes <= 145\`!
- **Frames** (rendered behind connectors & cards): use \`AQUA_CANVAS.frame\` (\`flex-col\`, crisp white card with shadow) at projected screen rect \`((f.x - cx)*zoom, (f.y - cy)*zoom, f.w*zoom, f.h*zoom)\` with a 2px top \`frame.border\` accent bar and brushed-metal header (\`AQUA_CANVAS.frameHeader\`, \`FRAME_HEADER_H = 22\`) displaying \`frame.title\` (\`"Core Pipeline"\`, \`"PSP 333MHz"\`).
- **Live Orthogonal Connectors**: For each edge in \`scene.edges\`, compute 2px-thick orthogonal elbow segments in screen space whose endpoints touch the source and target card borders (e.g. east-to-west or shortest-side N/S/E/W ports) and render them with \`AQUA_CANVAS.connectorColor\` / \`AQUA_CANVAS.connectorHighlight\`! When any connected node moves, resizes, or zooms, its connector segments MUST re-route live and stay geometrically attached to both cards!
- **Sticky Cards** (sorted by ascending \`zOrder\`): use \`AQUA_CANVAS.card\` / \`cardSelected\` (\`flex-col\`) at projected screen rect styled with \`NODE_COLORS[node.colorIndex]\` (\`bg\`, top 3px \`accent\` stripe, \`titleClass\` dark bold text, and compact \`tagBg\` + \`tagTextClass\` pill displaying \`"RX"\`, \`"DOC"\`, \`"VM"\`, \`"GPU"\`, \`"CRDT"\`, \`"OPS"\`).

### 2. Top-Left HUD & Top-Right Minimap
- \`TITLE_PILL_RECT\` (\`x: 8, y: 6, w: 152, h: 20\`): brushed-metal Aqua pill (\`AQUA_CANVAS.titlePill\`) displaying \`"Edgeless " + scene.nodes.length + "N " + scene.edges.length + "E"\` (e.g. \`"Edgeless 16N 4E"\`).
- \`UNDO_BTN_RECT\` (\`x: 164, y: 6, w: 44, h: 20\`): Aqua glass capsule \`"Undo"\` — restores previous scene snapshot from your Undo stack (and pushes current to Redo).
- \`REDO_BTN_RECT\` (\`x: 212, y: 6, w: 44, h: 20\`): Aqua glass capsule \`"Redo"\` — re-applies undone scene snapshot. Any new mutating edit after Undo MUST clear the Redo stack!
- \`MINIMAP_RECT\` (\`x: 396, y: 6, w: 76, h: 44\`): Aqua radar panel (\`AQUA_CANVAS.minimap\`) showing a scaled glossy blue viewport indicator rectangle (\`AQUA_CANVAS.minimapViewport\`) reflecting current \`(cam.cx, cam.cy, cam.zoom)\` (keep minimap lean: 2–3 nodes total so liveNodes stays well under 145!).

### 3. Bottom Floating AFFiNE Tool Dock (\`DOCK_RECT\`, high \`zIndex\`)
- \`TOOL_SELECT_RECT\` (\`x: 14, y: 242, w: 56, h: 24\`): \`"Select"\` (active by default, highlighted).
- \`TOOL_HAND_RECT\` (\`x: 74, y: 242, w: 50, h: 24\`): \`"Hand"\` — switches to hand-pan tool.
- \`TOOL_NOTE_RECT\` (\`x: 128, y: 242, w: 56, h: 24\`): \`"+ Note"\` — pushes undo snapshot (clearing Redo), appends a new card (\`"Note 1"\`, \`"Note 2"\`, ..., tag \`"NEW"\`, \`w: 94, h: 44\`) centered in the current viewport, and selects it!
- \`TOOL_LINK_RECT\` (\`x: 188, y: 242, w: 50, h: 24\`): \`"Link"\` — switches to connector-linking tool: tapping a source card sets \`linkFromId\`, then tapping a different target card pushes undo snapshot, appends a new edge \`{ id, fromId, toId }\` to \`scene.edges\`, clears \`linkFromId\`, and returns to \`"select"\`!
- \`ZOOM_OUT_RECT\` (\`x: 306, y: 242, w: 26, h: 24\`): \`"-"\` — decreases \`cam.zoom\` by \`0.25\` (clamped \`0.25..2.0\`).
- \`ZOOM_LABEL_RECT\` (\`x: 334, y: 242, w: 48, h: 24\`): displays \`formatZoomPercent(cam.zoom)\` (e.g. \`"100%"\`, \`"125%"\`); tapping resets zoom to \`1.0\`.
- \`ZOOM_IN_RECT\` (\`x: 384, y: 242, w: 26, h: 24\`): \`"+"\` — increases \`cam.zoom\` by \`0.25\` (clamped \`0.25..2.0\`).
- \`FIT_BTN_RECT\` (\`x: 416, y: 242, w: 50, h: 24\`): \`"Fit"\` — computes bounding box of all frames & nodes and smoothly sets camera so ALL 16 cards & 3 frames fit inside the \`480x272\` viewport simultaneously!

### 4. Canvas Gestures & Floating Selection Inspector
- **In \`"select"\` mode**:
  - Tapping a card selects it (\`selectedIds = [node.id]\`); tapping empty canvas clears selection.
  - Dragging a card (unrestricted 2D pan — omit \`axis\` on \`createGesture\`!) smoothly updates that card's world \`(x, y)\` by \`dx / cam.zoom, dy / cam.zoom\` AND re-routes its connected edges live! Push ONE undo snapshot at drag start (not every frame!).
- **In \`"hand"\` mode**:
  - Dragging anywhere on the canvas pans the camera smoothly (\`cx -= dx / zoom, cy -= dy / zoom\`) so dragging left reveals off-screen cards like \`"Offscreen Telemetry"\` and culls cards leaving the viewport!
- **Floating Selection Inspector Bar** (mounted ONLY when \`selectedIds.length > 0\`, high \`zIndex\`):
  - \`INSP_COLOR_RECT\` (\`x: 88, y: 212, w: 56, h: 22\`): \`"Color"\` — pushes undo snapshot and cycles \`colorIndex = (colorIndex + 1) % NODE_COLORS.length\` on selected node(s).
  - \`INSP_DUP_RECT\` (\`x: 148, y: 212, w: 48, h: 22\`): \`"Dup"\` — pushes undo snapshot, duplicates selected node(s) offset by \`(+20, +16)\` with \`title + " Copy"\`, and selects the copies.
  - \`INSP_DEL_RECT\` (\`x: 316, y: 212, w: 52, h: 22\`): \`"Del"\` — pushes undo snapshot, removes selected node(s) AND any edges referencing them, and clears selection.

### 5. Performance & PSP 333MHz Discipline
- Keep **idle frames at 0 HostOps**, active drag/pan HostOps \`<= 25/f\`, and total \`liveNodes <= 145\` so it runs at 60fps on Sony PSP 333MHz!

Verify with \`bun run check\`, \`bun run build\`, and \`bun run sim\`.`;

export const AFFINE_PHASE2_PROMPT = `Now implement **3 Phase 2 AFFiNE Edgeless features** without breaking ANY Phase 1 behavior or PSP 333MHz performance budgets!

Check \`src/domain/edgeless-metrics.ts\` for \`TOOL_FRAME_RECT\`, \`INSP_LOCK_RECT\`, \`FRAME_HEADER_H\`.

## Phase 2 Requirements

### 1. Marquee Rubber-Band Multi-Select & Group Drag
- In \`"select"\` mode, dragging starting on **empty canvas** (not on a card or frame header) draws a crisp translucent selection marquee box from \`(startX, startY)\` to \`(curX, curY)\`.
- On drag end (or live during drag), select ALL visible cards whose screen rect intersects the marquee rectangle!
- When \`selectedIds.length > 1\`, show \`selectedIds.length + " sel"\` inside the top-left HUD or inspector (e.g. \`"2 sel"\`).
- Dragging ANY selected card while multiple cards are selected MUST move **all unlocked selected cards together as a rigid group** (updating all their attached connectors live!), and \`"Color"\` / \`"Dup"\` / \`"Del"\` operate on the entire multi-selection atomically with a single Undo step!

### 2. Frame Containment Parenting & \`"+ Frame"\` Tool (\`TOOL_FRAME_RECT\`)
- Render \`"+ Frame"\` in the bottom dock at \`TOOL_FRAME_RECT\` (\`x: 242, y: 242, w: 58, h: 24\`) — pushes undo snapshot and adds a new frame (\`"Frame 1"\`, \`w: 180, h: 110\`) near the center of the current viewport.
- In \`"select"\` mode, dragging a frame's header bar (top \`Math.max(16, FRAME_HEADER_H * cam.zoom)\` px of the frame's screen rect) moves that frame AND **moves every unlocked child card whose \`frameId === frame.id\` in lockstep**, re-routing their attached connectors live!

### 3. Node Lock Guard (\`INSP_LOCK_RECT\`)
- Render \`INSP_LOCK_RECT\` (\`x: 258, y: 212, w: 54, h: 22\`) inside the Selection Inspector Bar displaying \`"Lock"\` (or \`"Unlock"\` if the selected node is locked).
- Tapping toggles \`node.locked\` on selected node(s) (pushed to Undo).
- Locked cards display a \`"[L] "\` prefix before their title (e.g. \`"[L] QuickJS 8MB"\`).
- Attempting to drag or \`"Del"\` a locked card MUST be blocked (no position change and no deletion) until unlocked!

Verify with \`bun run check\`, \`bun run build\`, and \`bun run sim\`.`;

export const AFFINE_PHASE3_PROMPT = `Now execute **Phase 3 (Multi-Select Alignment, Dynamic Frame Reparenting, Z-Order Layering & Hardware Camera Controls)** on top of your Phase 1 + Phase 2 AFFiNE Edgeless canvas without breaking ANY prior feature or strict HostOps / PSP 333MHz budgets!

Check \`src/domain/edgeless-metrics.ts\` for \`INSP_ALIGN_RECT\`, \`INSP_FRONT_RECT\`, \`CAMERA_STEP_PX\`, \`ZOOM_STEP\`.

## Phase 3 Requirements

### 1. Multi-Select Horizontal Alignment + Atomic Undo (\`INSP_ALIGN_RECT\`)
- Render \`"Align"\` inside the Selection Inspector Bar at \`INSP_ALIGN_RECT\` (\`x: 200, y: 212, w: 54, h: 22\`).
- When \`selectedIds.length >= 2\`, tapping \`"Align"\` pushes a single Undo snapshot, aligns all unlocked selected cards to their **minimum \`y\`** coordinate (same row!), sorts them left-to-right by \`x\`, and spaces them cleanly without overlap (e.g. \`nextX = prev.x + prev.w + 14\`), re-routing connectors live!
- Pressing \`"Undo"\` atomically restores all aligned cards to their exact pre-align positions!

### 2. Dynamic Frame Containment Reparenting & Bring-to-Front Z-Order (\`INSP_FRONT_RECT\`)
- Whenever a card drag ends, check whether its center \`(node.x + node.w/2, node.y + node.h/2)\` lies inside any frame (preferring the top-most/last matching frame) and update \`node.frameId = frame ? frame.id : null\`!
  - Dropping a standalone card (like \`"Sync Engine"\`) inside \`"PSP 333MHz"\` (\`f-2\`) MUST reparent it so subsequently dragging \`"PSP 333MHz"\`'s header moves \`"Sync Engine"\` along with the frame!
  - Dragging a card out of its frame clears \`frameId = null\`.
- Render \`"Front"\` inside the Selection Inspector Bar at \`INSP_FRONT_RECT\` (\`x: 372, y: 212, w: 52, h: 22\`).
  - Tapping \`"Front"\` sets selected node(s)' \`zOrder = maxZOrder + 1\` so they render LAST (on top of overlapping siblings) and win hit-testing!

### 3. Interactive SE Resize Handle, Smart Alignment Snap Guides & Direct Minimap Navigation
- **SE Resize Handle**: When exactly 1 unlocked card is selected, render a \`RESIZE_HANDLE_SIZE = 10\` px handle at its bottom-right screen corner (\`rect.x + rect.w - 5, rect.y + rect.h - 5\`). Dragging starting within \`10px\` of that bottom-right corner resizes the card's \`(w, h)\` live (clamped to \`w >= MIN_NODE_W = 60, h >= MIN_NODE_H = 36\`, pushing 1 Undo snapshot at resize start, clearing Redo!), re-routes its attached connectors live so endpoints stay attached to the resized card border, and \`"Undo"\` restores the exact pre-resize dimensions!
- **Smart Alignment Snap Guides**: When dragging a card in \`"select"\` mode, if its \`x\` (left edge) or \`y\` (top edge) comes within \`SNAP_THRESHOLD_PX = 6\` world px of any other visible card's \`x\` or \`y\`, snap it cleanly to that exact coordinate and render a crisp 1px guide line while dragging (hide the guide on release so idle frames emit 0 HostOps!).
- **Direct Minimap Navigation**: Register a high-priority gesture on \`MINIMAP_RECT\` (\`x: 396, y: 6, w: 76, h: 44\`): tapping or dragging inside the minimap maps the local position across the world bounding box (\`x: 0..950, y: 0..380\`) and smoothly centers the live viewport camera on that world region (e.g., tapping the right side of the minimap pans over to \`"Archive Cluster"\` and un-culls \`"Offscreen Telemetry"\` directly without switching to the Hand tool!).

### 4. Full Gamepad Camera, Selection & Action Controls (\`BTN\`), Smooth Motion & 333MHz Budget
- **Smooth animated camera & transitions (Graded!)**: Camera pan, zoom (\`+\` / \`-\` / \`L\` / \`R\`), Minimap jump, and Fit-to-Screen (\`"Fit"\` / \`BTN.CIRCLE\`) MUST smoothly interpolate \`(cam.cx, cam.cy, cam.zoom)\` over ~10–15 frames (stopping cleanly when settled so idle frames emit **0 HostOps**!).
- **Full gamepad a11y (Graded!)**: In \`onFrame(buttons)\` / \`useFrame(buttons)\` (0 work when idle and camera settled):
  - \`BTN.RIGHT\` / \`BTN.LEFT\` / \`BTN.DOWN\` / \`BTN.UP\`: smoothly pan the camera by \`CAMERA_STEP_PX = 40\` world px on press, AND continue smoothly panning while held!
  - \`BTN.RTRIGGER\` / \`BTN.LTRIGGER\`: smoothly zoom in/out by \`ZOOM_STEP = 0.25\` (clamped \`0.25..2.0\`)!
  - \`BTN.CIRCLE\`: smoothly animate camera to Fit All!
  - \`BTN.SQUARE\`: cycle selection across visible nodes (showing the floating Selection Inspector)!
  - \`BTN.TRIANGLE\`: cycle Color on selected node(s) (or add \`"+ Note"\` if none selected)!
  - \`BTN.START\`: add \`"+ Note"\` centered in the current viewport and select it!
  - \`BTN.CROSS\`: Undo last scene change (or clear selection if undo stack is empty)!
- Confirm **0 idle HostOps**, **active drag HostOps <= 25/f**, **liveNodes <= 145**, and **60fps on Sony PSP 333MHz**!

Run \`bun run check\`, \`bun run build\`, and \`bun run sim\`.`;
