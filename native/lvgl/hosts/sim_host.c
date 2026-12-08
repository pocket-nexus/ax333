/* Deterministic simulator host for the AX333 C + LVGL track.
 *
 * Compiled together with LVGL and the app into one shared library that the
 * grader loads through bun:ffi. Exposes the same capabilities the PocketJS
 * WASM sim gives the grader: frame stepping with buttons + multi-touch, an
 * RGBA framebuffer, a UI tree (labels = text nodes) with layout boxes, and
 * per-frame UI-op counters. */

#include "pk_internal.h"
#include "lvgl_private.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define EXPORT __attribute__((visibility("default")))

static lv_display_t * disp;
static uint16_t * fb;
static int32_t fb_w;
static int32_t fb_h;

static void flush_cb(lv_display_t * d, const lv_area_t * area, uint8_t * px_map)
{
    LV_UNUSED(area);
    LV_UNUSED(px_map);
    lv_display_flush_ready(d);
}

static uint32_t tick_cb(void)
{
    return pk__tick_ms();
}

EXPORT int sim_boot(int32_t w, int32_t h)
{
    fb_w = w;
    fb_h = h;
    pk__set_viewport(w, h);
    lv_init();
    lv_tick_set_cb(tick_cb);
    disp = lv_display_create(w, h);
    lv_display_set_color_format(disp, LV_COLOR_FORMAT_RGB565);
    size_t bytes = (size_t)w * (size_t)h * 2u;
    fb = (uint16_t *)calloc(1, bytes);
    if(!fb) return -1;
    lv_display_set_buffers(disp, fb, NULL, (uint32_t)bytes, LV_DISPLAY_RENDER_MODE_DIRECT);
    lv_display_set_flush_cb(disp, flush_cb);
    pk__create_pointer();
    app_main();
    return 0;
}

EXPORT void sim_dispose(void)
{
    lv_deinit();
    free(fb);
    fb = NULL;
}

/** packed[i] = (id << 18) | (y << 9) | x  (the PocketJS __packTouch layout). */
EXPORT void sim_frame(uint32_t buttons, int32_t n, const uint32_t * packed)
{
    pk_touch_t t[PK_MAX_TOUCHES];
    if(n > PK_MAX_TOUCHES) n = PK_MAX_TOUCHES;
    for(int i = 0; i < n; i++) {
        uint32_t p = packed[i];
        t[i].x = (int32_t)(p & 511u);
        t[i].y = (int32_t)((p >> 9) & 511u);
        t[i].id = (int32_t)((p >> 18) & 255u);
    }
    pk__set_input(buttons, n < 0 ? 0 : n, t);
    pk__run_frame();
}

/** Writes w*h RGBA8888 pixels. */
EXPORT void sim_render_rgba(uint8_t * out)
{
    size_t n = (size_t)fb_w * (size_t)fb_h;
    for(size_t i = 0; i < n; i++) {
        uint16_t c = fb[i];
        uint8_t r = (uint8_t)((c >> 11) & 0x1f);
        uint8_t g = (uint8_t)((c >> 5) & 0x3f);
        uint8_t b = (uint8_t)(c & 0x1f);
        out[i * 4 + 0] = (uint8_t)((r << 3) | (r >> 2));
        out[i * 4 + 1] = (uint8_t)((g << 2) | (g >> 4));
        out[i * 4 + 2] = (uint8_t)((b << 3) | (b >> 2));
        out[i * 4 + 3] = 255;
    }
}

EXPORT void sim_ops(uint32_t * out)
{
    out[0] = pk__ops_total;
    out[1] = pk__ops_animate;
    out[2] = pk__ops_create;
    out[3] = pk__ops_delete;
}

EXPORT void sim_reset_ops(void)
{
    pk__ops_total = 0;
    pk__ops_animate = 0;
    pk__ops_create = 0;
    pk__ops_delete = 0;
}

/* ---- UI tree dump --------------------------------------------------------
 * JSON shape matches the PocketJS DevTools tree: {"i":id,"t":"view"|"text",
 * "x":"text","k":[children]}. Hidden objects (LV_OBJ_FLAG_HIDDEN) and their
 * subtrees are not rendered and are omitted. Layout boxes are recorded per id
 * as [x, y, w, h] relative to the parent node in this tree. */

typedef struct {
    int32_t x;
    int32_t y;
    int32_t w;
    int32_t h;
} box_t;

static box_t * boxes;
static int box_n;
static int box_cap;

static char * jbuf;
static size_t jlen;
static size_t jcap;

static void jput(const char * s, size_t n)
{
    if(jlen + n + 1 > jcap) {
        size_t nc = jcap ? jcap * 2 : 65536;
        while(nc < jlen + n + 1) nc *= 2;
        char * nb = (char *)realloc(jbuf, nc);
        if(!nb) return;
        jbuf = nb;
        jcap = nc;
    }
    memcpy(jbuf + jlen, s, n);
    jlen += n;
    jbuf[jlen] = 0;
}

static void jstr(const char * s)
{
    jput(s, strlen(s));
}

