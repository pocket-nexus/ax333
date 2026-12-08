// C ports of the AFFiNE Edgeless shared domain modules for the C + LVGL track:
// exact 480x272 geometry, pure seed scene data types (3 frames, 16 sticky
// cards, 4 connectors, 5 light Aqua node color presets), and Mac OS X Aqua
// studio shared lv_style_t tokens (AQUA_CANVAS).

export const AFFINE_METRICS_H = `/* Shared geometry constants for AFFiNE Edgeless Infinite Canvas (480x272). */
#ifndef EDGELESS_METRICS_H
#define EDGELESS_METRICS_H

#include <stdbool.h>

#define SCREEN_W 480
#define SCREEN_H 272

typedef struct {
    int x;
    int y;
    int w;
    int h;
} rect_t;

/* Top-left compact HUD (y: 6..26) */
static const rect_t TITLE_PILL_RECT = {8, 6, 152, 20};
static const rect_t UNDO_BTN_RECT = {164, 6, 44, 20};
static const rect_t REDO_BTN_RECT = {212, 6, 44, 20};

/* Top-right Minimap HUD (non-overlapping with initial cards) */
static const rect_t MINIMAP_RECT = {396, 6, 76, 44};

/* Floating Selection Inspector Bar (visible ONLY when selected_count > 0) */
static const rect_t INSP_BAR_RECT = {84, 210, 344, 26};
static const rect_t INSP_COLOR_RECT = {88, 212, 56, 22};
static const rect_t INSP_DUP_RECT = {148, 212, 48, 22};
static const rect_t INSP_ALIGN_RECT = {200, 212, 54, 22};
static const rect_t INSP_LOCK_RECT = {258, 212, 54, 22};
static const rect_t INSP_DEL_RECT = {316, 212, 52, 22};
static const rect_t INSP_FRONT_RECT = {372, 212, 52, 22};

/* Bottom Floating AFFiNE Edgeless Tool Dock (always visible, topmost) */
static const rect_t DOCK_RECT = {10, 240, 460, 28};
static const rect_t TOOL_SELECT_RECT = {14, 242, 56, 24};
static const rect_t TOOL_HAND_RECT = {74, 242, 50, 24};
static const rect_t TOOL_NOTE_RECT = {128, 242, 56, 24};
static const rect_t TOOL_LINK_RECT = {188, 242, 50, 24};
static const rect_t TOOL_FRAME_RECT = {242, 242, 58, 24};
static const rect_t ZOOM_OUT_RECT = {306, 242, 26, 24};
static const rect_t ZOOM_LABEL_RECT = {334, 242, 48, 24};
static const rect_t ZOOM_IN_RECT = {384, 242, 26, 24};
static const rect_t FIT_BTN_RECT = {416, 242, 50, 24};

#define FRAME_HEADER_H 22
#define CAMERA_STEP_PX 40.0f
#define ZOOM_STEP 0.25f
#define MIN_ZOOM 0.25f
#define MAX_ZOOM 2.0f
#define MIN_NODE_W 60.0f
#define MIN_NODE_H 36.0f
#define SNAP_THRESHOLD_PX 6.0f
#define RESIZE_HANDLE_SIZE 10

static inline bool hit_rect(int x, int y, rect_t r)
{
    return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

#endif /* EDGELESS_METRICS_H */
`;

