// Pocket Clear prompts for the MoonBit + LVGL 9.6 track.
//
// Derived mechanically from the PocketJS prompts (prompts.ts): every behavioral,
// visual, timing, layout, perf and PSP requirement is kept verbatim; only API
// names specific to PocketJS are mapped to their MoonBit (`src/ui/ui.mbt`,
// `src/domain/*.mbt`, `@ui.*`, `@domain.*`) equivalents. Each mapping must match
// exactly once (or the stated count), so any change to prompts.ts fails loudly.

import { PHASE1_PROMPT, PHASE2_PROMPT, PHASE3_PROMPT, SYSTEM_PROMPT } from "./prompts.ts";

type Mapping = readonly [from: string, to: string, count?: number];

function apply(src: string, maps: readonly Mapping[], label: string): string {
  let out = src;
  for (const [from, to, count = 1] of maps) {
    const n = out.split(from).length - 1;
    if (n !== count) {
      throw new Error(`prompts-moonbit ${label}: expected ${count} match(es) for ${JSON.stringify(from)}, found ${n}`);
    }
    out = out.split(from).join(to);
  }
  // Hardware button constants: BTN.CROSS -> @ui.PK_BTN_CROSS (all occurrences).
  out = out.replace(/\bBTN\.([A-Z]+)/g, "@ui.PK_BTN_$1");
  return out;
}

const SCROLLER_TS = "`createScroller({ max: ..., extent: () => vpH, overscroll: OVERSCROLL })`";
const SCROLLER_MBT =
  "`@ui.scroller_create(vp_h.to_double(), @domain.OVERSCROLL.to_double())` + `@ui.scroller_set_max(sc, ...)`";

const SYSTEM_MAPS: Mapping[] = [
  [
    "3. Use the framework configured for this workspace — do not switch frameworks or bypass the framework with raw host ops.",
    "3. Use MoonBit + LVGL (`@ui` in `src/ui/ui.mbt`) as configured for this workspace — do not switch UI libraries or bypass `@ui`.",
  ],
  [
    "4. Keep src/main.* pointing to your real app entry at all times (never leave temporary probe scripts in src/main.*).",
    "4. Keep `src/main.mbt` exporting `#export_name(\"app_init\")` and `#export_name(\"app_frame\")` for your real app at all times (never leave temporary probe scripts in `src/main.mbt`).",
  ],
];

