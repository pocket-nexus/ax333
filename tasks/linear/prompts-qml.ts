// Pocket Linear prompts for the QML (Qt Quick 6) track, derived mechanically
// from the PocketJS prompts (prompts.ts): every behavioral, visual and numeric
// requirement is kept verbatim; only PocketJS/TypeScript API names are mapped to
// the transpiled domain modules (`.mjs`), the theme tokens + ThemeBox/ThemeText
// components, and QML / Pocket-module equivalents (see lib/qml-prompt-map.ts).

import { applyQmlMaps, type Mapping } from "../../lib/qml-prompt-map.ts";
import {
  LINEAR_PHASE1_PROMPT,
  LINEAR_PHASE2_PROMPT,
  LINEAR_PHASE3_PROMPT,
  LINEAR_SYSTEM_PROMPT,
} from "./prompts.ts";

const SYSTEM_MAPS: Mapping[] = [
  [
    "3. Use the framework configured for this workspace — do not bypass it with raw host ops.",
    "3. Use QML / Qt Quick as configured for this workspace — do not switch UI libraries or bypass Qt Quick by painting pixels yourself (`Canvas`, `ShaderEffect`, `QQuickPaintedItem`).",
  ],
  ["low idle HostOps", "low idle UI ops"],
];

const PHASE1_MAPS: Mapping[] = [
  ["- `src/domain/linear-metrics.ts` — exact `480x272` layout rects", "- `src/domain/linear-metrics.mjs` — exact `480x272` layout rects"],
  [
    "- `src/domain/linear-sync.ts` — deterministic mock sync client (`LinearSyncClient`, `seedIssues`, `nextStatus`, `nextPriority`, `statusCode`, `priorityCode`, `matchesView`, `matchesFilter`, `countByView`). Construct it with PocketJS's virtual clock: `new LinearSyncClient(after)`.",
    "- `src/domain/linear-sync.mjs` — deterministic mock sync client (`LinearSyncClient`, `seedIssues`, `nextStatus`, `nextPriority`, `statusCode`, `priorityCode`, `matchesView`, `matchesFilter`, `countByView`; JavaScript module, types in its header comment). Construct it with the Pocket virtual clock: `new LinearSyncClient(Pocket.after)`.",
  ],
  [
    "- `src/domain/theme.ts` — **Windows 98 Classic** visual tokens (`WIN98`: pure static PocketJS Tailwind class strings with 3D `bevel-*` borders and navy-to-sky titlebars — zero PocketUI runtime components!).",
    "- `src/domain/theme.mjs` — **Windows 98 Classic** visual tokens (`WIN98`: plain style-token objects rendered with the provided `ThemeBox` / `ThemeText` components in `src/domain/` — square 2-layer 3D `bevel` frames and navy-to-sky titlebar gradients — no extra component libraries!).",
  ],
  [
    "using the `WIN98` tokens from `src/domain/theme.ts` (`#c0c0c0` chrome, `#000080 -> #1084d0` navy titlebars, raised 3D `bevel-*` buttons, sunken white ListView well, cream `#ffffe1` pending/error wells, zero `rounded*` on beveled elements, zero overflow). Do NOT fall back to dark-mode Tailwind classes!",
    "using the `WIN98` tokens from `src/domain/theme.mjs` (`#c0c0c0` chrome, `#000080 -> #1084d0` navy titlebars, raised 3D beveled buttons, sunken white ListView well, cream `#ffffe1` pending/error wells, `radius: 0` on beveled elements, clipped overflow). Do NOT fall back to a dark theme!",
  ],
  [
    "(with padding on the wrapping `<View>`, NOT on leaf `<Text>`).",
    "(each `Text` inset inside its row, e.g. `x: 8` or more, so text never touches the row edge).",
  ],
  ["(high-priority tap gestures):", "(high-priority tap targets):"],
  ["via edge-detected `onFrame(buttons)` / `useFrame(buttons)`:", "via `Connections { target: Pocket; function onButtonPressed(button) { ... } }` (fires once per press; or an edge-detected `function onFrame(buttons)`):"],
  [
    "(`animate()` on a selection indicator/detail transition or kinetic `createScroller`, NOT `immediate: true`!).",
    "(a QML `Behavior` / `NumberAnimation` on a selection indicator/detail transition or the kinetic Pocket `Scroller` with `scrollTo(to, ms)`, NOT `jumpTo`!).",
  ],
  ["Keep **idle frames at 0 HostOps**", "Keep **idle frames at 0 UI ops**"],
];

const PHASE2_MAPS: Mapping[] = [
  ["Check `src/domain/linear-metrics.ts`", "Check `src/domain/linear-metrics.mjs`"],
  ["(with smooth `animate()` entrance!)", "(with a smooth QML animation entrance!)", 2],
  ["0 idle HostOps", "0 idle UI ops"],
];

const PHASE3_MAPS: Mapping[] = [
  ["Check `src/domain/linear-metrics.ts`", "Check `src/domain/linear-metrics.mjs`"],
  [
    "Support vertical touch pan scrolling (`createGesture({ axis: \"y\", ... })` + `createScroller`)",
    "Support vertical touch pan scrolling (a vertical drag, e.g. `DragHandler { target: null }`, + the Pocket `Scroller`)",
  ],
  [
    "register a full-screen (`0, 0, 480, 272`) modal backdrop gesture BEFORE the modal's own buttons (and AFTER all background workspace gestures)",
    "place a full-screen (`0, 0, 480, 272`) input-blocking modal backdrop (e.g. a `MouseArea` that accepts every press) BEHIND the modal's own buttons (and ABOVE all background workspace items and their input handlers)",
  ],
  ["Keep **idle frames at 0 HostOps**", "Keep **idle frames at 0 UI ops**"],
  ["zero idle HostOps", "zero idle UI ops"],
];

export const QML_LINEAR_SYSTEM_PROMPT = applyQmlMaps(LINEAR_SYSTEM_PROMPT, SYSTEM_MAPS, "linear/system");
export const QML_LINEAR_PHASE1_PROMPT = applyQmlMaps(LINEAR_PHASE1_PROMPT, PHASE1_MAPS, "linear/phase1");
export const QML_LINEAR_PHASE2_PROMPT = applyQmlMaps(LINEAR_PHASE2_PROMPT, PHASE2_MAPS, "linear/phase2");
export const QML_LINEAR_PHASE3_PROMPT = applyQmlMaps(LINEAR_PHASE3_PROMPT, PHASE3_MAPS, "linear/phase3");

if (import.meta.main) {
  console.log(
    QML_LINEAR_SYSTEM_PROMPT,
    "\n=====\n",
    QML_LINEAR_PHASE1_PROMPT,
    "\n=====\n",
    QML_LINEAR_PHASE2_PROMPT,
    "\n=====\n",
    QML_LINEAR_PHASE3_PROMPT,
  );
}