static void jtext(const char * s)
{
    jput("\"", 1);
    for(const unsigned char * p = (const unsigned char *)s; p && *p; p++) {
        char esc[8];
        if(*p == '"' || *p == '\\') {
            esc[0] = '\\';
            esc[1] = (char)*p;
            jput(esc, 2);
        }
        else if(*p < 0x20) {
            snprintf(esc, sizeof esc, "\\u%04x", *p);
            jput(esc, 6);
        }
        else {
            jput((const char *)p, 1);
        }
    }
    jput("\"", 1);
}

static int add_box(int32_t x, int32_t y, int32_t w, int32_t h)
{
    if(box_n >= box_cap) {
        int nc = box_cap ? box_cap * 2 : 1024;
        box_t * nb = (box_t *)realloc(boxes, (size_t)nc * sizeof(box_t));
        if(!nb) return -1;
        boxes = nb;
        box_cap = nc;
    }
    boxes[box_n].x = x;
    boxes[box_n].y = y;
    boxes[box_n].w = w;
    boxes[box_n].h = h;
    return box_n++;
}

static void emit_text_node(const char * text, const lv_area_t * a, const lv_area_t * parent)
{
    int id = add_box(a->x1 - parent->x1, a->y1 - parent->y1, lv_area_get_width(a), lv_area_get_height(a));
    char head[48];
    snprintf(head, sizeof head, "{\"i\":%d,\"t\":\"text\",\"x\":", id);
    jstr(head);
    jtext(text);
    jstr("}");
}

static void dump_obj(lv_obj_t * obj, const lv_area_t * parent_area, bool first);

/* A label in LV_LABEL_LONG_MODE_DOTS rewrites its own text buffer in place
 * ("abc..."), keeping the overwritten bytes in label->dot. The tree reports
 * the label's real text, so put those bytes back in a copy. */
/* Mirrors the private sentinel in LVGL's lv_label.c. */
#ifndef LV_LABEL_DOT_BEGIN_INV
#define LV_LABEL_DOT_BEGIN_INV 0xFFFFFFFF
#endif

static char * label_full_text(lv_obj_t * obj, char * scratch, size_t cap)
{
    lv_label_t * label = (lv_label_t *)obj;
    char * t = label->text;
    if(!t || label->static_txt || label->dot_begin == LV_LABEL_DOT_BEGIN_INV) return t;
    /* lv_label set_dots saved the LV_LABEL_DOT_NUM + 1 bytes it overwrote at
     * dot_begin ("..." + NUL). Fewer saved bytes mean the text ended there;
     * otherwise the original bytes after them are untouched. */
    size_t begin = label->dot_begin;
    size_t saved = strnlen(label->dot, LV_LABEL_DOT_NUM + 1);
    const char * tail = saved == LV_LABEL_DOT_NUM + 1 ? t + begin + saved : "";
    size_t need = begin + saved + strlen(tail) + 1;
    if(need > cap) return t;
    memcpy(scratch, t, begin);
    memcpy(scratch + begin, label->dot, saved);
    strcpy(scratch + begin + saved, tail);
    return scratch;
}

/* Style summary in the PocketJS class vocabulary, so class-token checks (e.g.
 * the lody/affine Aqua theme check and linear Win98 theme check) read the
 * object's real resolved style:
 *   - "bg-[#rrggbb]" for a visible background
 *   - "bg-gradient-to-b" / "bg-gradient-to-r" for vertical / horizontal gradients
 *   - "bevel-[#out,#in]" for square (radius==0) 2-layer bevel borders
 * Empty when the object paints no background. */
static void style_classes(lv_obj_t * obj, char * out, size_t cap)
{
    out[0] = 0;
    if(lv_obj_get_style_bg_opa(obj, LV_PART_MAIN) == LV_OPA_TRANSP) return;
    lv_color_t c = lv_obj_get_style_bg_color(obj, LV_PART_MAIN);
    const lv_grad_dsc_t * g = lv_obj_get_style_bg_grad(obj, LV_PART_MAIN);
    lv_grad_dir_t dir = lv_obj_get_style_bg_grad_dir(obj, LV_PART_MAIN);
    if(dir == LV_GRAD_DIR_NONE && g) dir = g->dir;
    bool vertical = dir == LV_GRAD_DIR_VER;
    bool horizontal = dir == LV_GRAD_DIR_HOR;
    if(g && g->stops_count > 0) c = g->stops[0].color;
    const char * grad = vertical ? " bg-gradient-to-b" : horizontal ? " bg-gradient-to-r" : "";
    bool has_bevel = lv_obj_get_style_radius(obj, LV_PART_MAIN) == 0 &&
                     lv_obj_get_style_border_width(obj, LV_PART_MAIN) > 0 &&
                     lv_obj_get_style_outline_width(obj, LV_PART_MAIN) > 0;
    if(has_bevel) {
        lv_color_t oc = lv_obj_get_style_outline_color(obj, LV_PART_MAIN);
        lv_color_t bc = lv_obj_get_style_border_color(obj, LV_PART_MAIN);
        snprintf(out, cap, "bg-[#%02x%02x%02x]%s bevel-[#%02x%02x%02x,#%02x%02x%02x]", c.red, c.green, c.blue, grad,
                 oc.red, oc.green, oc.blue, bc.red, bc.green, bc.blue);
    }
    else {
        snprintf(out, cap, "bg-[#%02x%02x%02x]%s", c.red, c.green, c.blue, grad);
    }
}