const PHASE1_MAPS: Mapping[] = [
  [
    "- `src/domain/model.ts` — pure seed data types ONLY (`Todo`, `TodoList`, `Subtask`, `Priority`, `makeTodo`, `makeList`, `allocateId`, `seedLists`, `MAX_TODOS`)",
    "- `src/domain/model.mbt` (`@domain`) — pure seed data types ONLY (`Todo`, `TodoList`, `Subtask`, `Priority`, `make_todo`, `make_list`, `allocate_id`, `seed_lists`, `MAX_TODOS`)",
  ],
  [
    "- `src/domain/palette.ts` — HSL gradient color ramps (`todoRowColors`, `listRowColors`,",
    "- `src/domain/palette.mbt` (`@domain`) — HSL gradient color ramps as `0xRRGGBB` (`GradPair`, `todo_row_colors`, `list_row_colors`,",
  ],
  ["- `src/domain/metrics.ts` — screen size", "- `src/domain/metrics.mbt` (`@domain`) — screen size"],
  [
    "- `src/domain/keypad.ts` — touch keypad geometry (`KEYPAD_KEYS`, `KEYPAD_TOP`, `hitKey`)",
    "- `src/domain/keypad.mbt` (`@domain`) — touch keypad geometry (`KeySpec`, `KeyAction`, `keypad_keys`, `KEYPAD_TOP`, `hit_key`)",
  ],
  [
    "- Full-screen container with black background (`#000000`, `overflow-hidden`). Read `const vp = hostViewport();` (width `vp.width || SCREEN_W`, height `vp.height || SCREEN_H`)",
    "- Full-screen container with black background (`0x000000`, clipping its children via `@ui.set_clip_corner`). In `#export_name(\"app_init\")`, read `@ui.viewport_width()` / `@ui.viewport_height()` (falling back to `@domain.SCREEN_W` / `@domain.SCREEN_H` if 0)",
  ],
  ["- Initialize lists from `seedLists()`.", "- Initialize lists from `@domain.seed_lists()`."],
  [SCROLLER_TS, SCROLLER_MBT, 2],
  [
    "- Each list row uses the blue vertical gradient `listRowColors(index, lists.length)` (`gradFrom`, `gradTo` with `bg-gradient-to-b from-[#1a7ae8] to-[#1570d6]` base class).",
    "- Each list row uses the blue vertical gradient `@domain.list_row_colors(index, lists.length())` (`@ui.set_bg_grad(row, grad.from, grad.to, @ui.GRAD_VER)`; base gradient `0x1a7ae8` → `0x1570d6`).",
  ],
  [
    "(**put `pl-3` / `px-3` on a wrapping `<View class=\"flex-row items-center justify-between px-3 ...\">`, NOT on leaf `<Text>`!** so title text has `layout.x >= 10` and never collides with focus bars!) and its pending item count (`list.todos.filter(t => !t.done).length`) right-aligned.",
    "(**put `@ui.set_pad(row, 12, 12, 0, 0)` on the row container that holds the labels, or place the title label at `x >= 12`!** so the title label has `x >= 10` and never collides with focus bars!) and its pending item count (number of todos with `not(t.done)`) right-aligned.",
  ],
  [
    "- Support vertical kinetic scroll via `createGesture({ axis: \"y\", ... })` + `createScroller`.",
    "- Support vertical kinetic scroll via raw touch drag deltas (`@ui.touch_count()`, `@ui.touch_x(0)`, `@ui.touch_y(0)` inside `#export_name(\"app_frame\")`) + `@ui.scroller_*` (`scroller_begin_drag`, `scroller_drag`, `scroller_end_drag`, `scroller_step`).",
  ],
  [
    "**smoothly animates** (`animate()` / `spring()` over `SWITCH_MS = 260` ms, e.g. `opacity` / `scale` / `translateY`)",
    "**smoothly animates** (`@ui.anim_prop` over `SWITCH_MS = 260` ms, e.g. `@ui.ANIM_OPA` / `@ui.ANIM_SCALE` / `@ui.ANIM_TY`)",
  ],
  [
    "- Pending todo rows use `todoRowColors(index, pendingCount)` warm red-to-amber vertical gradients with bold white text (`text-xl font-bold text-white`) inset inside a padded `<View class=\"... px-3\">` (`layout.x >= 10`).",
    "- Pending todo rows use `@domain.todo_row_colors(index, pending_count)` warm red-to-amber vertical gradients with large white text (`@ui.set_text_style(lbl, 0xffffff, 20, false)`) inset inside a padded row container (label `x >= 10`).",
  ],
  [
    "- Completed (`done === true`) todo rows use dark gradient `DONE_FROM` / `DONE_TO`, muted text `DONE_TEXT` (`text-[#666666]`), and a visible strike-through indicator.",
    "- Completed (`done == true`) todo rows use dark gradient `@domain.DONE_FROM` / `@domain.DONE_TO`, muted text `@domain.DONE_TEXT` (`0x666666`), and a visible strike-through indicator (`@ui.set_text_style(lbl, @domain.DONE_TEXT, 20, true)`).",
  ],
  [
    "- **Real native animations**: Use PocketJS `animate()` / `spring()` (and non-immediate kinetic `scroller.scrollTo(target)`, NEVER `immediate: true`)",
    "- **Real native animations**: Use `@ui.anim_prop` (and non-immediate kinetic `@ui.scroller_scroll_to(sc, target, dur_ms)`, NEVER `@ui.scroller_jump_to`)",
  ],
  [
    "Horizontal pan (`axis: \"x\"`) on the row under `startY`. Follow finger horizontally (`translateX`)",
    "Horizontal pan (horizontal-dominant touch drag) on the row under press-start `y`. Follow finger horizontally (`@ui.set_translate(row, dx, 0)`)",
  ],
  ["- **Swipe Left to Delete**: Horizontal pan (`axis: \"x\"`) leftward.", "- **Swipe Left to Delete**: Horizontal pan leftward."],
  [
    "- **Long-Press to Reorder**: `createGesture` with `longPressSeconds: LONG_PRESS_SEC` (0.45s). Holding a **pending** row picks it up (scale `1.05`, raised `zIndex`)",
    "- **Long-Press to Reorder**: hold duration `>= @domain.LONG_PRESS_MS` (450 ms, `LONG_PRESS_SEC = 0.45`s measured via `@ui.tick_ms() - press_start_ms`). Holding a **pending** row picks it up (scale `1.05`, i.e. `@ui.set_scale(row, 269)`, raised in front with `@ui.move_foreground(row)`)",
  ],
  ["(`overTop = -scroller.offset() > 0`)", "(`over_top = -@ui.scroller_offset(sc) > 0.0`)"],
  ["(at `Math.max(contentH, SCREEN_H)`)", "(at `max(content_h, @domain.SCREEN_H)`)"],
  [
    "`overBottom = scroller.offset() - Math.max(0, contentH - SCREEN_H) >= PULL_CLEAR`",
    "`over_bottom = @ui.scroller_offset(sc) - max(0, content_h - @domain.SCREEN_H).to_double() >= @domain.PULL_CLEAR.to_double()`",
  ],
  [
    "Two-finger vertical pinch (`axis: \"y\"`, `onPinchStart` / `onPinchMove` / `onPinchEnd`). Compute gap index `Math.max(0, Math.min(pendingCount, Math.round((p.cy + scroller.offset()) / ROW_H)))`. While pinching, visually separate rows below the gap by `Math.max(0, Math.min(ROW_H, p.dspan))`. On `onPinchEnd`,",
    "Two-finger vertical pinch (two contacts from `@ui.touch_count() >= 2`, `@ui.touch_y(0)`, `@ui.touch_y(1)`: centroid `cy = (y0 + y1) / 2`, spread delta `dspan = |y1 - y0| - start_span`). Compute gap index `max(0, min(pending_count, round((cy + @ui.scroller_offset(sc)) / @domain.ROW_H)))`. While pinching, visually separate rows below the gap by `max(0, min(@domain.ROW_H, dspan))`. When the pinch ends,",
  ],
  [
    "displaying every key from `KEYPAD_KEYS` at its exact `(x, y, w, h)` with its `label`.",
    "displaying every key from `@domain.keypad_keys` at its exact `(x, y, w, h)` with its `label`.",
  ],
  [
    "- Keypad gesture (registered LAST so it has highest priority) covers `{ x: 0, y: KEYPAD_TOP, w: SCREEN_W, h: KB_H }` when editing: on tap (or press/release), use `hitKey(c.x, c.y)`:",
    "- Keypad overlay (parented to `@ui.layer_top()` and hit-tested FIRST while editing so it has highest priority) covers `{ x: 0, y: KEYPAD_TOP, w: SCREEN_W, h: KB_H }` when editing: on tap (or press/release), use `@domain.hit_key(x, y)`:",
  ],
  ["- If `key.ch` is defined: append `key.ch` to `draft`.", "- If `key.ch != \"\"`: append `key.ch` to `draft`."],
  [
    "- If `key.action === \"backspace\"`: remove the last character from `draft`.",
    "- If `key.action == @domain.Backspace`: remove the last character from `draft`.",
  ],
  ["- If `key.action === \"return\"`: commit the edit.", "- If `key.action == @domain.Return`: commit the edit."],
];

