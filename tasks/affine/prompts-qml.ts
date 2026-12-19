// AFFiNE Edgeless prompts for the QML (Qt Quick 6) track, derived mechanically
// from the PocketJS prompts (prompts.ts): every behavioral, visual and numeric
// requirement is kept verbatim; only PocketJS/TypeScript API names are mapped to
// the transpiled domain modules (`.mjs`), the theme tokens + ThemeBox/ThemeText
// components, and QML / Pocket-module equivalents (see lib/qml-prompt-map.ts).

import { applyQmlMaps, QML_TOPMOST, type Mapping } from "../../lib/qml-prompt-map.ts";
import { AFFINE_PHASE1_PROMPT, AFFINE_PHASE2_PROMPT, AFFINE_PHASE3_PROMPT, AFFINE_SYSTEM_PROMPT } from "./prompts.ts";

const SYSTEM_MAPS: Mapping[] = [
  [
    "3. Implement all interactive canvas state (camera, viewport culling, selection, drag, live connectors, marquee, frame parenting, undo/redo) idiomatically using THIS workspace's framework (do NOT import react-dom or browser DOM elements!).",
    "3. Implement all interactive canvas state (camera, viewport culling, selection, drag, live connectors, marquee, frame parenting, undo/redo) idiomatically in QML / Qt Quick for THIS workspace (legacy-affine/* is reference only: do NOT import React, react-dom or browser DOM elements, and do not paint pixels yourself with `Canvas` / `ShaderEffect` / `QQuickPaintedItem`!).",
  ],
  ["0 idle HostOps, lean drag HostOps", "0 idle UI ops, lean drag UI ops"],
];

const PHASE1_MAPS: Mapping[] = [
  ["using this workspace's target framework!", "using QML / Qt Quick (this workspace's target stack)!"],
  ["- `src/domain/edgeless-metrics.ts`", "- `src/domain/edgeless-metrics.mjs`"],
  [
    "- `src/domain/edgeless-model.ts` (pure seed data types ONLY: light Aqua `NODE_COLORS`, `LiveData`, `seedEdgelessScene`, `cloneScene`, `formatZoomPercent`)",
    "- `src/domain/edgeless-model.mjs` (pure seed data ONLY — JavaScript module, types in its header comment: light Aqua `NODE_COLORS`, `LiveData`, `seedEdgelessScene`, `cloneScene`, `formatZoomPercent`)",
  ],
  [
    "- `src/domain/theme.ts` — **Mac OS X Aqua** studio visual tokens (`AQUA_CANVAS`: pure static PocketJS Tailwind class strings for light drafting surface, brushed-metal floating HUD/dock, glossy blue/silver capsules, and shadowed frames/cards — zero PocketUI runtime components!).",
    "- `src/domain/theme.mjs` — **Mac OS X Aqua** studio visual tokens (`AQUA_CANVAS`: plain style-token objects rendered with the provided `ThemeBox` / `ThemeText` components in `src/domain/`, for light drafting surface, brushed-metal floating HUD/dock, glossy blue/silver capsules, and shadowed frames/cards — no extra component libraries!).",
  ],
  [
    "Note: `src/domain/edgeless-model.ts` provides ONLY pure seed data — **YOU must implement all spatial math & reactive canvas state in your framework**:",
    "Note: `src/domain/edgeless-model.mjs` provides ONLY pure seed data — **YOU must implement all spatial math & reactive canvas state in QML / JavaScript**:",
  ],
  [
    "using `AQUA_CANVAS` from `src/domain/theme.ts` (`#eef2f7` crisp light studio canvas, brushed-metal floating title pill / inspector / tool dock with glossy Aqua capsules, crisp white frames, and pastel shadowed sticky cards). Do NOT fall back to dark-mode Tailwind classes!",
    "using `AQUA_CANVAS` from `src/domain/theme.mjs` (`#eef2f7` crisp light studio canvas, brushed-metal floating title pill / inspector / tool dock with glossy Aqua capsules, crisp white frames, and pastel shadowed sticky cards). Do NOT fall back to a dark theme!",
  ],
  ["idle frames emit 0 HostOps!", "idle frames emit 0 UI ops!"],
  [
    "use `AQUA_CANVAS.frame` (`flex-col`, crisp white card with shadow)",
    "use `AQUA_CANVAS.frame` (crisp white card with shadow)",
  ],
  [
    "render them with `AQUA_CANVAS.connectorColor` / `AQUA_CANVAS.connectorHighlight`!",
    "render each segment as a 2px-thick `Rectangle` colored `AQUA_CANVAS.connectorColor` / `AQUA_CANVAS.connectorHighlight`!",
  ],
  [
    "use `AQUA_CANVAS.card` / `cardSelected` (`flex-col`) at projected screen rect styled with `NODE_COLORS[node.colorIndex]` (`bg`, top 3px `accent` stripe, `titleClass` dark bold text, and compact `tagBg` + `tagTextClass` pill",
    "use `AQUA_CANVAS.card` / `cardSelected` at projected screen rect styled with `NODE_COLORS[node.colorIndex]` (`bg`, top 3px `accent` stripe, `titleText` dark bold text token, and compact `tagBg` + `tagText` pill",
  ],
  ["(`DOCK_RECT`, high `zIndex`)", `(\`DOCK_RECT\`, ${QML_TOPMOST})`],
  [
    "(unrestricted 2D pan — omit `axis` on `createGesture`!)",
    "(unrestricted 2D drag, e.g. `DragHandler { target: null }` or a `MouseArea` with `onPressed` / `onPositionChanged` / `onReleased`)",
  ],
  ["(mounted ONLY when `selectedIds.length > 0`, high `zIndex`):", `(present ONLY when \`selectedIds.length > 0\`, ${QML_TOPMOST}):`],
  ["Keep **idle frames at 0 HostOps**, active drag/pan HostOps `<= 25/f`", "Keep **idle frames at 0 UI ops**, active drag/pan UI ops `<= 25/f`"],
];