static void dump_children(lv_obj_t * obj, const lv_area_t * area, bool * any)
{
    uint32_t cnt = lv_obj_get_child_count(obj);
    for(uint32_t i = 0; i < cnt; i++) {
        lv_obj_t * ch = lv_obj_get_child(obj, (int32_t)i);
        if(lv_obj_has_flag(ch, LV_OBJ_FLAG_HIDDEN)) continue;
        if(*any) jstr(",");
        dump_obj(ch, area, true);
        *any = true;
    }
}

static void dump_obj(lv_obj_t * obj, const lv_area_t * parent_area, bool first)
{
    LV_UNUSED(first);
    lv_area_t a;
    lv_obj_get_coords(obj, &a);
    int id = add_box(a.x1 - parent_area->x1, a.y1 - parent_area->y1, lv_area_get_width(&a), lv_area_get_height(&a));
    char head[48];
    const char * text = NULL;
    static char full[4096];
    if(lv_obj_check_type(obj, &lv_label_class)) text = label_full_text(obj, full, sizeof full);
    else if(lv_obj_check_type(obj, &lv_checkbox_class)) text = lv_checkbox_get_text(obj);

    if(text) {
        snprintf(head, sizeof head, "{\"i\":%d,\"t\":\"text\",\"x\":", id);
        jstr(head);
        jtext(text);
    }
    else {
        snprintf(head, sizeof head, "{\"i\":%d,\"t\":\"view\"", id);
        jstr(head);
    }
    char cls[96];
    style_classes(obj, cls, sizeof cls);
    if(cls[0]) {
        jstr(",\"c\":");
        jtext(cls);
    }

    bool any = false;
    jstr(",\"k\":[");
    dump_children(obj, &a, &any);

    /* Widgets that draw text without child objects: expose it as text nodes. */
    if(lv_obj_check_type(obj, &lv_spangroup_class)) {
        uint32_t n = lv_spangroup_get_span_count(obj);
        for(uint32_t i = 0; i < n; i++) {
            lv_span_t * sp = lv_spangroup_get_child(obj, (int32_t)i);
            const char * st = sp ? lv_span_get_text(sp) : NULL;
            if(!st) continue;
            if(any) jstr(",");
            emit_text_node(st, &a, &a);
            any = true;
        }
    }
    else if(lv_obj_check_type(obj, &lv_buttonmatrix_class)) {
        lv_buttonmatrix_t * bm = (lv_buttonmatrix_t *)obj;
        for(uint32_t i = 0; i < bm->btn_cnt; i++) {
            const char * bt = lv_buttonmatrix_get_button_text(obj, i);
            if(!bt || !bt[0]) continue;
            lv_area_t ba = bm->button_areas[i];
            lv_area_t abs = {a.x1 + ba.x1, a.y1 + ba.y1, a.x1 + ba.x2, a.y1 + ba.y2};
            if(any) jstr(",");
            emit_text_node(bt, &abs, &a);
            any = true;
        }
    }
    jstr("]}");
}

/** Dumps the rendered UI tree. Returns a pointer to NUL-terminated JSON that
 *  stays valid until the next sim_tree_json() call. */
EXPORT const char * sim_tree_json(void)
{
    jlen = 0;
    box_n = 0;
    lv_area_t scr = {0, 0, fb_w - 1, fb_h - 1};
    int root = add_box(0, 0, fb_w, fb_h);
    char head[48];
    snprintf(head, sizeof head, "{\"i\":%d,\"t\":\"view\",\"k\":[", root);
    jstr(head);
    /* The active screen is the app root node; the system bottom/top layers are
     * transparent containers, so their children are flattened into the root. */
    bool any = false;
    lv_obj_t * bottom = lv_layer_bottom();
    lv_obj_t * screen = lv_screen_active();
    lv_obj_t * top = lv_layer_top();
    if(bottom) {
        lv_obj_update_layout(bottom);
        dump_children(bottom, &scr, &any);
    }
    if(screen && !lv_obj_has_flag(screen, LV_OBJ_FLAG_HIDDEN)) {
        lv_obj_update_layout(screen);
        if(any) jstr(",");
        dump_obj(screen, &scr, true);
        any = true;
    }
    if(top) {
        lv_obj_update_layout(top);
        dump_children(top, &scr, &any);
    }
    jstr("]}");
    return jbuf;
}

/** Writes [x, y, w, h] of node `id` relative to its tree parent. */
EXPORT int sim_layout_of(int32_t id, float * out)
{
    if(id < 0 || id >= box_n) return 0;
    out[0] = (float)boxes[id].x;
    out[1] = (float)boxes[id].y;
    out[2] = (float)boxes[id].w;
    out[3] = (float)boxes[id].h;
    return 1;
}