const TOPMOST = "topmost — parented to `@ui.layer_top()` or raised with `@ui.move_foreground`";

const PHASE2_MAPS: Mapping[] = [
  [
    "Check `src/domain/metrics.ts` (`FILTER_BTN_RECT`, `UNDO_BANNER_RECT`)",
    "Check `src/domain/metrics.mbt` (`@domain.filter_btn_rect`, `@domain.undo_banner_rect`)",
  ],
  ["(`x: 16, y: 424, w: 288, h: 44`, high `zIndex`)", `(\`x: 16, y: 424, w: 288, h: 44\`, ${TOPMOST})`],
  [
    "- Start a **3.0 virtual second** timer using PocketJS's deterministic `after(3.0, ...)` (cancel any previous pending undo timer if another item is deleted).",
    "- Start a **3.0 virtual second** timer using deterministic virtual time (`undo_expire_ms = @ui.tick_ms() + 3000`, checked inside `#export_name(\"app_frame\")`; overwrite/reset any previous pending undo timer if another item is deleted).",
  ],
  [
    "- Register a high-priority tap gesture covering `UNDO_BANNER_RECT` while the toast is visible:",
    "- Hit-test `@domain.undo_banner_rect` (via `@ui.hit_rect`) with highest priority on tap while the toast is visible (taps only — a drag that starts on it still belongs to the gestures underneath):",
  ],
  [
    "(`x: 172, y: 8, w: 76, h: 32`, high `zIndex` — unobstructed",
    `(\`x: 172, y: 8, w: 76, h: 32\`, ${TOPMOST} — unobstructed`,
  ],
  [
    "- Register a high-priority tap gesture covering `FILTER_BTN_RECT` (active on Todos screen when not editing):",
    "- Hit-test `@domain.filter_btn_rect` (via `@ui.hit_rect`) with high priority on tap (taps only; active on Todos screen when not editing):",
  ],
  ["- When `showCompleted === false`,", "- When `showCompleted == false`,"],
  ["(`done === true`) todos are **hidden from the rendered tree**", "(`done == true`) todos are **hidden from the rendered tree**"],
  ["(`-listsScroller.offset() >= PULL_CREATE`)", "(`-@ui.scroller_offset(lists_scroller) >= @domain.PULL_CREATE.to_double()`)"],
  [
    "add a horizontal pan (`axis: \"x\"`) gesture on list rows.",
    "add a horizontal pan (horizontal-dominant touch drag) on list rows.",
  ],
];

