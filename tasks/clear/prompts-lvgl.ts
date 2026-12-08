// Pocket Clear prompts for the C + LVGL track.
//
// Derived mechanically from the PocketJS prompts (prompts.ts): every behavioral,
// visual and numeric requirement is kept verbatim; only API names that only
// exist in PocketJS are mapped to their C / LVGL v9.6 / pk_* equivalents. Each
// mapping must match exactly once (or the stated count), so a change to the
// source prompts fails loudly instead of silently diverging.

import { PHASE1_PROMPT, PHASE2_PROMPT, PHASE3_PROMPT, SYSTEM_PROMPT } from "./prompts.ts";

type Mapping = readonly [from: string, to: string, count?: number];

function apply(src: string, maps: readonly Mapping[], label: string): string {
  let out = src;
  for (const [from, to, count = 1] of maps) {
    const n = out.split(from).length - 1;
    if (n !== count) {
      throw new Error(`prompts-lvgl ${label}: expected ${count} match(es) for ${JSON.stringify(from)}, found ${n}`);
    }
    out = out.split(from).join(to);
  }
  // Hardware button constants: BTN.CROSS -> PK_BTN_CROSS (all occurrences).
  out = out.replace(/\bBTN\.([A-Z]+)/g, "PK_BTN_$1");
  return out;
}

const SCROLLER_TS = "`createScroller({ max: ..., extent: () => vpH, overscroll: OVERSCROLL })`";
const SCROLLER_C =
  "`pk_scroller_create(&(pk_scroller_opts_t){ .max = ..., .extent = vpH, .overscroll = OVERSCROLL })`";

const SYSTEM_MAPS: Mapping[] = [
  [
    "3. Use the framework configured for this workspace — do not switch frameworks or bypass the framework with raw host ops.",
    "3. Use LVGL as configured for this workspace — do not switch UI libraries or bypass LVGL by drawing raw pixels into the framebuffer.",
  ],
];