const PHASE2_MAPS: Mapping[] = [["Check `src/domain/edgeless-metrics.ts`", "Check `src/domain/edgeless-metrics.mjs`"]];

const PHASE3_MAPS: Mapping[] = [
  ["strict HostOps / PSP 333MHz budgets!", "strict UI-op / PSP 333MHz budgets!"],
  ["Check `src/domain/edgeless-metrics.ts`", "Check `src/domain/edgeless-metrics.mjs`"],
  ["(hide the guide on release so idle frames emit 0 HostOps!).", "(hide the guide on release so idle frames emit 0 UI ops!)."],
  [
    "Register a high-priority gesture on `MINIMAP_RECT` (`x: 396, y: 6, w: 76, h: 44`):",
    "Make `MINIMAP_RECT` (`x: 396, y: 6, w: 76, h: 44`) a topmost touch target handling press/drag:",
  ],
  ["idle frames emit **0 HostOps**!).", "idle frames emit **0 UI ops**!)."],
  [
    "In `onFrame(buttons)` / `useFrame(buttons)`",
    "In `Connections { target: Pocket; function onButtonPressed(button) { ... } }` (fires once per press; or an edge-detected `function onFrame(buttons)`)",
  ],
  ["**0 idle HostOps**, **active drag HostOps <= 25/f**", "**0 idle UI ops**, **active drag UI ops <= 25/f**"],
];

export const QML_AFFINE_SYSTEM_PROMPT = applyQmlMaps(AFFINE_SYSTEM_PROMPT, SYSTEM_MAPS, "affine/system");
export const QML_AFFINE_PHASE1_PROMPT = applyQmlMaps(AFFINE_PHASE1_PROMPT, PHASE1_MAPS, "affine/phase1");
export const QML_AFFINE_PHASE2_PROMPT = applyQmlMaps(AFFINE_PHASE2_PROMPT, PHASE2_MAPS, "affine/phase2");
export const QML_AFFINE_PHASE3_PROMPT = applyQmlMaps(AFFINE_PHASE3_PROMPT, PHASE3_MAPS, "affine/phase3");

if (import.meta.main) {
  console.log(
    QML_AFFINE_SYSTEM_PROMPT,
    "\n=====\n",
    QML_AFFINE_PHASE1_PROMPT,
    "\n=====\n",
    QML_AFFINE_PHASE2_PROMPT,
    "\n=====\n",
    QML_AFFINE_PHASE3_PROMPT,
  );
}
