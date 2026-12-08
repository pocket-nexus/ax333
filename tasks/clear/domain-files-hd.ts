// hd-lang v0.0.11 ports of the shared Pocket Clear domain modules (src/domain/*).
// They carry the same seed data, color ramps, geometry, and keypad hit geometry
// as the TypeScript and C domain modules so the benchmark measures UI-stack
// authoring rather than arithmetic or coordinate memorization.
//
// The keypad table is generated from the grader's own KEYPAD_KEYS, so the key
// rectangles are identical to the ones the grader taps.

import { KEYPAD_KEYS } from "./keypad-ref.ts";

export const DOMAIN_MOD_HD = `# Re-export Pocket Clear domain submodules.
pub use pkg.domain.{model, palette, metrics, keypad}
`;

export const MODEL_HD = `# Pure seed data types for Pocket Clear (framework-agnostic).
# NOTE: State mutations (ordering, insert/remove, reorder, undo/redo command stack,
# subtask progress, priority filtering, cross-list moves) are intentionally left for
# you to implement cleanly in your framework!

@derive(Eq)
pub enum Priority:
    Normal
    High

pub struct Subtask:
    pub id: i32
    pub text: string
    pub done: bool

pub struct Todo:
    pub id: i32
    pub text: string
    pub done: bool
    pub priority: Priority
    pub subtasks: List[Subtask]

pub struct TodoList:
    pub id: i32
    pub title: string
    pub todos: List[Todo]

pub let MAX_TODOS: i32 = 24

pub struct IdGen:
    pub next_id: i32

pub fn id_gen_new() -> IdGen:
    IdGen { next_id: 1 }

pub fn allocate_id(gen: &mut IdGen) -> i32:
    id := gen.next_id
    gen.next_id = gen.next_id + 1
    id

pub fn make_todo(gen: &mut IdGen, text: string, done: bool, priority: Priority) -> Todo:
    Todo {
        id: allocate_id(gen),
        text: text,
        done: done,
        priority: priority,
        subtasks: [],
    }

pub fn make_list(gen: &mut IdGen, title: string, todos: List[Todo]) -> TodoList:
    TodoList {
        id: allocate_id(gen),
        title: title,
        todos: todos,
    }

pub fn seed_lists(gen: &mut IdGen) -> List[TodoList]:
    how_id := allocate_id(gen)
    let mut how_todos: List[Todo] = []
    how_todos.push(make_todo(gen, "Swipe right to complete", false, .Normal))
    how_todos.push(make_todo(gen, "Swipe left to delete", false, .Normal))
    how_todos.push(make_todo(gen, "Tap to edit", false, .Normal))
    how_todos.push(make_todo(gen, "Long tap to reorder", false, .Normal))
    how_todos.push(make_todo(gen, "Pull down to create new item", false, .Normal))
    how_todos.push(make_todo(gen, "Or tap in empty space below", false, .Normal))
    how_todos.push(make_todo(gen, "Pull down more to go back", false, .Normal))
    how_todos.push(make_todo(gen, "Pull up to clear", false, .Normal))
    how_todos.push(make_todo(gen, "Pinch two rows apart to insert", false, .Normal))

    personal_id := allocate_id(gen)
    let mut personal_todos: List[Todo] = []
    personal_todos.push(make_todo(gen, "Walk the dog", false, .High))
    personal_todos.push(make_todo(gen, "Buy groceries", false, .Normal))
    personal_todos.push(make_todo(gen, "Read a book", false, .High))
    personal_todos.push(make_todo(gen, "Call Mom", false, .Normal))

    work_id := allocate_id(gen)
    let mut work_todos: List[Todo] = []
    work_todos.push(make_todo(gen, "Ship benchmark", false, .High))
    work_todos.push(make_todo(gen, "Review PR", false, .Normal))
    work_todos.push(make_todo(gen, "Write report", false, .Normal))

    ideas_id := allocate_id(gen)
    let ideas_todos: List[Todo] = []

    let mut lists: List[TodoList] = []
    lists.push(TodoList { id: how_id, title: "How to Use", todos: how_todos })
    lists.push(TodoList { id: personal_id, title: "Personal", todos: personal_todos })
    lists.push(TodoList { id: work_id, title: "Work", todos: work_todos })
    lists.push(TodoList { id: ideas_id, title: "Ideas", todos: ideas_todos })
    lists
`;