export const AFFINE_MODEL_H = `/* Pure seed scene data types for toeverything/AFFiNE Edgeless.
 * Your LVGL app owns ALL spatial math & interactive state (world/screen
 * projection, viewport culling, hit-testing, orthogonal connector routing,
 * frame containment, resize handles, snap guides, fit-camera, minimap
 * navigation, undo/redo)! */
#ifndef EDGELESS_MODEL_H
#define EDGELESS_MODEL_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#define EDGELESS_ID_MAX 24
#define EDGELESS_TITLE_MAX 48
#define EDGELESS_TAG_MAX 12
#define EDGELESS_MAX_FRAMES 16
#define EDGELESS_MAX_NODES 64
#define EDGELESS_MAX_EDGES 64
#define NODE_COLOR_COUNT 5

typedef enum { TOOL_SELECT = 0, TOOL_HAND, TOOL_LINK } edgeless_tool_t;

typedef struct {
    float cx;
    float cy;
    float zoom;
} edgeless_camera_t;

typedef struct {
    const char * id;
    uint32_t bg;
    uint32_t border;
    uint32_t accent;
    uint32_t tag_bg;
    uint32_t title_color;
    uint32_t tag_text_color;
} node_color_preset_t;

extern const node_color_preset_t NODE_COLORS[NODE_COLOR_COUNT];

typedef struct {
    char id[EDGELESS_ID_MAX];
    char title[EDGELESS_TITLE_MAX];
    float x;
    float y;
    float w;
    float h;
    uint32_t tint;
    uint32_t border;
} edgeless_frame_t;

typedef struct {
    char id[EDGELESS_ID_MAX];
    char title[EDGELESS_TITLE_MAX];
    char tag[EDGELESS_TAG_MAX];
    float x;
    float y;
    float w;
    float h;
    int color_index;
    char frame_id[EDGELESS_ID_MAX]; /* "" when standalone */
    bool locked;
    int z_order;
} edgeless_node_t;

typedef struct {
    char id[EDGELESS_ID_MAX];
    char from_id[EDGELESS_ID_MAX];
    char to_id[EDGELESS_ID_MAX];
} edgeless_edge_t;

typedef struct {
    edgeless_frame_t frames[EDGELESS_MAX_FRAMES];
    int frame_count;
    edgeless_node_t nodes[EDGELESS_MAX_NODES];
    int node_count;
    edgeless_edge_t edges[EDGELESS_MAX_EDGES];
    int edge_count;
} edgeless_scene_t;

void seed_edgeless_scene(edgeless_scene_t * out);
void clone_scene(edgeless_scene_t * dst, const edgeless_scene_t * src);
void format_zoom_percent(float zoom, char * out, size_t cap);

#endif /* EDGELESS_MODEL_H */
`;