const PHASE1_MAPS: Mapping[] = [
  [
    "- `src/domain/model.ts` — pure seed data types ONLY (`Todo`, `TodoList`, `Subtask`, `Priority`, `makeTodo`, `makeList`, `allocateId`, `seedLists`, `MAX_TODOS`)",
    "- `src/domain/model.h` / `model.c` — pure seed data types ONLY (`todo_t`, `todo_list_t`, `subtask_t`, `priority_t`, `make_todo`, `make_list`, `allocate_id`, `seed_lists`, `MAX_TODOS`, `MAX_LISTS`)",
  ],
  [
    "- `src/domain/palette.ts` — HSL gradient color ramps (`todoRowColors`, `listRowColors`,",
    "- `src/domain/palette.h` / `palette.c` — HSL gradient color ramps as `0xRRGGBB` (`todo_row_colors`, `list_row_colors`,",
  ],
  ["- `src/domain/metrics.ts` — screen size", "- `src/domain/metrics.h` — screen size"],
  [
    "- `src/domain/keypad.ts` — touch keypad geometry (`KEYPAD_KEYS`, `KEYPAD_TOP`, `hitKey`)",
    "- `src/domain/keypad.h` / `keypad.c` — touch keypad geometry (`KEYPAD_KEYS`, `KEYPAD_KEY_COUNT`, `KEYPAD_TOP`, `hit_key`)",
  ],
  [
    "- Full-screen container with black background (`#000000`, `overflow-hidden`). Read `const vp = hostViewport();` (width `vp.width || SCREEN_W`, height `vp.height || SCREEN_H`)",
    "- Full-screen container with black background (`0x000000`, clipping its children). Read `pk_viewport_width()` / `pk_viewport_height()` (falling back to `SCREEN_W` / `SCREEN_H` if 0)",
  ],
  ["- Initialize lists from `seedLists()`.", "- Initialize lists from `seed_lists()`."],
  [SCROLLER_TS, SCROLLER_C, 2],
  [
    "- Each list row uses the blue vertical gradient `listRowColors(index, lists.length)` (`gradFrom`, `gradTo` with `bg-gradient-to-b from-[#1a7ae8] to-[#1570d6]` base class).",
    "- Each list row uses the blue vertical gradient `list_row_colors(index, list_count)` (`.from` as `bg_color`, `.to` as `bg_grad_color` with `bg_grad_dir = LV_GRAD_DIR_VER`; base gradient `0x1a7ae8` → `0x1570d6`).",
  ],
  [
    "(**put `pl-3` / `px-3` on a wrapping `<View class=\"flex-row items-center justify-between px-3 ...\">`, NOT on leaf `<Text>`!** so title text has `layout.x >= 10` and never collides with focus bars!) and its pending item count (`list.todos.filter(t => !t.done).length`) right-aligned.",
    "(**put `pad_left` / `pad_hor` (12 px) on the row container that holds the labels!** so the title label has `x >= 10` and never collides with focus bars!) and its pending item count (number of todos with `done == false`) right-aligned.",
  ],
  [
    "- Support vertical kinetic scroll via `createGesture({ axis: \"y\", ... })` + `createScroller`.",
    "- Support vertical kinetic scroll via pointer drag events (`LV_EVENT_PRESSING` deltas) + `pk_scroller`.",
  ],
  [
    "**smoothly animates** (`animate()` / `spring()` over `SWITCH_MS = 260` ms, e.g. `opacity` / `scale` / `translateY`)",
    "**smoothly animates** (`lv_anim` over `SWITCH_MS = 260` ms, e.g. `opa` / `transform_scale` / `translate_y`)",
  ],
  [
    "- Pending todo rows use `todoRowColors(index, pendingCount)` warm red-to-amber vertical gradients with bold white text (`text-xl font-bold text-white`) inset inside a padded `<View class=\"... px-3\">` (`layout.x >= 10`).",
    "- Pending todo rows use `todo_row_colors(index, pending_count)` warm red-to-amber vertical gradients with large white text (`lv_font_montserrat_20`, `0xffffff`) inset inside a padded row container (label `x >= 10`).",
  ],
  [
    "- Completed (`done === true`) todo rows use dark gradient `DONE_FROM` / `DONE_TO`, muted text `DONE_TEXT` (`text-[#666666]`), and a visible strike-through indicator.",
    "- Completed (`done == true`) todo rows use dark gradient `DONE_FROM` / `DONE_TO`, muted text `DONE_TEXT` (`0x666666`), and a visible strike-through indicator (e.g. `text_decor = LV_TEXT_DECOR_STRIKETHROUGH`).",
  ],
  [
    "- **Real native animations**: Use PocketJS `animate()` / `spring()` (and non-immediate kinetic `scroller.scrollTo(target)`, NEVER `immediate: true`)",
    "- **Real native animations**: Use LVGL `lv_anim` (and non-immediate kinetic `pk_scroller_scroll_to(s, target, ms)`, NEVER `pk_scroller_jump_to`)",
  ],
  [
    "Horizontal pan (`axis: \"x\"`) on the row under `startY`. Follow finger horizontally (`translateX`)",
    "Horizontal pan (horizontal-dominant drag) on the row under the press-start `y`. Follow finger horizontally (`translate_x`)",
  ],
  ["- **Swipe Left to Delete**: Horizontal pan (`axis: \"x\"`) leftward.", "- **Swipe Left to Delete**: Horizontal pan leftward."],
  [
    "- **Long-Press to Reorder**: `createGesture` with `longPressSeconds: LONG_PRESS_SEC` (0.45s). Holding a **pending** row picks it up (scale `1.05`, raised `zIndex`)",
    "- **Long-Press to Reorder**: long press of `LONG_PRESS_SEC` (0.45s; `lv_indev_set_long_press_time(pk_pointer_indev(), 450)` + `LV_EVENT_LONG_PRESSED`). Holding a **pending** row picks it up (scale `1.05`, i.e. `transform_scale` 269, raised in front with `lv_obj_move_foreground`)",
  ],
  ["(`overTop = -scroller.offset() > 0`)", "(`overTop = -pk_scroller_offset(s) > 0`)"],
  ["(at `Math.max(contentH, SCREEN_H)`)", "(at `max(contentH, SCREEN_H)`)"],
  [
    "`overBottom = scroller.offset() - Math.max(0, contentH - SCREEN_H) >= PULL_CLEAR`",
    "`overBottom = pk_scroller_offset(s) - max(0, contentH - SCREEN_H) >= PULL_CLEAR`",
  ],
  [
    "Two-finger vertical pinch (`axis: \"y\"`, `onPinchStart` / `onPinchMove` / `onPinchEnd`). Compute gap index `Math.max(0, Math.min(pendingCount, Math.round((p.cy + scroller.offset()) / ROW_H)))`. While pinching, visually separate rows below the gap by `Math.max(0, Math.min(ROW_H, p.dspan))`. On `onPinchEnd`,",
    "Two-finger vertical pinch (two contacts from `pk_touch_count()` / `pk_touch_get()`: centroid `cy = (y0 + y1) / 2`, spread delta `dspan = |y1 - y0| - startSpan`; or LVGL's pinch `LV_EVENT_GESTURE`). Compute gap index `max(0, min(pendingCount, round((cy + pk_scroller_offset(s)) / ROW_H)))`. While pinching, visually separate rows below the gap by `max(0, min(ROW_H, dspan))`. When the pinch ends,",
  ],
  [
    "- Keypad gesture (registered LAST so it has highest priority) covers `{ x: 0, y: KEYPAD_TOP, w: SCREEN_W, h: KB_H }` when editing: on tap (or press/release), use `hitKey(c.x, c.y)`:",
    "- Keypad touch target (created last / on `lv_layer_top()` so it is topmost and wins touches) covers `{ x: 0, y: KEYPAD_TOP, w: SCREEN_W, h: KB_H }` when editing: on tap (or press/release), use `hit_key(x, y)`:",
  ],
  ["- If `key.ch` is defined: append `key.ch` to `draft`.", "- If `key->ch` is non-zero: append `key->ch` to `draft`."],
  [
    "- If `key.action === \"backspace\"`: remove the last character from `draft`.",
    "- If `key->action == KEY_ACTION_BACKSPACE`: remove the last character from `draft`.",
  ],
  ["- If `key.action === \"return\"`: commit the edit.", "- If `key->action == KEY_ACTION_RETURN`: commit the edit."],
  [
    "- **Committing**: Trim `draft`; if empty, remove the todo; otherwise set `todo.text = draft`",
    "- **Committing**: Trim `draft`; if empty, remove the todo; otherwise copy `draft` into `todo.text`",
  ],
];