export const PALETTE_HD = `# Clear row HSL color ramps (framework-agnostic). Colors are 0xRRGGBB.

let TODO_H: f64 = 354.0
let TODO_S: f64 = 100.0
let TODO_L: f64 = 46.0
let TODO_STEP_H: f64 = 7.0
let TODO_STEP_L: f64 = 2.0
let TODO_SPAN: i32 = 7

let LIST_H: f64 = 212.0
let LIST_S: f64 = 93.0
let LIST_L: f64 = 53.0
let LIST_STEP_H: f64 = -2.5
let LIST_STEP_S: f64 = 1.0
let LIST_STEP_L: f64 = 2.5
let LIST_SPAN: i32 = 5
let GRAD_L: f64 = 2.0

pub let DONE_FROM: i32 = 0x0c0c0c
pub let DONE_TO: i32 = 0x000000
pub let DONE_TEXT: i32 = 0x666666
pub let GREEN_FROM: i32 = 0x00b236
pub let GREEN_TO: i32 = 0x009e30
pub let RED_FROM: i32 = 0xf50018
pub let RED_TO: i32 = 0xe00016

pub struct GradPair:
    pub from: i32
    pub to: i32

fn abs_f64(x: f64) -> f64:
    if x < 0.0:
        -x
    else:
        x

fn clamp_f64(x: f64, lo: f64, hi: f64) -> f64:
    if x < lo:
        lo
    else if x > hi:
        hi
    else:
        x

fn min_f64(a: f64, b: f64) -> f64:
    if a < b:
        a
    else:
        b

fn mod_pos(x: f64, m: f64) -> f64:
    q := f64(i32(x / m))
    let r: f64 = x - q * m
    while r < 0.0:
        r = r + m
    while r >= m:
        r = r - m
    r

fn channel(value: f64) -> i32:
    if value <= 0.0:
        return 0
    if value >= 255.0:
        return 255
    i32(value + 0.5)

pub fn hsl(h: f64, s: f64, l: f64) -> i32:
    hue := mod_pos(h, 360.0)
    sat := clamp_f64(s, 0.0, 100.0) / 100.0
    lig := clamp_f64(l, 0.0, 100.0) / 100.0
    c := (1.0 - abs_f64(2.0 * lig - 1.0)) * sat
    x := c * (1.0 - abs_f64(mod_pos(hue / 60.0, 2.0) - 1.0))
    m := lig - c / 2.0
    let r: f64 = 0.0
    let g: f64 = 0.0
    let b: f64 = 0.0
    if hue < 60.0:
        r = c
        g = x
        b = 0.0
    else if hue < 120.0:
        r = x
        g = c
        b = 0.0
    else if hue < 180.0:
        r = 0.0
        g = c
        b = x
    else if hue < 240.0:
        r = 0.0
        g = x
        b = c
    else if hue < 300.0:
        r = x
        g = 0.0
        b = c
    else:
        r = c
        g = 0.0
        b = x
    ri := channel((r + m) * 255.0)
    gi := channel((g + m) * 255.0)
    bi := channel((b + m) * 255.0)
    (ri << 16) | (gi << 8) | bi

pub fn todo_row_colors(order: i32, pending_rows: i32) -> GradPair:
    let step_h: f64 = TODO_STEP_H
    let step_l: f64 = TODO_STEP_L
    if pending_rows > TODO_SPAN:
        step_h = (TODO_STEP_H * f64(TODO_SPAN)) / f64(pending_rows)
        step_l = (TODO_STEP_L * f64(TODO_SPAN)) / f64(pending_rows)
    h := TODO_H + f64(order) * step_h
    s := if order != 0: TODO_S - 10.0 else: TODO_S
    l := TODO_L + f64(order) * step_l
    GradPair { from: hsl(h, s, l + GRAD_L), to: hsl(h, s, l - GRAD_L) }

pub fn list_row_colors(order: i32, rows: i32) -> GradPair:
    let step_h: f64 = LIST_STEP_H
    step_s := if rows > LIST_SPAN: (LIST_STEP_S * f64(LIST_SPAN)) / f64(rows) else: LIST_STEP_S
    let step_l: f64 = LIST_STEP_L
    if rows > LIST_SPAN:
        step_h = (LIST_STEP_H * f64(LIST_SPAN)) / f64(rows)
        step_l = (LIST_STEP_L * f64(LIST_SPAN)) / f64(rows)
    h := LIST_H + f64(order) * step_h
    s := min_f64(100.0, LIST_S + f64(order) * step_s)
    l := min_f64(100.0, LIST_L + f64(order) * step_l)
    GradPair { from: hsl(h, s, l + GRAD_L), to: hsl(h, s, l - GRAD_L) }
`;

