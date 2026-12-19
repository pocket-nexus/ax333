// Pocket Lody prompts for the QML (Qt Quick 6) track, derived mechanically
// from the PocketJS prompts (prompts.ts): every behavioral, visual and numeric
// requirement is kept verbatim; only PocketJS/TypeScript API names are mapped to
// the transpiled domain modules (`.mjs`), the theme tokens + ThemeBox/ThemeText
// components, and QML / Pocket-module equivalents (see lib/qml-prompt-map.ts).

import { applyQmlMaps, type Mapping } from "../../lib/qml-prompt-map.ts";
import { LODY_PHASE1_PROMPT, LODY_PHASE2_PROMPT, LODY_PHASE3_PROMPT, LODY_SYSTEM_PROMPT } from "./prompts.ts";

const SYSTEM_MAPS: Mapping[] = [
  [
    "3. Migrate the legacy React + Jotai code in legacy-react/ into clean, idiomatic code for THIS workspace's framework (do NOT import jotai or browser DOM elements!).",
    "3. Migrate the legacy React + Jotai code in legacy-react/ into clean, idiomatic QML / Qt Quick code for THIS workspace (the legacy code is reference only: do NOT import jotai, React or browser DOM elements!).",
  ],
  ["low idle HostOps", "low idle UI ops"],
];

const PHASE1_MAPS: Mapping[] = [
  ["onto PocketJS at `480x272` using this workspace's target framework!", "onto QML / Qt Quick at `480x272` (this workspace's target stack)!"],
  ["- `src/domain/lody-metrics.ts` (exact `480x272` coordinates)", "- `src/domain/lody-metrics.mjs` (exact `480x272` coordinates)"],
  [
    "- `src/domain/lody-transport.ts` (`createLodyTransport(after)`, `buildVisibleSessionRows`, `statusBadge`)",
    "- `src/domain/lody-transport.mjs` (`createLodyTransport(Pocket.after)`, `buildVisibleSessionRows`, `statusBadge`; JavaScript module, types in its header comment)",
  ],
  [
    "- `src/domain/theme.ts` — **Mac OS X Aqua** visual tokens (`AQUA`: pure static PocketJS Tailwind class strings for",
    "- `src/domain/theme.mjs` — **Mac OS X Aqua** visual tokens (`AQUA`: plain style-token objects rendered with the provided `ThemeBox` / `ThemeText` components in `src/domain/`, for",
  ],
  ["— zero PocketUI runtime components!).", "— no extra component libraries!)."],
  ["using `AQUA` tokens from `src/domain/theme.ts`:", "using `AQUA` tokens from `src/domain/theme.mjs`:"],
  [
    "Use `flex-row items-center` for left-aligned single-line rows (and put padding on wrapping `<View>`, never leaf `<Text>`). Do NOT fall back to dark-mode Tailwind classes!",
    "Use rows with vertically centered content (`anchors.verticalCenter`) for left-aligned single-line rows (and inset each `Text` inside its row by the token's `padH` or a few px, never flush against the row edge). Do NOT fall back to a dark theme!",
  ],
  ["with PocketJS `animate()` (NOT instant static swaps!)", "with QML animations (`Behavior`, `NumberAnimation`, `transitions`) (NOT instant static swaps!)"],
  [
    "Support complete zero-touch hardware button control in `onFrame(buttons)` / `useFrame(buttons)`:",
    "Support complete zero-touch hardware button control in `Connections { target: Pocket; function onButtonPressed(button) { ... } }` (fires once per press; or an edge-detected `function onFrame(buttons)`):",
  ],
  ["- Keep **idle frames at 0 HostOps**", "- Keep **idle frames at 0 UI ops**"],
];

const PHASE2_MAPS: Mapping[] = [
  ["Check `src/domain/lody-metrics.ts` for", "Check `src/domain/lody-metrics.mjs` for"],
  [
    "for **3.0 virtual seconds** using `after(3.0, ...)`.",
    "for **3.0 virtual seconds** using a QML `Timer` (`interval: 3000`) or `Pocket.after(3.0, ...)`.",
  ],
  ["0 idle HostOps", "0 idle UI ops"],
];

const PHASE3_MAPS: Mapping[] = [
  ["Check `src/domain/lody-metrics.ts` for `PIN_SPLIT_BTN_RECT`", "Check `src/domain/lody-metrics.mjs` for `PIN_SPLIT_BTN_RECT`"],
  [
    "and `src/domain/lody-transport.ts` for `transport.spawnChildSession(activeId)`.",
    "and `src/domain/lody-transport.mjs` for `transport.spawnChildSession(activeId)`.",
  ],
  ["(`Record<string, boolean>`), NOT as one global boolean", "(an object map keyed by session id), NOT as one global boolean"],
  ["**0 leaked timers/HostOps**", "**0 leaked timers/UI ops**"],
  ["confirm zero idle HostOps and bounded live nodes", "confirm zero idle UI ops and bounded live nodes"],
];

export const QML_LODY_SYSTEM_PROMPT = applyQmlMaps(LODY_SYSTEM_PROMPT, SYSTEM_MAPS, "lody/system");
export const QML_LODY_PHASE1_PROMPT = applyQmlMaps(LODY_PHASE1_PROMPT, PHASE1_MAPS, "lody/phase1");
export const QML_LODY_PHASE2_PROMPT = applyQmlMaps(LODY_PHASE2_PROMPT, PHASE2_MAPS, "lody/phase2");
export const QML_LODY_PHASE3_PROMPT = applyQmlMaps(LODY_PHASE3_PROMPT, PHASE3_MAPS, "lody/phase3");

if (import.meta.main) {
  console.log(QML_LODY_SYSTEM_PROMPT, "\n=====\n", QML_LODY_PHASE1_PROMPT, "\n=====\n", QML_LODY_PHASE2_PROMPT, "\n=====\n", QML_LODY_PHASE3_PROMPT);
}