export const AFFINE_MODEL_C = `#include "edgeless_model.h"
#include <stdio.h>
#include <string.h>

const node_color_preset_t NODE_COLORS[NODE_COLOR_COUNT] = {
    {"amber", 0xfffbebu, 0xd97706u, 0xf59e0bu, 0xfef3c7u, 0x451a03u, 0x451a03u},
    {"indigo", 0xeef4ffu, 0x3b82f6u, 0x2563ebu, 0xdbeafeu, 0x172554u, 0x172554u},
    {"emerald", 0xecfdf5u, 0x059669u, 0x10b981u, 0xd1fae5u, 0x064e3bu, 0x064e3bu},
    {"rose", 0xfff1f2u, 0xe11d48u, 0xf43f5eu, 0xffe4e6u, 0x4c0519u, 0x4c0519u},
    {"cyan", 0xecfeffu, 0x0891b2u, 0x06b6d4u, 0xcffafeu, 0x164e63u, 0x164e63u},
};

static void copy_str(char * dst, size_t cap, const char * src)
{
    size_t n = strlen(src);
    if(n >= cap) n = cap - 1;
    memcpy(dst, src, n);
    dst[n] = 0;
}

static void add_frame(edgeless_scene_t * s, const char * id, const char * title, float x, float y, float w, float h,
                      uint32_t tint, uint32_t border)
{
    edgeless_frame_t * f = &s->frames[s->frame_count++];
    memset(f, 0, sizeof *f);
    copy_str(f->id, sizeof f->id, id);
    copy_str(f->title, sizeof f->title, title);
    f->x = x;
    f->y = y;
    f->w = w;
    f->h = h;
    f->tint = tint;
    f->border = border;
}

static void add_node(edgeless_scene_t * s, const char * id, const char * title, const char * tag, float x, float y,
                     float w, float h, int color_index, const char * frame_id, int z_order)
{
    edgeless_node_t * n = &s->nodes[s->node_count++];
    memset(n, 0, sizeof *n);
    copy_str(n->id, sizeof n->id, id);
    copy_str(n->title, sizeof n->title, title);
    copy_str(n->tag, sizeof n->tag, tag);
    n->x = x;
    n->y = y;
    n->w = w;
    n->h = h;
    n->color_index = color_index;
    copy_str(n->frame_id, sizeof n->frame_id, frame_id ? frame_id : "");
    n->locked = false;
    n->z_order = z_order;
}

static void add_edge(edgeless_scene_t * s, const char * id, const char * from_id, const char * to_id)
{
    edgeless_edge_t * e = &s->edges[s->edge_count++];
    memset(e, 0, sizeof *e);
    copy_str(e->id, sizeof e->id, id);
    copy_str(e->from_id, sizeof e->from_id, from_id);
    copy_str(e->to_id, sizeof e->to_id, to_id);
}

void seed_edgeless_scene(edgeless_scene_t * out)
{
    memset(out, 0, sizeof *out);

    add_frame(out, "f-1", "Core Pipeline", 18, 38, 214, 94, 0xffffffu, 0x3b82f6u);
    add_frame(out, "f-2", "PSP 333MHz", 252, 56, 204, 140, 0xffffffu, 0x10b981u);
    add_frame(out, "f-3", "Archive Cluster", 520, 40, 250, 180, 0xffffffu, 0xa855f7u);

    /* Inside Frame 1 ("Core Pipeline") */
    add_node(out, "n-1", "LiveData", "RX", 28, 66, 90, 46, 0, "f-1", 1);
    add_node(out, "n-2", "BlockSuite", "DOC", 132, 66, 90, 46, 1, "f-1", 2);
    /* Inside Frame 2 ("PSP 333MHz") */
    add_node(out, "n-3", "QuickJS 8MB", "VM", 264, 84, 96, 44, 2, "f-2", 3);
    add_node(out, "n-4", "60fps Gate", "GPU", 348, 140, 96, 44, 3, "f-2", 4);
    /* Standalone in-viewport cards */
    add_node(out, "n-5", "Sync Engine", "CRDT", 28, 150, 94, 44, 4, NULL, 5);
    add_node(out, "n-6", "Delta Merge", "OPS", 136, 150, 94, 44, 1, NULL, 6);
    /* Off-screen world cards (culled at initial camera cx=0, cy=0, zoom=1.0) */
    add_node(out, "n-7", "Offscreen Telemetry", "LOG", 540, 74, 110, 44, 0, "f-3", 7);
    add_node(out, "n-8", "Font Atlas", "PAK", 662, 74, 94, 44, 2, "f-3", 8);
    add_node(out, "n-9", "Style Table", "CSS", 540, 136, 94, 44, 3, "f-3", 9);
    add_node(out, "n-10", "Arena Heap", "MEM", 662, 136, 94, 44, 4, "f-3", 10);
    add_node(out, "n-11", "Touch HitTest", "INP", 540, 244, 98, 44, 1, NULL, 11);
    add_node(out, "n-12", "Spring Kinetic", "PHY", 662, 244, 98, 44, 0, NULL, 12);
    add_node(out, "n-13", "Snapshot Diff", "GIT", 800, 74, 98, 44, 2, NULL, 13);
    add_node(out, "n-14", "HostOps Meter", "PRF", 800, 136, 98, 44, 3, NULL, 14);
    add_node(out, "n-15", "WASM Core", "SIM", 800, 244, 98, 44, 4, NULL, 15);
    add_node(out, "n-16", "EBOOT Runner", "PSP", 540, 310, 98, 44, 1, NULL, 16);

    add_edge(out, "e-1", "n-1", "n-2");
    add_edge(out, "e-2", "n-2", "n-3");
    add_edge(out, "e-3", "n-3", "n-4");
    add_edge(out, "e-4", "n-5", "n-6");
}

void clone_scene(edgeless_scene_t * dst, const edgeless_scene_t * src)
{
    memcpy(dst, src, sizeof(edgeless_scene_t));
}

void format_zoom_percent(float zoom, char * out, size_t cap)
{
    int pct = (int)(zoom * 100.0f + 0.5f);
    snprintf(out, cap, "%d%%", pct);
}
`;

type Grad = [string, string] | [string, string, string];
interface AquaTok {
  key: string;
  bg?: string;
  grad?: Grad;
  border?: string;
  borderW?: number;
  radius?: number;
  shadow?: boolean;
  padHor?: number;
  row?: boolean;
  col?: boolean;
  center?: boolean;
  clip?: boolean;
  text?: { color: string; size: 10 | 12 };
}