export const METRICS_HD = `# Shared geometry & gesture thresholds for Pocket Clear (320x480 logical px).

use pkg.ui.{Rect}

pub let SCREEN_W: i32 = 320
pub let SCREEN_H: i32 = 480

# Height of every list row and todo row.
pub let ROW_H: i32 = 62

# Displayed overscroll thresholds (px).
pub let PULL_CREATE: i32 = 62
pub let PULL_BACK: i32 = 124
pub let PULL_CLEAR: i32 = 124
pub let OVERSCROLL: i32 = 160

# Horizontal swipe threshold to commit complete (right) or delete (left).
pub let SWIPE_COMMIT: i32 = 62

# Two-finger vertical pinch spread threshold to insert a row.
pub let PINCH_COMMIT: i32 = 30

# Long-press hold duration (virtual seconds / ms) to pick up a row.
pub let LONG_PRESS_SEC: f64 = 0.45
pub let LONG_PRESS_MS: i32 = 450

# Screen transition duration (ms).
pub let SWITCH_MS: i32 = 260

# Height of the docked touch keypad while editing.
pub let KB_H: i32 = 160

# Phase 2 & Phase 3 UI control rects (screen coordinates).
pub let FILTER_BTN_RECT: Rect = Rect { x: 172, y: 8, w: 76, h: 32 }
pub let PRIORITY_FILTER_RECT: Rect = Rect { x: 8, y: 376, w: 96, h: 32 }
pub let UNDO_BANNER_RECT: Rect = Rect { x: 16, y: 424, w: 288, h: 44 }
pub let SELECT_BTN_RECT: Rect = Rect { x: 8, y: 8, w: 76, h: 32 }
pub let BULK_MOVE_RECT: Rect = Rect { x: 16, y: 376, w: 288, h: 40 }
pub let BULK_DONE_RECT: Rect = Rect { x: 16, y: 424, w: 136, h: 44 }
pub let BULK_DELETE_RECT: Rect = Rect { x: 168, y: 424, w: 136, h: 44 }
pub let SUBTASK_ROW_H: i32 = 44
pub let SUBTASK_BADGE_X: i32 = 256
`;

function hdStr(s: string | undefined): string {
  if (s === undefined) return `""`;
  return JSON.stringify(s);
}

const hdKeyRows = KEYPAD_KEYS.map((k) => {
  const action =
    k.action === "backspace" ? ".Backspace" : k.action === "return" ? ".Return" : ".None";
  return `    keys.push(KeySpec { label: ${hdStr(k.label)}, ch: ${hdStr(k.ch)}, action: ${action}, x: ${k.x}, y: ${k.y}, w: ${k.w}, h: ${k.h} })`;
}).join("\n");

export const KEYPAD_HD = `# Deterministic touch keypad geometry docked at y = SCREEN_H - KB_H (320..480).
# Every framework renders these keys with its own UI primitives and routes
# touches inside { x: 0, y: SCREEN_H - KB_H, w: SCREEN_W, h: KB_H } via hit_key().

use pkg.domain.metrics.{KB_H, SCREEN_H}

@derive(Eq)
pub enum KeyAction:
    None
    Backspace
    Return

pub struct KeySpec:
    pub label: string
    pub ch: string
    pub action: KeyAction
    pub x: i32
    pub y: i32
    pub w: i32
    pub h: i32

pub let KEYPAD_TOP: i32 = SCREEN_H - KB_H

pub fn keypad_keys() -> List[KeySpec]:
    let mut keys: List[KeySpec] = []
${hdKeyRows}
    keys

# Hit-test a screen-space touch coordinate against the keypad; .None if outside.
pub fn hit_key(screen_x: i32, screen_y: i32) -> KeySpec?:
    local_y := screen_y - KEYPAD_TOP
    if local_y < 0 || local_y > KB_H:
        return .None
    keys := keypad_keys()
    for k in keys:
        if screen_x >= k.x && screen_x <= k.x + k.w && local_y >= k.y && local_y <= k.y + k.h:
            return .Some(k)
    .None
`;
