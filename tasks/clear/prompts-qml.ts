// Pocket Clear prompts for the QML (Qt Quick 6) track.
//
// Derived mechanically from the PocketJS prompts (prompts.ts): every behavioral,
// visual and numeric requirement is kept verbatim; only API names that only
// exist in PocketJS are mapped to their QML / Qt Quick / Pocket-module
// equivalents (see lib/qml-prompt-map.ts).

import { applyQmlMaps, QML_SYSTEM_RULE_FROM, QML_SYSTEM_RULE_TO, QML_TOPMOST, type Mapping } from "../../lib/qml-prompt-map.ts";
import { PHASE1_PROMPT, PHASE2_PROMPT, PHASE3_PROMPT, SYSTEM_PROMPT } from "./prompts.ts";

const SCROLLER_TS = "`createScroller({ max: ..., extent: () => vpH, overscroll: OVERSCROLL })`";
const SCROLLER_QML = "a Pocket `Scroller { max: ...; extent: vpH; overscroll: OVERSCROLL }`";

const SYSTEM_MAPS: Mapping[] = [[QML_SYSTEM_RULE_FROM, QML_SYSTEM_RULE_TO]];

const PHASE1_MAPS: Mapping[] = [
  [
    "- `src/domain/model.ts` — pure seed data types ONLY",
    "- `src/domain/model.mjs` — pure seed data (JavaScript module; the types are listed in its header comment) ONLY",
  ],
  ["- `src/domain/palette.ts` — HSL gradient color ramps", "- `src/domain/palette.mjs` — HSL gradient color ramps"],
  ["- `src/domain/metrics.ts` — screen size", "- `src/domain/metrics.mjs` — screen size"],
  ["- `src/domain/keypad.ts` — touch keypad geometry", "- `src/domain/keypad.mjs` — touch keypad geometry"],
  [
    "- Full-screen container with black background (`#000000`, `overflow-hidden`). Read `const vp = hostViewport();` (width `vp.width || SCREEN_W`, height `vp.height || SCREEN_H`)",
    "- Full-screen root `Item` with black background (`#000000`, `clip: true`). Read `Pocket.viewportWidth` / `Pocket.viewportHeight` (falling back to `SCREEN_W` / `SCREEN_H` if 0)",
  ],
  [SCROLLER_TS, SCROLLER_QML, 2],
  [
    "- Each list row uses the blue vertical gradient `listRowColors(index, lists.length)` (`gradFrom`, `gradTo` with `bg-gradient-to-b from-[#1a7ae8] to-[#1570d6]` base class).",
    "- Each list row uses the blue vertical gradient `listRowColors(index, lists.length)` (`[from, to]` as the two `GradientStop`s of a vertical `Gradient`; base gradient `#1a7ae8` → `#1570d6`).",
  ],
  [
    "(**put `pl-3` / `px-3` on a wrapping `<View class=\"flex-row items-center justify-between px-3 ...\">`, NOT on leaf `<Text>`!** so title text has `layout.x >= 10` and never collides with focus bars!)",
    "(**position the title `Text` at `x: 12` (or `anchors.leftMargin: 12`) inside the row!** so the title `Text` has `x >= 10` and never collides with focus bars!)",
  ],
  [
    "- Support vertical kinetic scroll via `createGesture({ axis: \"y\", ... })` + `createScroller`.",
    "- Support vertical kinetic scroll via a vertical drag (e.g. `DragHandler { target: null }` or a `MouseArea`) + the Pocket `Scroller`.",
  ],
  [
    "**smoothly animates** (`animate()` / `spring()` over `SWITCH_MS = 260` ms, e.g. `opacity` / `scale` / `translateY`)",
    "**smoothly animates** (QML `NumberAnimation` / `Behavior` / `SpringAnimation` over `SWITCH_MS = 260` ms, e.g. `opacity` / `scale` / `y`)",
  ],
  [
    "- Pending todo rows use `todoRowColors(index, pendingCount)` warm red-to-amber vertical gradients with bold white text (`text-xl font-bold text-white`) inset inside a padded `<View class=\"... px-3\">` (`layout.x >= 10`).",
    "- Pending todo rows use `todoRowColors(index, pendingCount)` warm red-to-amber vertical gradients with bold white text (`font.pixelSize: 20; font.bold: true; color: \"#ffffff\"`) inset inside the row (`Text` at `x >= 10`).",
  ],
  [
    "muted text `DONE_TEXT` (`text-[#666666]`), and a visible strike-through indicator.",
    "muted text `DONE_TEXT` (`#666666`), and a visible strike-through indicator (e.g. `font.strikeout: true`).",
  ],
  [
    "- **Real native animations**: Use PocketJS `animate()` / `spring()` (and non-immediate kinetic `scroller.scrollTo(target)`, NEVER `immediate: true`)",
    "- **Real native animations**: Use QML animations (`Behavior`, `NumberAnimation`, `SpringAnimation`, `transitions`) (and non-immediate kinetic `scroller.scrollTo(target, ms)`, NEVER `scroller.jumpTo`)",
  ],
  [
    "Horizontal pan (`axis: \"x\"`) on the row under `startY`. Follow finger horizontally (`translateX`)",
    "Horizontal pan (horizontal-dominant drag) on the row under the press-start `y`. Follow finger horizontally (row `x` offset)",
  ],
  ["- **Swipe Left to Delete**: Horizontal pan (`axis: \"x\"`) leftward.", "- **Swipe Left to Delete**: Horizontal pan leftward."],
  [
    "- **Long-Press to Reorder**: `createGesture` with `longPressSeconds: LONG_PRESS_SEC` (0.45s). Holding a **pending** row picks it up (scale `1.05`, raised `zIndex`)",
    "- **Long-Press to Reorder**: long press of `LONG_PRESS_SEC` (0.45s; e.g. `TapHandler { longPressThreshold: 0.45; onLongPressed: ... }` or `MouseArea { pressAndHoldInterval: 450; onPressAndHold: ... }`). Holding a **pending** row picks it up (scale `1.05`, raised `z`)",
  ],
  ["(`overTop = -scroller.offset() > 0`)", "(`overTop = -scroller.offset > 0`)"],
  [
    "`overBottom = scroller.offset() - Math.max(0, contentH - SCREEN_H) >= PULL_CLEAR`",
    "`overBottom = scroller.offset - Math.max(0, contentH - SCREEN_H) >= PULL_CLEAR`",
  ],
  [
    "Two-finger vertical pinch (`axis: \"y\"`, `onPinchStart` / `onPinchMove` / `onPinchEnd`). Compute gap index `Math.max(0, Math.min(pendingCount, Math.round((p.cy + scroller.offset()) / ROW_H)))`. While pinching, visually separate rows below the gap by `Math.max(0, Math.min(ROW_H, p.dspan))`. On `onPinchEnd`,",
    "Two-finger vertical pinch (e.g. a `MultiPointTouchArea` with two touch points: centroid `cy = (y0 + y1) / 2`, spread delta `dspan = Math.abs(y1 - y0) - startSpan`; or a `PinchHandler { target: null }`). Compute gap index `Math.max(0, Math.min(pendingCount, Math.round((cy + scroller.offset) / ROW_H)))`. While pinching, visually separate rows below the gap by `Math.max(0, Math.min(ROW_H, dspan))`. When the pinch ends,",
  ],
  [
    "- Keypad gesture (registered LAST so it has highest priority) covers `{ x: 0, y: KEYPAD_TOP, w: SCREEN_W, h: KB_H }` when editing: on tap (or press/release), use `hitKey(c.x, c.y)`:",
    "- Keypad touch target (declared last / highest `z` so it is topmost and wins touches) covers `{ x: 0, y: KEYPAD_TOP, w: SCREEN_W, h: KB_H }` when editing: on tap (or press/release), use `hitKey(x, y)` (viewport coordinates):",
  ],
];

