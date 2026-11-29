// Shared framework-agnostic domain modules copied verbatim into every
// framework's isolated eval workspace (`src/domain/*`).
//
// Providing identical pure data logic, color ramps, geometry constants, and
// touch keypad hit geometry guarantees the benchmark measures UI framework
// authoring ergonomics rather than arithmetic or coordinate memorization.

export const MODEL_TS = `// Pure data model for Pocket Clear (framework-agnostic).

export interface Subtask {
  id: number;
  text: string;
  done: boolean;
}

export interface Todo {
  id: number;
  text: string;
  done: boolean;
  subtasks: Subtask[];
}

export interface TodoList {
  id: number;
  title: string;
  todos: Todo[];
}

export const MAX_TODOS = 24;

let nextId = 1;

export function makeTodo(text: string, done = false): Todo {
  return { id: nextId++, text, done, subtasks: [] };
}

export function addSubtask(todo: Todo, text?: string): Subtask {
  const n = todo.subtasks.length + 1;
  const sub: Subtask = { id: nextId++, text: text ?? \`Step \${n}\`, done: false };
  todo.subtasks.push(sub);
  return sub;
}

export function toggleSubtask(todo: Todo, subId: number): void {
  const sub = todo.subtasks.find((s) => s.id === subId);
  if (sub) sub.done = !sub.done;
}

export function subtaskProgress(todo: Todo): string {
  const done = todo.subtasks.filter((s) => s.done).length;
  return \`\${done}/\${todo.subtasks.length}\`;
}

export function makeList(title: string, texts: readonly string[]): TodoList {
  return { id: nextId++, title, todos: texts.map((text) => makeTodo(text)) };
}

/** Display order: pending items first, then completed items in completion order. */
export function ordered(list: TodoList): Todo[] {
  const pending: Todo[] = [];
  const done: Todo[] = [];
  for (const todo of list.todos) (todo.done ? done : pending).push(todo);
  return pending.concat(done);
}

export function pendingCount(list: TodoList): number {
  let count = 0;
  for (const todo of list.todos) if (!todo.done) count += 1;
  return count;
}

/** Insert a new pending todo at \`index\` within the pending stack. */
export function insertTodo(list: TodoList, index: number, text: string): Todo | null {
  if (list.todos.length >= MAX_TODOS) return null;
  const todo = makeTodo(text);
  let seen = 0;
  for (let i = 0; i < list.todos.length; i += 1) {
    if (list.todos[i].done) continue;
    if (seen === index) {
      list.todos.splice(i, 0, todo);
      return todo;
    }
    seen += 1;
  }
  list.todos.push(todo);
  return todo;
}

/** Remove \`todo\` and return its display index in \`ordered(list)\` before removal, or -1. */
export function removeTodo(list: TodoList, todo: Todo): number {
  const displayIdx = ordered(list).indexOf(todo);
  const i = list.todos.indexOf(todo);
  if (i >= 0) list.todos.splice(i, 1);
  return displayIdx;
}

/** Restore a previously deleted todo at \`displayIndex\` (used for Undo). */
export function restoreTodoAt(list: TodoList, todo: Todo, displayIndex: number): void {
  if (list.todos.includes(todo)) return;
  if (todo.done) {
    list.todos.push(todo);
    return;
  }
  let seen = 0;
  for (let i = 0; i < list.todos.length; i += 1) {
    if (list.todos[i].done) continue;
    if (seen === displayIndex) {
      list.todos.splice(i, 0, todo);
      return;
    }
    seen += 1;
  }
  list.todos.push(todo);
}

/** Toggle completion: done items move to the end of the done pile. */
export function setDone(list: TodoList, todo: Todo, done: boolean): void {
  const i = list.todos.indexOf(todo);
  if (i >= 0) list.todos.splice(i, 1);
  todo.done = done;
  list.todos.push(todo);
}

/** Move a pending todo from pending index \`from\` to \`to\`. */
export function movePending(list: TodoList, from: number, to: number): void {
  const pending = ordered(list).filter((t) => !t.done);
  if (from < 0 || from >= pending.length || to < 0 || to >= pending.length || from === to) return;
  const [todo] = pending.splice(from, 1);
  pending.splice(to, 0, todo);
  const done = list.todos.filter((t) => t.done);
  list.todos = pending.concat(done);
}

export function clearDone(list: TodoList): number {
  const before = list.todos.length;
  list.todos = list.todos.filter((t) => !t.done);
  return before - list.todos.length;
}

/** Insert a new list at \`index\`. */
export function addList(lists: TodoList[], index: number, title: string): TodoList {
  const list = makeList(title, []);
  const clamped = Math.max(0, Math.min(lists.length, index));
  lists.splice(clamped, 0, list);
  return list;
}

/** Remove list at \`index\`. */
export function removeList(lists: TodoList[], index: number): TodoList | null {
  if (index < 0 || index >= lists.length) return null;
  const [removed] = lists.splice(index, 1);
  return removed ?? null;
}

export function seedLists(): TodoList[] {
  return [
    makeList("How to Use", [
      "Swipe right to complete",
      "Swipe left to delete",
      "Tap to edit",
      "Long tap to reorder",
      "Pull down to create new item",
      "Or tap in empty space below",
      "Pull down more to go back",
      "Pull up to clear",
      "Pinch two rows apart to insert",
    ]),
    makeList("Personal", [
      "Walk the dog",
      "Buy groceries",
      "Read a book",
      "Call Mom",
    ]),
    makeList("Work", [
      "Ship benchmark",
      "Review PR",
      "Write report",
    ]),
    makeList("Ideas", []),
  ];
}
`;