const TOKENS: AquaTok[] = [
  { key: "root", bg: "#eef2f7" },
  { key: "frame", bg: "#ffffff", border: "#b4bfd0", radius: 7, shadow: true },
  { key: "frame_header", grad: ["#f2f2f2", "#dfdfdf", "#cacaca"], row: true, padHor: 8 },
  { key: "frame_title", text: { color: "#141414", size: 10 } },
  { key: "card", bg: "#ffffff", border: "#b4bfd0", radius: 6, shadow: true },
  { key: "card_selected", bg: "#ffffff", border: "#2a5fb8", borderW: 2, radius: 6, shadow: true },
  { key: "card_link_source", bg: "#ffffff", border: "#3b8ce6", borderW: 2, radius: 6, shadow: true },
  { key: "card_locked", bg: "#ffffff", border: "#d97706", radius: 6, shadow: true },
  { key: "card_tag_box", radius: 3, padHor: 4 },
  { key: "marquee", bg: "#3b8ce6", border: "#2a5fb8", radius: 2 },
  { key: "title_pill", grad: ["#f4f4f4", "#dcdcdc", "#c4c4c4"], border: "#9a9a9a", radius: 10, shadow: true, row: true, padHor: 8 },
  { key: "hud_bar", grad: ["#f4f4f4", "#dcdcdc", "#c4c4c4"], border: "#9a9a9a", radius: 10, shadow: true },
  { key: "dock_bar", grad: ["#f4f4f4", "#dcdcdc", "#c4c4c4"], border: "#9a9a9a", radius: 11, shadow: true },
  { key: "minimap", bg: "#e6edf5", border: "#9aa8ba", radius: 6, shadow: true },
  { key: "minimap_viewport", grad: ["#9ccdf8", "#3b8ce6"], border: "#2b58a4", radius: 3 },
  { key: "pill_glass", grad: ["#fbfbfb", "#dcdcdc", "#ececec"], border: "#8c8c8c", radius: 10, center: true },
  { key: "pill_glass_shadow", grad: ["#fbfbfb", "#dcdcdc", "#ececec"], border: "#8c8c8c", radius: 10, shadow: true, center: true },
  { key: "pill_blue", grad: ["#9ccdf8", "#3b8ce6", "#58a8f0"], border: "#2b58a4", radius: 10, shadow: true, center: true },
  { key: "pill_note", grad: ["#e4f2ff", "#c7e1ff", "#d8ebff"], border: "#5d9ae6", radius: 10, center: true },
  { key: "pill_frame", grad: ["#f3efff", "#dfd6ff", "#eae4ff"], border: "#9682e0", radius: 10, center: true },
  { key: "pill_warn", grad: ["#fde68a", "#f59e0b", "#d97706"], border: "#b4690e", radius: 10, center: true },
  { key: "zoom_well", bg: "#ffffff", border: "#a8a8a8", radius: 10, center: true },
  { key: "text_bold", text: { color: "#141414", size: 10 } },
  { key: "text_symbol", text: { color: "#141414", size: 12 } },
  { key: "text_on_blue", text: { color: "#ffffff", size: 10 } },
  { key: "text_accent", text: { color: "#1e5cb3", size: 10 } },
  { key: "text_frame_accent", text: { color: "#4c1d95", size: 10 } },
  { key: "text_danger", text: { color: "#c8281c", size: 10 } },
];

const hex = (c: string) => `0x${c.slice(1)}`;

export const AFFINE_THEME_H = `/* Mac OS X Aqua studio visual tokens for AFFiNE Edgeless as shared LVGL
 * styles: call aqua_canvas_theme_init() once in app_main, then
 * lv_obj_add_style(obj, &AQUA_CANVAS.pill_blue, 0). */
#ifndef AFFINE_THEME_H
#define AFFINE_THEME_H

#include "lvgl.h"

#define AQUA_CONNECTOR_COLOR 0x7a8da6u
#define AQUA_CONNECTOR_HIGHLIGHT 0x2a5fb8u
#define AQUA_CONNECTOR_DOT 0x5a718fu
#define AQUA_CONNECTOR_DOT_HIGHLIGHT 0x3b8ce6u

typedef struct {
${TOKENS.map((t) => `    lv_style_t ${t.key};`).join("\n")}
} aqua_canvas_tokens_t;

extern aqua_canvas_tokens_t AQUA_CANVAS;

void aqua_canvas_theme_init(void);

#endif /* AFFINE_THEME_H */
`;