const PHASE2_MAPS: Mapping[] = [
  [
    "Check `src/domain/metrics.ts` (`FILTER_BTN_RECT`, `UNDO_BANNER_RECT`)",
    "Check `src/domain/metrics.mjs` (`FILTER_BTN_RECT`, `UNDO_BANNER_RECT`)",
  ],
  ["(`x: 16, y: 424, w: 288, h: 44`, high `zIndex`)", `(\`x: 16, y: 424, w: 288, h: 44\`, ${QML_TOPMOST})`],
  [
    "- Start a **3.0 virtual second** timer using PocketJS's deterministic `after(3.0, ...)` (cancel any previous pending undo timer if another item is deleted).",
    "- Start a **3.0 virtual second** timer using a deterministic QML `Timer` (`interval: 3000`, `restart()`) or `Pocket.after(3.0, ...)` (cancel any previous pending undo timer if another item is deleted).",
  ],
  [
    "- Register a high-priority tap gesture covering `UNDO_BANNER_RECT` while the toast is visible:",
    "- Make the toast a high-priority tap target covering `UNDO_BANNER_RECT` while it is visible (it handles taps only, like a `TapHandler`: a drag that starts on it still belongs to the gestures underneath):",
  ],
  [
    "(`x: 172, y: 8, w: 76, h: 32`, high `zIndex` — unobstructed",
    `(\`x: 172, y: 8, w: 76, h: 32\`, ${QML_TOPMOST} — unobstructed`,
  ],
  [
    "- Register a high-priority tap gesture covering `FILTER_BTN_RECT` (active on Todos screen when not editing):",
    "- Make the button a high-priority tap target covering `FILTER_BTN_RECT` (handles taps only, like a `TapHandler`; active on Todos screen when not editing):",
  ],
  ["(`-listsScroller.offset() >= PULL_CREATE`)", "(`-listsScroller.offset >= PULL_CREATE`)"],
  [
    "add a horizontal pan (`axis: \"x\"`) gesture on list rows.",
    "add a horizontal pan (horizontal-dominant drag) on list rows.",
  ],
];