export const PALETTE_TS = `// Clear row HSL color ramps (framework-agnostic).

const TODO_H = 354;
const TODO_S = 100;
const TODO_L = 46;
const TODO_STEP_H = 7;
const TODO_STEP_L = 2;
const TODO_SPAN = 7;

const LIST_H = 212;
const LIST_S = 93;
const LIST_L = 53;
const LIST_STEP_H = -2.5;
const LIST_STEP_S = 1;
const LIST_STEP_L = 2.5;
const LIST_SPAN = 5;
const GRAD_L = 2;

export const DONE_FROM = "#0c0c0c";
export const DONE_TO = "#000000";
export const DONE_TEXT = "#666666";
export const GREEN_FROM = "#00b236";
export const GREEN_TO = "#009e30";
export const RED_FROM = "#f50018";
export const RED_TO = "#e00016";

function hex2(value: number): string {
  const v = Math.max(0, Math.min(255, Math.round(value)));
  return (v < 16 ? "0" : "") + v.toString(16);
}

export function hsl(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return \`#\${hex2((r + m) * 255)}\${hex2((g + m) * 255)}\${hex2((b + m) * 255)}\`;
}

export function todoRowColors(order: number, pendingRows: number): readonly [string, string] {
  let stepH = TODO_STEP_H;
  let stepL = TODO_STEP_L;
  if (pendingRows > TODO_SPAN) {
    stepH = (TODO_STEP_H * TODO_SPAN) / pendingRows;
    stepL = (TODO_STEP_L * TODO_SPAN) / pendingRows;
  }
  const h = TODO_H + order * stepH;
  const s = order ? TODO_S - 10 : TODO_S;
  const l = TODO_L + order * stepL;
  return [hsl(h, s, l + GRAD_L), hsl(h, s, l - GRAD_L)];
}

export function listRowColors(order: number, rows: number): readonly [string, string] {
  let stepH = LIST_STEP_H;
  let stepS = LIST_S_SAFE(rows);
  let stepL = LIST_STEP_L;
  if (rows > LIST_SPAN) {
    stepH = (LIST_STEP_H * LIST_SPAN) / rows;
    stepL = (LIST_STEP_L * LIST_SPAN) / rows;
  }
  const h = LIST_H + order * stepH;
  const s = Math.min(100, LIST_S + order * stepS);
  const l = Math.min(100, LIST_L + order * stepL);
  return [hsl(h, s, l + GRAD_L), hsl(h, s, l - GRAD_L)];
}

function LIST_S_SAFE(rows: number): number {
  return rows > LIST_SPAN ? (LIST_STEP_S * LIST_SPAN) / rows : LIST_STEP_S;
}
`;