const TOPMOST = "topmost — on `lv_layer_top()` or raised with `lv_obj_move_foreground`";

const PHASE2_MAPS: Mapping[] = [
  [
    "Check `src/domain/metrics.ts` (`FILTER_BTN_RECT`, `UNDO_BANNER_RECT`)",
    "Check `src/domain/metrics.h` (`FILTER_BTN_RECT`, `UNDO_BANNER_RECT`)",
  ],
  ["(`x: 16, y: 424, w: 288, h: 44`, high `zIndex`)", `(\`x: 16, y: 424, w: 288, h: 44\`, ${TOPMOST})`],
  [
    "- Start a **3.0 virtual second** timer using PocketJS's deterministic `after(3.0, ...)` (cancel any previous pending undo timer if another item is deleted).",
    "- Start a **3.0 virtual second** timer using a deterministic one-shot `lv_timer` (`lv_timer_create(cb, 3000, ...)` + `lv_timer_set_repeat_count(t, 1)`; delete any previous pending undo timer if another item is deleted).",
  ],
  [
    "- Register a high-priority tap gesture covering `UNDO_BANNER_RECT` while the toast is visible:",
    "- Make the toast a high-priority tap target covering `UNDO_BANNER_RECT` while it is visible (it handles taps only, like a tap gesture: a drag that starts on it still belongs to the gestures underneath):",
  ],
  [
    "(`x: 172, y: 8, w: 76, h: 32`, high `zIndex` — unobstructed",
    `(\`x: 172, y: 8, w: 76, h: 32\`, ${TOPMOST} — unobstructed`,
  ],
  [
    "- Register a high-priority tap gesture covering `FILTER_BTN_RECT` (active on Todos screen when not editing):",
    "- Make the button a high-priority tap target covering `FILTER_BTN_RECT` (handles taps only, like a tap gesture; active on Todos screen when not editing):",
  ],
  ["- When `showCompleted === false`,", "- When `showCompleted == false`,"],
  ["(`done === true`) todos are **hidden from the rendered tree**", "(`done == true`) todos are **hidden from the rendered tree**"],
  ["(`-listsScroller.offset() >= PULL_CREATE`)", "(`-pk_scroller_offset(lists_scroller) >= PULL_CREATE`)"],
  [
    "add a horizontal pan (`axis: \"x\"`) gesture on list rows.",
    "add a horizontal pan (horizontal-dominant drag) on list rows.",
  ],
];

