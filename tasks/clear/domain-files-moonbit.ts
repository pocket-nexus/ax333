// MoonBit v1.0 ports of the shared Pocket Clear domain modules (src/domain/*).
// They carry the same seed data, color ramps, geometry, and keypad hit geometry
// as the TypeScript and C domain modules so the benchmark measures UI-stack
// authoring rather than arithmetic or coordinate memorization.
//
// The keypad table is generated from the grader's own KEYPAD_KEYS, so the key
// rectangles are identical to the ones the grader taps.

import { KEYPAD_KEYS } from "./keypad-ref.ts";

export const DOMAIN_MOON_PKG = `import {
  "ax333/app/ui",
}

options(
  "warnings": "-15",
)
`;

export const MODEL_MBT = `// Pure seed data types for Pocket Clear (framework-agnostic).
// NOTE: State mutations (ordering, insert/remove, reorder, undo/redo command stack,
// subtask progress, priority filtering, cross-list moves) are intentionally left for
// you to implement cleanly in your framework!

#derive(Eq)
pub(all) enum Priority {
  Normal
  High
}

pub(all) struct Subtask {
  id : Int
  mut text : String
  mut done : Bool
}

pub(all) struct Todo {
  id : Int
  mut text : String
  mut done : Bool
  mut priority : Priority
  subtasks : Array[Subtask]
}

pub(all) struct TodoList {
  id : Int
  mut title : String
  todos : Array[Todo]
}

pub const MAX_TODOS : Int = 24

let next_id : Ref[Int] = Ref(1)

pub fn allocate_id() -> Int {
  let id = next_id.val
  next_id.val = id + 1
  id
}

pub fn make_todo(text : String, done : Bool, priority : Priority) -> Todo {
  { id: allocate_id(), text, done, priority, subtasks: [] }
}

pub fn make_list(title : String, items : Array[(String, Priority)]) -> TodoList {
  let id = allocate_id()
  let todos : Array[Todo] = []
  for item in items {
    todos.push(make_todo(item.0, false, item.1))
  }
  { id, title, todos }
}

pub fn seed_lists() -> Array[TodoList] {
  [
    make_list("How to Use", [
      ("Swipe right to complete", Normal),
      ("Swipe left to delete", Normal),
      ("Tap to edit", Normal),
      ("Long tap to reorder", Normal),
      ("Pull down to create new item", Normal),
      ("Or tap in empty space below", Normal),
      ("Pull down more to go back", Normal),
      ("Pull up to clear", Normal),
      ("Pinch two rows apart to insert", Normal),
    ]),
    make_list("Personal", [
      ("Walk the dog", High),
      ("Buy groceries", Normal),
      ("Read a book", High),
      ("Call Mom", Normal),
    ]),
    make_list("Work", [
      ("Ship benchmark", High),
      ("Review PR", Normal),
      ("Write report", Normal),
    ]),
    make_list("Ideas", []),
  ]
}
`;

export const PALETTE_MBT = `// Clear row HSL color ramps (framework-agnostic). Colors are 0xRRGGBB.

const TODO_H : Double = 354.0
const TODO_S : Double = 100.0
const TODO_L : Double = 46.0
const TODO_STEP_H : Double = 7.0
const TODO_STEP_L : Double = 2.0
const TODO_SPAN : Int = 7

const LIST_H : Double = 212.0
const LIST_S : Double = 93.0
const LIST_L : Double = 53.0
const LIST_STEP_H : Double = -2.5
const LIST_STEP_S : Double = 1.0
const LIST_STEP_L : Double = 2.5
const LIST_SPAN : Int = 5
const GRAD_L : Double = 2.0

pub const DONE_FROM : Int = 0x0c0c0c
pub const DONE_TO : Int = 0x000000
pub const DONE_TEXT : Int = 0x666666
pub const GREEN_FROM : Int = 0x00b236
pub const GREEN_TO : Int = 0x009e30
pub const RED_FROM : Int = 0xf50018
pub const RED_TO : Int = 0xe00016

pub(all) struct GradPair {
  from : Int
  to : Int
}

fn abs_d(x : Double) -> Double {
  if x < 0.0 { -x } else { x }
}

fn clamp_d(x : Double, lo : Double, hi : Double) -> Double {
  if x < lo { lo } else if x > hi { hi } else { x }
}

fn min_d(a : Double, b : Double) -> Double {
  if a < b { a } else { b }
}

fn mod_pos(x : Double, m : Double) -> Double {
  let q = (x / m).to_int().to_double()
  let mut r = x - q * m
  while r < 0.0 {
    r = r + m
  }
  while r >= m {
    r = r - m
  }
  r
}

fn channel(value : Double) -> Int {
  if value <= 0.0 {
    return 0
  }
  if value >= 255.0 {
    return 255
  }
  (value + 0.5).to_int()
}

pub fn hsl(h : Double, s : Double, l : Double) -> Int {
  let hue = mod_pos(h, 360.0)
  let sat = clamp_d(s, 0.0, 100.0) / 100.0
  let lig = clamp_d(l, 0.0, 100.0) / 100.0
  let c = (1.0 - abs_d(2.0 * lig - 1.0)) * sat
  let x = c * (1.0 - abs_d(mod_pos(hue / 60.0, 2.0) - 1.0))
  let m = lig - c / 2.0
  let (r, g, b) = if hue < 60.0 {
    (c, x, 0.0)
  } else if hue < 120.0 {
    (x, c, 0.0)
  } else if hue < 180.0 {
    (0.0, c, x)
  } else if hue < 240.0 {
    (0.0, x, c)
  } else if hue < 300.0 {
    (x, 0.0, c)
  } else {
    (c, 0.0, x)
  }
  let ri = channel((r + m) * 255.0)
  let gi = channel((g + m) * 255.0)
  let bi = channel((b + m) * 255.0)
  (ri << 16) | (gi << 8) | bi
}

pub fn todo_row_colors(order : Int, pending_rows : Int) -> GradPair {
  let mut step_h = TODO_STEP_H
  let mut step_l = TODO_STEP_L
  if pending_rows > TODO_SPAN {
    step_h = TODO_STEP_H * TODO_SPAN.to_double() / pending_rows.to_double()
    step_l = TODO_STEP_L * TODO_SPAN.to_double() / pending_rows.to_double()
  }
  let h = TODO_H + order.to_double() * step_h
  let s = if order != 0 { TODO_S - 10.0 } else { TODO_S }
  let l = TODO_L + order.to_double() * step_l
  { from: hsl(h, s, l + GRAD_L), to: hsl(h, s, l - GRAD_L) }
}

pub fn list_row_colors(order : Int, rows : Int) -> GradPair {
  let mut step_h = LIST_STEP_H
  let step_s = if rows > LIST_SPAN {
    LIST_STEP_S * LIST_SPAN.to_double() / rows.to_double()
  } else {
    LIST_STEP_S
  }
  let mut step_l = LIST_STEP_L
  if rows > LIST_SPAN {
    step_h = LIST_STEP_H * LIST_SPAN.to_double() / rows.to_double()
    step_l = LIST_STEP_L * LIST_SPAN.to_double() / rows.to_double()
  }
  let h = LIST_H + order.to_double() * step_h
  let s = min_d(100.0, LIST_S + order.to_double() * step_s)
  let l = min_d(100.0, LIST_L + order.to_double() * step_l)
  { from: hsl(h, s, l + GRAD_L), to: hsl(h, s, l - GRAD_L) }
}
`;