function tokenInit(t: AquaTok, i: number): string {
  const s = `&AQUA_CANVAS.${t.key}`;
  const lines = [`    lv_style_init(${s});`];
  if (t.text) {
    lines.push(`    lv_style_set_text_color(${s}, lv_color_hex(${hex(t.text.color)}));`);
    lines.push(`    lv_style_set_text_font(${s}, &lv_font_montserrat_${t.text.size});`);
    return lines.join("\n");
  }
  if (t.grad) {
    lines.push(`    {`);
    lines.push(`        static const uint32_t c[] = {${t.grad.map(hex).join(", ")}};`);
    lines.push(`        lv_color_t colors[${t.grad.length}];`);
    lines.push(`        for(int k = 0; k < ${t.grad.length}; k++) colors[k] = lv_color_hex(c[k]);`);
    lines.push(`        lv_grad_init_stops(&grads[${i}], colors, NULL, NULL, ${t.grad.length});`);
    lines.push(`        lv_grad_vertical_init(&grads[${i}]);`);
    lines.push(`        lv_style_set_bg_opa(${s}, LV_OPA_COVER);`);
    lines.push(`        lv_style_set_bg_color(${s}, colors[0]);`);
    lines.push(`        lv_style_set_bg_grad(${s}, &grads[${i}]);`);
    lines.push(`    }`);
  } else if (t.bg) {
    lines.push(`    lv_style_set_bg_opa(${s}, LV_OPA_COVER);`);
    lines.push(`    lv_style_set_bg_color(${s}, lv_color_hex(${hex(t.bg)}));`);
  }
  if (t.border) {
    lines.push(`    lv_style_set_border_width(${s}, ${t.borderW ?? 1});`);
    lines.push(`    lv_style_set_border_color(${s}, lv_color_hex(${hex(t.border)}));`);
  }
  if (t.radius) lines.push(`    lv_style_set_radius(${s}, ${t.radius});`);
  if (t.shadow) {
    lines.push(`    lv_style_set_shadow_width(${s}, 4);`);
    lines.push(`    lv_style_set_shadow_offset_y(${s}, 1);`);
    lines.push(`    lv_style_set_shadow_color(${s}, lv_color_hex(0x000000));`);
    lines.push(`    lv_style_set_shadow_opa(${s}, LV_OPA_20);`);
  }
  if (t.padHor) {
    lines.push(`    lv_style_set_pad_left(${s}, ${t.padHor});`);
    lines.push(`    lv_style_set_pad_right(${s}, ${t.padHor});`);
  }
  if (t.row || t.center) {
    lines.push(`    lv_style_set_layout(${s}, LV_LAYOUT_FLEX);`);
    lines.push(`    lv_style_set_flex_flow(${s}, LV_FLEX_FLOW_ROW);`);
    lines.push(`    lv_style_set_flex_cross_place(${s}, LV_FLEX_ALIGN_CENTER);`);
    lines.push(`    lv_style_set_flex_track_place(${s}, LV_FLEX_ALIGN_CENTER);`);
    lines.push(`    lv_style_set_flex_main_place(${s}, ${t.center ? "LV_FLEX_ALIGN_CENTER" : "LV_FLEX_ALIGN_START"});`);
  }
  if (t.clip) lines.push(`    lv_style_set_clip_corner(${s}, true);`);
  return lines.join("\n");
}

export const AFFINE_THEME_C = `#include "theme.h"

aqua_canvas_tokens_t AQUA_CANVAS;
static lv_grad_dsc_t grads[${TOKENS.length}];

void aqua_canvas_theme_init(void)
{
${TOKENS.map((t, i) => tokenInit(t, i)).join("\n")}
}
`;