const PHASE3_MAPS: Mapping[] = [
  ["while meeting strict HostOps efficiency", "while meeting strict UI-op efficiency"],
  [
    "Check `src/domain/metrics.ts` (`SELECT_BTN_RECT`, `PRIORITY_FILTER_RECT`, `BULK_MOVE_RECT`, `BULK_DONE_RECT`, `BULK_DELETE_RECT`, `SUBTASK_ROW_H`, `SUBTASK_BADGE_X`) and `src/domain/model.ts` (`Subtask`, `Priority`).",
    "Check `src/domain/metrics.mjs` (`SELECT_BTN_RECT`, `PRIORITY_FILTER_RECT`, `BULK_MOVE_RECT`, `BULK_DONE_RECT`, `BULK_DELETE_RECT`, `SUBTASK_ROW_H`, `SUBTASK_BADGE_X`) and `src/domain/model.mjs` (`Subtask`, `Priority`).",
  ],
  [
    "(`x: 8, y: 8, w: 76, h: 32`, hidden on Lists screen & while editing, high `zIndex`)",
    `(\`x: 8, y: 8, w: 76, h: 32\`, hidden on Lists screen & while editing, ${QML_TOPMOST})`,
  ],
  [
    "- While in multi-select mode, render the bottom bulk action controls (high `zIndex`):",
    `- While in multi-select mode, render the bottom bulk action controls (${QML_TOPMOST}):`,
  ],
  [
    "hidden on Lists screen, while editing, or in Select mode; high `zIndex`)",
    `hidden on Lists screen, while editing, or in Select mode; ${QML_TOPMOST})`,
  ],
  [
    "- Support complete hardware button navigation in `onFrame(buttons)` / `useFrame(buttons)` (edge-detected via `down = buttons & ~prev`)",
    "- Support complete hardware button navigation in `Connections { target: Pocket; function onButtonPressed(button) { ... } }` (fires once per press; or `function onFrame(buttons)` edge-detected via `down = buttons & ~prev`)",
  ],
  [
    "(animated `scroller.scrollTo`, NOT `immediate: true`) so the focused row stays visible inside `hostViewport().height`.",
    "(animated `scroller.scrollTo(to, ms)`, NOT `scroller.jumpTo`) so the focused row stays visible inside `Pocket.viewportHeight`.",
  ],
  ["relative to `vpH = hostViewport().height`", "relative to `vpH = Pocket.viewportHeight`"],
  ["- Keep **idle frames at 0 HostOps**", "- Keep **idle frames at 0 UI ops**"],
];

export const QML_SYSTEM_PROMPT = applyQmlMaps(SYSTEM_PROMPT, SYSTEM_MAPS, "clear/system");
export const QML_PHASE1_PROMPT = applyQmlMaps(PHASE1_PROMPT, PHASE1_MAPS, "clear/phase1");
export const QML_PHASE2_PROMPT = applyQmlMaps(PHASE2_PROMPT, PHASE2_MAPS, "clear/phase2");
export const QML_PHASE3_PROMPT = applyQmlMaps(PHASE3_PROMPT, PHASE3_MAPS, "clear/phase3");

if (import.meta.main) {
  console.log(QML_SYSTEM_PROMPT, "\n=====\n", QML_PHASE1_PROMPT, "\n=====\n", QML_PHASE2_PROMPT, "\n=====\n", QML_PHASE3_PROMPT);
}
