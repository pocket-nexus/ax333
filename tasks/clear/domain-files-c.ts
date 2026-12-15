// C ports of the shared Pocket Clear domain modules (src/domain/*) for the
// C + LVGL track. They carry the same seed data, color ramps, geometry and
// keypad hit geometry as the TypeScript modules every PocketJS framework gets,
// so the comparison measures UI-stack authoring rather than arithmetic.
//
// The keypad table is generated from the grader's own KEYPAD_KEYS, so the key
// rectangles are identical to the ones the grader taps.

import { KEYPAD_KEYS } from "./keypad-ref.ts";

export const MODEL_H = `/* Pure seed data types for Pocket Clear (framework-agnostic).
 * NOTE: State mutations (ordering, insert/remove, reorder, undo/redo command stack,
 * subtask progress, priority filtering, cross-list moves) are intentionally left for
 * you to implement cleanly in your framework! */
#ifndef CLEAR_MODEL_H
#define CLEAR_MODEL_H

#include <stdbool.h>

typedef enum { PRIORITY_NORMAL = 0, PRIORITY_HIGH = 1 } priority_t;

#define MAX_TODOS 24
#define MAX_SUBTASKS 16
#define MAX_LISTS 16
#define TEXT_MAX 64

typedef struct {
    int id;
    char text[TEXT_MAX];
    bool done;
} subtask_t;

typedef struct {
    int id;
    char text[TEXT_MAX];
    bool done;
    priority_t priority;
    subtask_t subtasks[MAX_SUBTASKS];
    int subtask_count;
} todo_t;

typedef struct {
    int id;
    char title[TEXT_MAX];
    todo_t todos[MAX_TODOS];
    int todo_count;
} todo_list_t;

int allocate_id(void);

todo_t make_todo(const char * text, bool done, priority_t priority);

/** Builds a list from \`count\` item texts (priorities may be NULL = all normal). */
void make_list(todo_list_t * out, const char * title, const char * const * texts,
               const priority_t * priorities, int count);

/** Writes the seed lists into \`out\` (capacity >= 4); returns the number written (4). */
int seed_lists(todo_list_t * out, int capacity);

#endif /* CLEAR_MODEL_H */
`;

export const MODEL_C = `#include "model.h"
#include <string.h>

static int next_id = 1;

int allocate_id(void)
{
    return next_id++;
}

static void copy_text(char * dst, const char * src)
{
    size_t n = strlen(src);
    if(n >= TEXT_MAX) n = TEXT_MAX - 1;
    memcpy(dst, src, n);
    dst[n] = 0;
}

todo_t make_todo(const char * text, bool done, priority_t priority)
{
    todo_t t;
    memset(&t, 0, sizeof t);
    t.id = next_id++;
    copy_text(t.text, text);
    t.done = done;
    t.priority = priority;
    t.subtask_count = 0;
    return t;
}

void make_list(todo_list_t * out, const char * title, const char * const * texts,
               const priority_t * priorities, int count)
{
    memset(out, 0, sizeof *out);
    out->id = next_id++;
    copy_text(out->title, title);
    if(count > MAX_TODOS) count = MAX_TODOS;
    for(int i = 0; i < count; i++) {
        out->todos[i] = make_todo(texts[i], false, priorities ? priorities[i] : PRIORITY_NORMAL);
    }
    out->todo_count = count;
}

int seed_lists(todo_list_t * out, int capacity)
{
    static const char * const how[] = {
        "Swipe right to complete",
        "Swipe left to delete",
        "Tap to edit",
        "Long tap to reorder",
        "Pull down to create new item",
        "Or tap in empty space below",
        "Pull down more to go back",
        "Pull up to clear",
        "Pinch two rows apart to insert",
    };
    static const char * const personal[] = {"Walk the dog", "Buy groceries", "Read a book", "Call Mom"};
    static const priority_t personal_p[] = {PRIORITY_HIGH, PRIORITY_NORMAL, PRIORITY_HIGH, PRIORITY_NORMAL};
    static const char * const work[] = {"Ship benchmark", "Review PR", "Write report"};
    static const priority_t work_p[] = {PRIORITY_HIGH, PRIORITY_NORMAL, PRIORITY_NORMAL};
    if(capacity < 4) return 0;
    make_list(&out[0], "How to Use", how, NULL, 9);
    make_list(&out[1], "Personal", personal, personal_p, 4);
    make_list(&out[2], "Work", work, work_p, 3);
    make_list(&out[3], "Ideas", NULL, NULL, 0);
    return 4;
}
`;