const PHASE3_MAPS: Mapping[] = [
  ["while meeting strict HostOps efficiency", "while meeting strict UI-op efficiency"],
  [
    "Check `src/domain/metrics.ts` (`SELECT_BTN_RECT`, `PRIORITY_FILTER_RECT`, `BULK_MOVE_RECT`, `BULK_DONE_RECT`, `BULK_DELETE_RECT`, `SUBTASK_ROW_H`, `SUBTASK_BADGE_X`) and `src/domain/model.ts` (`Subtask`, `Priority`).",
    "Check `src/domain/metrics.h` (`SELECT_BTN_RECT`, `PRIORITY_FILTER_RECT`, `BULK_MOVE_RECT`, `BULK_DONE_RECT`, `BULK_DELETE_RECT`, `SUBTASK_ROW_H`, `SUBTASK_BADGE_X`) and `src/domain/model.h` (`subtask_t`, `priority_t`).",
  ],
  ["(`x: 8, y: 8, w: 76, h: 32`, hidden on Lists screen & while editing, high `zIndex`)", `(\`x: 8, y: 8, w: 76, h: 32\`, hidden on Lists screen & while editing, ${TOPMOST})`],
  ["- While in multi-select mode, render the bottom bulk action controls (high `zIndex`):", `- While in multi-select mode, render the bottom bulk action controls (${TOPMOST}):`],
  ["hidden on Lists screen, while editing, or in Select mode; high `zIndex`)", `hidden on Lists screen, while editing, or in Select mode; ${TOPMOST})`],
  [
    "(composing with `showCompleted`, non-destructive!)",
    "(composing with `showCompleted`, non-destructive!)",
  ],
  ["when `\"high\"`, only todos with `todo.priority === \"high\"` are rendered", "when `\"high\"`, only todos with `todo.priority == PRIORITY_HIGH` are rendered"],
  [
    "- Support complete hardware button navigation in `onFrame(buttons)` / `useFrame(buttons)` (edge-detected via `down = buttons & ~prev`)",
    "- Support complete hardware button navigation in a `pk_on_frame()` callback (edge-detected via `down = buttons & ~prev`)",
  ],
  [
    "(animated `scroller.scrollTo`, NOT `immediate: true`) so the focused row stays visible inside `hostViewport().height`.",
    "(animated `pk_scroller_scroll_to`, NOT `pk_scroller_jump_to`) so the focused row stays visible inside `pk_viewport_height()`.",
  ],
  ["relative to `vpH = hostViewport().height`", "relative to `vpH = pk_viewport_height()`"],
  ["- Keep **idle frames at 0 HostOps**", "- Keep **idle frames at 0 UI ops**"],
];

export const LVGL_SYSTEM_PROMPT = apply(SYSTEM_PROMPT, SYSTEM_MAPS, "system");
export const LVGL_PHASE1_PROMPT = apply(PHASE1_PROMPT, PHASE1_MAPS, "phase1");
export const LVGL_PHASE2_PROMPT = apply(PHASE2_PROMPT, PHASE2_MAPS, "phase2");
export const LVGL_PHASE3_PROMPT = apply(PHASE3_PROMPT, PHASE3_MAPS, "phase3");

if (import.meta.main) {
  console.log(LVGL_SYSTEM_PROMPT, "\n=====\n", LVGL_PHASE1_PROMPT, "\n=====\n", LVGL_PHASE2_PROMPT, "\n=====\n", LVGL_PHASE3_PROMPT);
}