const PHASE3_MAPS: Mapping[] = [
  ["while meeting strict HostOps efficiency", "while meeting strict UI-op efficiency"],
  [
    "Check `src/domain/metrics.ts` (`SELECT_BTN_RECT`, `PRIORITY_FILTER_RECT`, `BULK_MOVE_RECT`, `BULK_DONE_RECT`, `BULK_DELETE_RECT`, `SUBTASK_ROW_H`, `SUBTASK_BADGE_X`) and `src/domain/model.ts` (`Subtask`, `Priority`).",
    "Check `src/domain/metrics.mbt` (`@domain.select_btn_rect`, `@domain.priority_filter_rect`, `@domain.bulk_move_rect`, `@domain.bulk_done_rect`, `@domain.bulk_delete_rect`, `@domain.SUBTASK_ROW_H`, `@domain.SUBTASK_BADGE_X`) and `src/domain/model.mbt` (`@domain.Subtask`, `@domain.Priority`).",
  ],
  ["(`x: 8, y: 8, w: 76, h: 32`, hidden on Lists screen & while editing, high `zIndex`)", `(\`x: 8, y: 8, w: 76, h: 32\`, hidden on Lists screen & while editing, ${TOPMOST})`],
  ["- While in multi-select mode, render the bottom bulk action controls (high `zIndex`):", `- While in multi-select mode, render the bottom bulk action controls (${TOPMOST}):`],
  ["hidden on Lists screen, while editing, or in Select mode; high `zIndex`)", `hidden on Lists screen, while editing, or in Select mode; ${TOPMOST})`],
  ["when `\"high\"`, only todos with `todo.priority === \"high\"` are rendered", "when `\"high\"`, only todos with `todo.priority == @domain.High` are rendered"],
  [
    "- Support complete hardware button navigation in `onFrame(buttons)` / `useFrame(buttons)` (edge-detected via `down = buttons & ~prev`)",
    "- Support complete hardware button navigation in `#export_name(\"app_frame\")` (edge-detected via `let down = buttons & prev.lnot()`)",
  ],
  [
    "(animated `scroller.scrollTo`, NOT `immediate: true`) so the focused row stays visible inside `hostViewport().height`.",
    "(animated `@ui.scroller_scroll_to`, NOT `@ui.scroller_jump_to`) so the focused row stays visible inside `@ui.viewport_height()`.",
  ],
  ["relative to `vpH = hostViewport().height`", "relative to `vp_h = @ui.viewport_height()`"],
  ["- Keep **idle frames at 0 HostOps**", "- Keep **idle frames at 0 UI ops**"],
];

export const MOONBIT_SYSTEM_PROMPT = apply(SYSTEM_PROMPT, SYSTEM_MAPS, "system");
export const MOONBIT_PHASE1_PROMPT = apply(PHASE1_PROMPT, PHASE1_MAPS, "phase1");
export const MOONBIT_PHASE2_PROMPT = apply(PHASE2_PROMPT, PHASE2_MAPS, "phase2");
export const MOONBIT_PHASE3_PROMPT = apply(PHASE3_PROMPT, PHASE3_MAPS, "phase3");

if (import.meta.main) {
  console.log(
    MOONBIT_SYSTEM_PROMPT,
    "\n=====\n",
    MOONBIT_PHASE1_PROMPT,
    "\n=====\n",
    MOONBIT_PHASE2_PROMPT,
    "\n=====\n",
    MOONBIT_PHASE3_PROMPT,
  );
}