export const PALETTE_H = `/* Clear row HSL color ramps (framework-agnostic). Colors are 0xRRGGBB
 * (use lv_color_hex()). */
#ifndef CLEAR_PALETTE_H
#define CLEAR_PALETTE_H

#include <stdint.h>

#define DONE_FROM 0x0c0c0cu
#define DONE_TO 0x000000u
#define DONE_TEXT 0x666666u
#define GREEN_FROM 0x00b236u
#define GREEN_TO 0x009e30u
#define RED_FROM 0xf50018u
#define RED_TO 0xe00016u

typedef struct {
    uint32_t from; /* top of the vertical gradient */
    uint32_t to;   /* bottom of the vertical gradient */
} grad_pair_t;

uint32_t hsl(double h, double s, double l);

grad_pair_t todo_row_colors(int order, int pending_rows);

grad_pair_t list_row_colors(int order, int rows);

#endif /* CLEAR_PALETTE_H */
`;

export const PALETTE_C = `#include "palette.h"
#include <math.h>

#define TODO_H 354.0
#define TODO_S 100.0
#define TODO_L 46.0
#define TODO_STEP_H 7.0
#define TODO_STEP_L 2.0
#define TODO_SPAN 7

#define LIST_H 212.0
#define LIST_S 93.0
#define LIST_L 53.0
#define LIST_STEP_H (-2.5)
#define LIST_STEP_S 1.0
#define LIST_STEP_L 2.5
#define LIST_SPAN 5
#define GRAD_L 2.0

static int channel(double value)
{
    double v = floor(value + 0.5);
    if(v < 0) v = 0;
    if(v > 255) v = 255;
    return (int)v;
}

uint32_t hsl(double h, double s, double l)
{
    double hue = fmod(fmod(h, 360.0) + 360.0, 360.0);
    double sat = fmax(0.0, fmin(100.0, s)) / 100.0;
    double lig = fmax(0.0, fmin(100.0, l)) / 100.0;
    double c = (1.0 - fabs(2.0 * lig - 1.0)) * sat;
    double x = c * (1.0 - fabs(fmod(hue / 60.0, 2.0) - 1.0));
    double m = lig - c / 2.0;
    double r = 0, g = 0, b = 0;
    if(hue < 60) { r = c; g = x; b = 0; }
    else if(hue < 120) { r = x; g = c; b = 0; }
    else if(hue < 180) { r = 0; g = c; b = x; }
    else if(hue < 240) { r = 0; g = x; b = c; }
    else if(hue < 300) { r = x; g = 0; b = c; }
    else { r = c; g = 0; b = x; }
    return ((uint32_t)channel((r + m) * 255.0) << 16) | ((uint32_t)channel((g + m) * 255.0) << 8) |
           (uint32_t)channel((b + m) * 255.0);
}

grad_pair_t todo_row_colors(int order, int pending_rows)
{
    double step_h = TODO_STEP_H;
    double step_l = TODO_STEP_L;
    if(pending_rows > TODO_SPAN) {
        step_h = (TODO_STEP_H * TODO_SPAN) / pending_rows;
        step_l = (TODO_STEP_L * TODO_SPAN) / pending_rows;
    }
    double h = TODO_H + order * step_h;
    double s = order ? TODO_S - 10 : TODO_S;
    double l = TODO_L + order * step_l;
    grad_pair_t p = {hsl(h, s, l + GRAD_L), hsl(h, s, l - GRAD_L)};
    return p;
}

grad_pair_t list_row_colors(int order, int rows)
{
    double step_h = LIST_STEP_H;
    double step_s = rows > LIST_SPAN ? (LIST_STEP_S * LIST_SPAN) / rows : LIST_STEP_S;
    double step_l = LIST_STEP_L;
    if(rows > LIST_SPAN) {
        step_h = (LIST_STEP_H * LIST_SPAN) / rows;
        step_l = (LIST_STEP_L * LIST_SPAN) / rows;
    }
    double h = LIST_H + order * step_h;
    double s = fmin(100.0, LIST_S + order * step_s);
    double l = fmin(100.0, LIST_L + order * step_l);
    grad_pair_t p = {hsl(h, s, l + GRAD_L), hsl(h, s, l - GRAD_L)};
    return p;
}
`;