export const METRICS_MBT = `// Shared geometry & gesture thresholds for Pocket Clear (320x480 logical px).

pub const SCREEN_W : Int = 320
pub const SCREEN_H : Int = 480

// Height of every list row and todo row.
pub const ROW_H : Int = 62

// Displayed overscroll thresholds (px).
pub const PULL_CREATE : Int = 62
pub const PULL_BACK : Int = 124
pub const PULL_CLEAR : Int = 124
pub const OVERSCROLL : Int = 160

// Horizontal swipe threshold to commit complete (right) or delete (left).
pub const SWIPE_COMMIT : Int = 62

// Two-finger vertical pinch spread threshold to insert a row.
pub const PINCH_COMMIT : Int = 30

// Long-press hold duration (virtual seconds / ms) to pick up a row.
pub const LONG_PRESS_SEC : Double = 0.45
pub const LONG_PRESS_MS : Int = 450

// Screen transition duration (ms).
pub const SWITCH_MS : Int = 260

// Height of the docked touch keypad while editing.
pub const KB_H : Int = 160

// Phase 2 & Phase 3 UI control rects (screen coordinates).
pub let filter_btn_rect : @ui.Rect = { x: 172, y: 8, w: 76, h: 32 }
pub let priority_filter_rect : @ui.Rect = { x: 8, y: 376, w: 96, h: 32 }
pub let undo_banner_rect : @ui.Rect = { x: 16, y: 424, w: 288, h: 44 }
pub let select_btn_rect : @ui.Rect = { x: 8, y: 8, w: 76, h: 32 }
pub let bulk_move_rect : @ui.Rect = { x: 16, y: 376, w: 288, h: 40 }
pub let bulk_done_rect : @ui.Rect = { x: 16, y: 424, w: 136, h: 44 }
pub let bulk_delete_rect : @ui.Rect = { x: 168, y: 424, w: 136, h: 44 }
pub const SUBTASK_ROW_H : Int = 44
pub const SUBTASK_BADGE_X : Int = 256
`;

function mbtStr(s: string | undefined): string {
  if (s === undefined) return `""`;
  return JSON.stringify(s);
}

const mbtKeyRows = KEYPAD_KEYS.map((k) => {
  const action =
    k.action === "backspace" ? "Backspace" : k.action === "return" ? "Return" : "NoAction";
  return `  { label: ${mbtStr(k.label)}, ch: ${mbtStr(k.ch)}, action: ${action}, x: ${k.x}, y: ${k.y}, w: ${k.w}, h: ${k.h} },`;
}).join("\n");

export const KEYPAD_MBT = `// Deterministic touch keypad geometry docked at y = SCREEN_H - KB_H (320..480).
// Every framework renders these keys with its own UI primitives and routes
// touches inside { x: 0, y: SCREEN_H - KB_H, w: SCREEN_W, h: KB_H } via hit_key().

#derive(Eq)
pub(all) enum KeyAction {
  NoAction
  Backspace
  Return
}

pub(all) struct KeySpec {
  label : String
  ch : String
  action : KeyAction
  x : Int
  y : Int
  w : Int
  h : Int
}

pub const KEYPAD_TOP : Int = 320

pub let keypad_keys : Array[KeySpec] = [
${mbtKeyRows}
]

// Hit-test a screen-space touch coordinate against the keypad; None if outside.
pub fn hit_key(screen_x : Int, screen_y : Int) -> KeySpec? {
  let local_y = screen_y - KEYPAD_TOP
  if local_y < 0 || local_y > KB_H {
    return None
  }
  for k in keypad_keys {
    if screen_x >= k.x && screen_x <= k.x + k.w && local_y >= k.y && local_y <= k.y + k.h {
      return Some(k)
    }
  }
  None
}
`;