export const METRICS_TS = `// Shared geometry & gesture thresholds for Pocket Clear (320x480 logical px).

export const SCREEN_W = 320;
export const SCREEN_H = 480;

/** Height of every list row and todo row. */
export const ROW_H = 62;

/** Displayed overscroll thresholds (px). */
export const PULL_CREATE = ROW_H;
export const PULL_BACK = ROW_H * 2;
export const PULL_CLEAR = ROW_H * 2;
export const OVERSCROLL = 160;

/** Horizontal swipe threshold to commit complete (right) or delete (left). */
export const SWIPE_COMMIT = ROW_H;

/** Two-finger vertical pinch spread threshold to insert a row. */
export const PINCH_COMMIT = 30;

/** Long-press hold duration (virtual seconds) to pick up a row. */
export const LONG_PRESS_SEC = 0.45;

/** Screen transition duration (ms). */
export const SWITCH_MS = 260;

/** Height of the docked touch keypad while editing. */
export const KB_H = 160;

/** Phase 2 & Phase 3 UI control rects (screen coordinates). */
export const FILTER_BTN_RECT = { x: 236, y: 8, w: 76, h: 32 } as const;
export const UNDO_BANNER_RECT = { x: 16, y: 424, w: 288, h: 44 } as const;
export const SELECT_BTN_RECT = { x: 8, y: 8, w: 76, h: 32 } as const;
export const BULK_DONE_RECT = { x: 16, y: 424, w: 136, h: 44 } as const;
export const BULK_DELETE_RECT = { x: 168, y: 424, w: 136, h: 44 } as const;
export const SUBTASK_ROW_H = 44;
export const SUBTASK_BADGE_X = 256;
`;

export const KEYPAD_TS = `// Deterministic touch keypad geometry docked at y = SCREEN_H - KB_H (320..480).
// Every framework renders these keys with its own UI primitives and routes
// touches inside { x: 0, y: SCREEN_H - KB_H, w: SCREEN_W, h: KB_H } via hitKey().

import { KB_H, SCREEN_H, SCREEN_W } from "./metrics.ts";

export interface KeySpec {
  readonly label: string;
  readonly ch?: string;
  readonly action?: "backspace" | "return";
  /** Coordinates relative to the keypad top-left (0, SCREEN_H - KB_H). */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const PAD = 4;
const GAP = 4;
const ROW_H = 34;

function buildRow(
  rowIndex: number,
  defs: ReadonlyArray<{ label: string; ch?: string; action?: "backspace" | "return"; flex?: number }>,
): KeySpec[] {
  const totalFlex = defs.reduce((acc, d) => acc + (d.flex ?? 1), 0);
  const availW = SCREEN_W - PAD * 2 - GAP * (defs.length - 1);
  const y = PAD + rowIndex * (ROW_H + GAP);
  let cursor = PAD;
  return defs.map((d) => {
    const w = Math.round((availW * (d.flex ?? 1)) / totalFlex);
    const spec: KeySpec = {
      label: d.label,
      ...(d.ch !== undefined ? { ch: d.ch } : {}),
      ...(d.action !== undefined ? { action: d.action } : {}),
      x: cursor,
      y,
      w,
      h: ROW_H,
    };
    cursor += w + GAP;
    return spec;
  });
}

const ROW0 = buildRow(0, [..."qwertyuiop"].map((ch) => ({ label: ch, ch })));
const ROW1 = buildRow(1, [..."asdfghjkl"].map((ch) => ({ label: ch, ch })));
const ROW2 = buildRow(2, [
  ...[..."zxcvbnm"].map((ch) => ({ label: ch, ch })),
  { label: "Del", action: "backspace", flex: 1.8 },
]);
const ROW3 = buildRow(3, [
  { label: "Space", ch: " ", flex: 3 },
  { label: "Done", action: "return", flex: 1.6 },
]);

export const KEYPAD_KEYS: readonly KeySpec[] = [...ROW0, ...ROW1, ...ROW2, ...ROW3];

export const KEYPAD_TOP = SCREEN_H - KB_H;

/** Hit-test a screen-space touch coordinate (screenX, screenY) against the keypad. */
export function hitKey(screenX: number, screenY: number): KeySpec | null {
  const localY = screenY - KEYPAD_TOP;
  if (localY < 0 || localY > KB_H) return null;
  for (const key of KEYPAD_KEYS) {
    if (
      screenX >= key.x &&
      screenX <= key.x + key.w &&
      localY >= key.y &&
      localY <= key.y + key.h
    ) {
      return key;
    }
  }
  return null;
}

/** Screen-space center (x, y) of a key matching \`predicate\`. */
export function keyScreenCenter(predicate: (k: KeySpec) => boolean): readonly [number, number] {
  const key = KEYPAD_KEYS.find(predicate);
  if (!key) throw new Error("keypad: key not found");
  return [Math.round(key.x + key.w / 2), Math.round(KEYPAD_TOP + key.y + key.h / 2)];
}
`;