export const METRICS_H = `/* Shared geometry & gesture thresholds for Pocket Clear (320x480 logical px). */
#ifndef CLEAR_METRICS_H
#define CLEAR_METRICS_H

#define SCREEN_W 320
#define SCREEN_H 480

/** Height of every list row and todo row. */
#define ROW_H 62

/** Displayed overscroll thresholds (px). */
#define PULL_CREATE ROW_H
#define PULL_BACK (ROW_H * 2)
#define PULL_CLEAR (ROW_H * 2)
#define OVERSCROLL 160

/** Horizontal swipe threshold to commit complete (right) or delete (left). */
#define SWIPE_COMMIT ROW_H

/** Two-finger vertical pinch spread threshold to insert a row. */
#define PINCH_COMMIT 30

/** Long-press hold duration (virtual seconds) to pick up a row. */
#define LONG_PRESS_SEC 0.45f

/** Screen transition duration (ms). */
#define SWITCH_MS 260

/** Height of the docked touch keypad while editing. */
#define KB_H 160

typedef struct {
    int x;
    int y;
    int w;
    int h;
} rect_t;

/** Phase 2 & Phase 3 UI control rects (screen coordinates). */
static const rect_t FILTER_BTN_RECT = {172, 8, 76, 32};
static const rect_t PRIORITY_FILTER_RECT = {8, 376, 96, 32};
static const rect_t UNDO_BANNER_RECT = {16, 424, 288, 44};
static const rect_t SELECT_BTN_RECT = {8, 8, 76, 32};
static const rect_t BULK_MOVE_RECT = {16, 376, 288, 40};
static const rect_t BULK_DONE_RECT = {16, 424, 136, 44};
static const rect_t BULK_DELETE_RECT = {168, 424, 136, 44};
#define SUBTASK_ROW_H 44
#define SUBTASK_BADGE_X 256

#endif /* CLEAR_METRICS_H */
`;

export const KEYPAD_H = `/* Deterministic touch keypad geometry docked at y = SCREEN_H - KB_H (320..480).
 * Every framework renders these keys with its own UI primitives and routes
 * touches inside { x: 0, y: SCREEN_H - KB_H, w: SCREEN_W, h: KB_H } via hit_key(). */
#ifndef CLEAR_KEYPAD_H
#define CLEAR_KEYPAD_H

#include "metrics.h"

typedef enum { KEY_ACTION_NONE = 0, KEY_ACTION_BACKSPACE, KEY_ACTION_RETURN } key_action_t;

typedef struct {
    const char * label;
    char ch;             /* character to append, or 0 when the key is an action */
    key_action_t action;
    /** Coordinates relative to the keypad top-left (0, SCREEN_H - KB_H). */
    int x;
    int y;
    int w;
    int h;
} key_spec_t;

extern const key_spec_t KEYPAD_KEYS[];
extern const int KEYPAD_KEY_COUNT;

#define KEYPAD_TOP (SCREEN_H - KB_H)

/** Hit-test a screen-space touch coordinate against the keypad; NULL if none. */
const key_spec_t * hit_key(int screen_x, int screen_y);

#endif /* CLEAR_KEYPAD_H */
`;

function cChar(ch: string | undefined): string {
  if (ch === undefined) return "0";
  if (ch === "'" || ch === "\\") return `'\\${ch}'`;
  return `'${ch}'`;
}

const keyRows = KEYPAD_KEYS.map((k) => {
  const action =
    k.action === "backspace" ? "KEY_ACTION_BACKSPACE" : k.action === "return" ? "KEY_ACTION_RETURN" : "KEY_ACTION_NONE";
  return `    {"${k.label}", ${cChar(k.ch)}, ${action}, ${k.x}, ${k.y}, ${k.w}, ${k.h}},`;
}).join("\n");

export const KEYPAD_C = `#include "keypad.h"
#include <stddef.h>

const key_spec_t KEYPAD_KEYS[] = {
${keyRows}
};

const int KEYPAD_KEY_COUNT = (int)(sizeof(KEYPAD_KEYS) / sizeof(KEYPAD_KEYS[0]));

const key_spec_t * hit_key(int screen_x, int screen_y)
{
    int local_y = screen_y - KEYPAD_TOP;
    if(local_y < 0 || local_y > KB_H) return NULL;
    for(int i = 0; i < KEYPAD_KEY_COUNT; i++) {
        const key_spec_t * k = &KEYPAD_KEYS[i];
        if(screen_x >= k->x && screen_x <= k->x + k->w && local_y >= k->y && local_y <= k->y + k->h) {
            return k;
        }
    }
    return NULL;
}
`;
