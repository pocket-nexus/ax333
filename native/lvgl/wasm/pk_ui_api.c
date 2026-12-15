/* Implementation of the unified handle-based LVGL 9.6 UI API for WASM guests. */

#include "pk_ui_api.h"
#include "pk_internal.h"
#include "pocket_lvgl.h"
#include <string.h>

#define MAX_OBJS 2048
#define MAX_SCROLLERS 32
#define STR_BUF_CAP 4096

static lv_obj_t * objs[MAX_OBJS];
static lv_grad_dsc_t obj_grads[MAX_OBJS];
static uint8_t obj_has_grad[MAX_OBJS];
static int32_t next_obj_hint = 3;

typedef struct {
    pk_scroller_t * sc;
    float max_val;
} sc_slot_t;

static sc_slot_t scrollers[MAX_SCROLLERS];
static int32_t scroller_count = 0;

static char str_buf[STR_BUF_CAP];
static size_t str_len = 0;

void pk_ui_init(void)
{
    memset(objs, 0, sizeof objs);
    memset(obj_grads, 0, sizeof obj_grads);
    memset(obj_has_grad, 0, sizeof obj_has_grad);
    objs[1] = lv_screen_active();
    objs[2] = lv_layer_top();
    next_obj_hint = 3;
    memset(scrollers, 0, sizeof scrollers);
    scroller_count = 0;
    str_len = 0;
}

static lv_obj_t * get_obj(int32_t h)
{
    if(h == 1) return lv_screen_active();
    if(h == 2) return lv_layer_top();
    if(h < 3 || h >= MAX_OBJS) return NULL;
    return objs[h];
}

static int32_t alloc_handle(lv_obj_t * o)
{
    if(!o) return 0;
    for(int32_t k = 0; k < MAX_OBJS - 3; k++) {
        int32_t idx = 3 + ((next_obj_hint - 3 + k) % (MAX_OBJS - 3));
        if(!objs[idx]) {
            objs[idx] = o;
            next_obj_hint = idx + 1;
            if(next_obj_hint >= MAX_OBJS) next_obj_hint = 3;
            return idx;
        }
    }
    return 0;
}

int32_t pk_ui_screen(void) { return 1; }
int32_t pk_ui_layer_top(void) { return 2; }

int32_t pk_ui_create_box(int32_t parent)
{
    lv_obj_t * p = get_obj(parent);
    if(!p) p = lv_screen_active();
    lv_obj_t * o = lv_obj_create(p);
    lv_obj_remove_style_all(o);
    lv_obj_set_scrollable(o, false);
    return alloc_handle(o);
}

int32_t pk_ui_create_label(int32_t parent)
{
    lv_obj_t * p = get_obj(parent);
    if(!p) p = lv_screen_active();
    lv_obj_t * o = lv_label_create(p);
    return alloc_handle(o);
}

void pk_ui_delete_obj(int32_t obj)
{
    if(obj < 3 || obj >= MAX_OBJS || !objs[obj]) return;
    lv_obj_delete(objs[obj]);
    objs[obj] = NULL;
    obj_has_grad[obj] = 0;
}

void pk_ui_move_foreground(int32_t obj)
{
    lv_obj_t * o = get_obj(obj);
    if(o) lv_obj_move_foreground(o);
}

void pk_ui_move_to_index(int32_t obj, int32_t idx)
{
    lv_obj_t * o = get_obj(obj);
    if(o) lv_obj_move_to_index(o, idx);
}

void pk_ui_set_parent(int32_t obj, int32_t parent)
{
    lv_obj_t * o = get_obj(obj);
    lv_obj_t * p = get_obj(parent);
    if(o && p) lv_obj_set_parent(o, p);
}

void pk_ui_set_pos(int32_t obj, int32_t x, int32_t y)
{
    lv_obj_t * o = get_obj(obj);
    if(o) lv_obj_set_pos(o, x, y);
}

void pk_ui_set_size(int32_t obj, int32_t w, int32_t h)
{
    lv_obj_t * o = get_obj(obj);
    if(o) lv_obj_set_size(o, w, h);
}

void pk_ui_set_hidden(int32_t obj, int32_t hidden)
{
    lv_obj_t * o = get_obj(obj);
    if(o) lv_obj_set_hidden(o, hidden != 0);
}

void pk_ui_set_clickable(int32_t obj, int32_t clickable)
{
    lv_obj_t * o = get_obj(obj);
    if(o) lv_obj_set_clickable(o, clickable != 0);
}

void pk_ui_set_clip_corner(int32_t obj, int32_t clip)
{
    lv_obj_t * o = get_obj(obj);
    if(o) lv_obj_set_style_clip_corner(o, clip != 0, 0);
}

void pk_ui_align_center(int32_t obj)
{
    lv_obj_t * o = get_obj(obj);
    if(o) lv_obj_center(o);
}

void pk_ui_align_left_mid(int32_t obj, int32_t ox, int32_t oy)
{
    lv_obj_t * o = get_obj(obj);
    if(o) lv_obj_align(o, LV_ALIGN_LEFT_MID, ox, oy);
}

void pk_ui_align_right_mid(int32_t obj, int32_t ox, int32_t oy)
{
    lv_obj_t * o = get_obj(obj);
    if(o) lv_obj_align(o, LV_ALIGN_RIGHT_MID, ox, oy);
}

void pk_ui_set_bg_color(int32_t obj, int32_t rgb, int32_t opa)
{
    lv_obj_t * o = get_obj(obj);
    if(!o) return;
    if(obj >= 1 && obj < MAX_OBJS && obj_has_grad[obj]) {
        lv_obj_set_style_bg_grad_dir(o, LV_GRAD_DIR_NONE, 0);
        lv_obj_set_style_bg_grad(o, NULL, 0);
        obj_has_grad[obj] = 0;
    }
    lv_obj_set_style_bg_color(o, lv_color_hex((uint32_t)rgb), 0);
    lv_obj_set_style_bg_opa(o, (lv_opa_t)(opa < 0 ? 0 : opa > 255 ? 255 : opa), 0);
}

void pk_ui_set_bg_grad(int32_t obj, int32_t rgb_from, int32_t rgb_to, int32_t dir)
{
    lv_obj_t * o = get_obj(obj);
    if(!o) return;
    if(obj >= 1 && obj < MAX_OBJS && obj_has_grad[obj] == 2) {
        lv_obj_set_style_bg_grad(o, NULL, 0);
    }
    lv_obj_set_style_bg_opa(o, LV_OPA_COVER, 0);
    lv_obj_set_style_bg_color(o, lv_color_hex((uint32_t)rgb_from), 0);
    lv_obj_set_style_bg_grad_color(o, lv_color_hex((uint32_t)rgb_to), 0);
    lv_grad_dir_t d = dir == 2 ? LV_GRAD_DIR_HOR : (dir == 1 ? LV_GRAD_DIR_VER : LV_GRAD_DIR_NONE);
    lv_obj_set_style_bg_grad_dir(o, d, 0);
    if(obj >= 1 && obj < MAX_OBJS) obj_has_grad[obj] = d != LV_GRAD_DIR_NONE ? 1 : 0;
}

void pk_ui_set_bg_grad3(int32_t obj, int32_t c0, int32_t c1, int32_t c2, int32_t dir)
{
    lv_obj_t * o = get_obj(obj);
    if(!o || obj < 1 || obj >= MAX_OBJS) return;
    lv_color_t colors[3] = {
        lv_color_hex((uint32_t)c0),
        lv_color_hex((uint32_t)c1),
        lv_color_hex((uint32_t)c2),
    };
    lv_grad_init_stops(&obj_grads[obj], colors, NULL, NULL, 3);
    if(dir == 2) lv_grad_horizontal_init(&obj_grads[obj]);
    else lv_grad_vertical_init(&obj_grads[obj]);
    lv_obj_set_style_bg_opa(o, LV_OPA_COVER, 0);
    lv_obj_set_style_bg_color(o, colors[0], 0);
    lv_obj_set_style_bg_grad(o, &obj_grads[obj], 0);
    obj_has_grad[obj] = 2;
}

void pk_ui_set_border(int32_t obj, int32_t width, int32_t rgb)
{
    lv_obj_t * o = get_obj(obj);
    if(!o) return;
    lv_obj_set_style_border_width(o, width, 0);
    lv_obj_set_style_border_opa(o, width > 0 ? LV_OPA_COVER : LV_OPA_TRANSP, 0);
    lv_obj_set_style_border_color(o, lv_color_hex((uint32_t)rgb), 0);
}

void pk_ui_set_bevel(int32_t obj, int32_t outer_rgb, int32_t inner_rgb)
{
    lv_obj_t * o = get_obj(obj);
    if(!o) return;
    lv_obj_set_style_radius(o, 0, 0);
    lv_obj_set_style_outline_width(o, 1, 0);
    lv_obj_set_style_outline_pad(o, 0, 0);
    lv_obj_set_style_outline_opa(o, LV_OPA_COVER, 0);
    lv_obj_set_style_outline_color(o, lv_color_hex((uint32_t)outer_rgb), 0);
    lv_obj_set_style_border_width(o, 1, 0);
    lv_obj_set_style_border_opa(o, LV_OPA_COVER, 0);
    lv_obj_set_style_border_color(o, lv_color_hex((uint32_t)inner_rgb), 0);
}

void pk_ui_set_radius(int32_t obj, int32_t r)
{
    lv_obj_t * o = get_obj(obj);
    if(o) lv_obj_set_style_radius(o, r, 0);
}

void pk_ui_set_shadow(int32_t obj, int32_t width, int32_t ofs_y, int32_t opa)
{
    lv_obj_t * o = get_obj(obj);
    if(!o) return;
    lv_obj_set_style_shadow_width(o, width, 0);
    lv_obj_set_style_shadow_offset_y(o, ofs_y, 0);
    lv_obj_set_style_shadow_color(o, lv_color_hex(0x000000), 0);
    lv_obj_set_style_shadow_opa(o, (lv_opa_t)(opa < 0 ? 0 : opa > 255 ? 255 : opa), 0);
}

void pk_ui_set_pad(int32_t obj, int32_t left, int32_t right, int32_t top, int32_t bottom)
{
    lv_obj_t * o = get_obj(obj);
    if(!o) return;
    lv_obj_set_style_pad_left(o, left, 0);
    lv_obj_set_style_pad_right(o, right, 0);
    lv_obj_set_style_pad_top(o, top, 0);
    lv_obj_set_style_pad_bottom(o, bottom, 0);
}

static lv_flex_align_t to_flex_align(int32_t a)
{
    if(a == 1) return LV_FLEX_ALIGN_CENTER;
    if(a == 2) return LV_FLEX_ALIGN_END;
    if(a == 3) return LV_FLEX_ALIGN_SPACE_BETWEEN;
    return LV_FLEX_ALIGN_START;
}

void pk_ui_set_flex(int32_t obj, int32_t flow, int32_t main_align, int32_t cross_align)
{
    lv_obj_t * o = get_obj(obj);
    if(!o) return;
    if(flow == 0) {
        lv_obj_set_layout(o, LV_LAYOUT_NONE);
        return;
    }
    lv_obj_set_flex_flow(o, flow == 2 ? LV_FLEX_FLOW_COLUMN : LV_FLEX_FLOW_ROW);
    lv_obj_set_flex_align(o, to_flex_align(main_align), to_flex_align(cross_align), to_flex_align(cross_align));
}

void pk_ui_set_opa(int32_t obj, int32_t opa)
{
    lv_obj_t * o = get_obj(obj);
    if(o) lv_obj_set_style_opa(o, (lv_opa_t)(opa < 0 ? 0 : opa > 255 ? 255 : opa), 0);
}

void pk_ui_set_translate(int32_t obj, int32_t tx, int32_t ty)
{
    lv_obj_t * o = get_obj(obj);
    if(!o) return;
    lv_obj_set_style_translate_x(o, tx, 0);
    lv_obj_set_style_translate_y(o, ty, 0);
}

void pk_ui_set_scale(int32_t obj, int32_t scale_256)
{
    lv_obj_t * o = get_obj(obj);
    if(o) lv_obj_set_style_transform_scale(o, scale_256, 0);
}

void pk_ui_set_text_n(int32_t obj, const uint8_t * utf8, size_t len)
{
    lv_obj_t * o = get_obj(obj);
    if(!o) return;
    char tmp[STR_BUF_CAP];
    if(len >= sizeof(tmp)) len = sizeof(tmp) - 1;
    if(utf8 && len > 0) memcpy(tmp, utf8, len);
    tmp[len] = 0;
    lv_label_set_text(o, tmp);
}

void pk_ui_str_reset(void) { str_len = 0; }

void pk_ui_str_push(int32_t byte_val)
{
    if(str_len + 1 < STR_BUF_CAP) {
        str_buf[str_len++] = (char)(byte_val & 0xff);
    }
}

void pk_ui_set_text_buf(int32_t obj)
{
    lv_obj_t * o = get_obj(obj);
    if(!o) return;
    str_buf[str_len] = 0;
    lv_label_set_text(o, str_buf);
}

static const lv_font_t * font_for(int32_t sz)
{
    if(sz <= 10) return &lv_font_montserrat_10;
    if(sz <= 12) return &lv_font_montserrat_12;
    if(sz <= 14) return &lv_font_montserrat_14;
    if(sz <= 16) return &lv_font_montserrat_16;
    if(sz <= 20) return &lv_font_montserrat_20;
    return &lv_font_montserrat_24;
}

void pk_ui_set_text_style(int32_t obj, int32_t rgb, int32_t font_size, int32_t strike)
{
    lv_obj_t * o = get_obj(obj);
    if(!o) return;
    lv_obj_set_style_text_color(o, lv_color_hex((uint32_t)rgb), 0);
    lv_obj_set_style_text_font(o, font_for(font_size), 0);
    lv_obj_set_style_text_decor(o, strike ? LV_TEXT_DECOR_STRIKETHROUGH : LV_TEXT_DECOR_NONE, 0);
}

void pk_ui_set_text_align(int32_t obj, int32_t align)
{
    lv_obj_t * o = get_obj(obj);
    if(!o) return;
    lv_text_align_t a = align == 1 ? LV_TEXT_ALIGN_CENTER : (align == 2 ? LV_TEXT_ALIGN_RIGHT : LV_TEXT_ALIGN_LEFT);
    lv_obj_set_style_text_align(o, a, 0);
}

void pk_ui_set_long_mode(int32_t obj, int32_t mode)
{
    lv_obj_t * o = get_obj(obj);
    if(!o) return;
    lv_label_long_mode_t m = mode == 1 ? LV_LABEL_LONG_MODE_DOTS : (mode == 2 ? LV_LABEL_LONG_MODE_CLIP : LV_LABEL_LONG_MODE_WRAP);
    lv_label_set_long_mode(o, m);
}

/* Native LVGL animation exec callbacks (suspended from op counting inside anim_timer_wrap). */
static void exec_x(void * var, int32_t v) { lv_obj_set_x((lv_obj_t *)var, v); }
static void exec_y(void * var, int32_t v) { lv_obj_set_y((lv_obj_t *)var, v); }
static void exec_tx(void * var, int32_t v) { lv_obj_set_style_translate_x((lv_obj_t *)var, v, 0); }
static void exec_ty(void * var, int32_t v) { lv_obj_set_style_translate_y((lv_obj_t *)var, v, 0); }
static void exec_opa(void * var, int32_t v) { lv_obj_set_style_opa((lv_obj_t *)var, (lv_opa_t)(v < 0 ? 0 : v > 255 ? 255 : v), 0); }
static void exec_scale(void * var, int32_t v) { lv_obj_set_style_transform_scale((lv_obj_t *)var, v, 0); }
static void exec_w(void * var, int32_t v) { lv_obj_set_width((lv_obj_t *)var, v); }
static void exec_h(void * var, int32_t v) { lv_obj_set_height((lv_obj_t *)var, v); }

void pk_ui_anim_prop(int32_t obj, int32_t prop, int32_t from, int32_t to, int32_t dur_ms)
{
    lv_obj_t * o = get_obj(obj);
    if(!o) return;
    lv_anim_exec_xcb_t cb = exec_y;
    switch(prop) {
        case 0: cb = exec_x; break;
        case 1: cb = exec_y; break;
        case 2: cb = exec_tx; break;
        case 3: cb = exec_ty; break;
        case 4: cb = exec_opa; break;
        case 5: cb = exec_scale; break;
        case 6: cb = exec_w; break;
        case 7: cb = exec_h; break;
        default: cb = exec_y; break;
    }
    lv_anim_t a;
    lv_anim_init(&a);
    lv_anim_set_var(&a, o);
    lv_anim_set_values(&a, from, to);
    lv_anim_set_duration(&a, dur_ms > 0 ? (uint32_t)dur_ms : 200u);
    lv_anim_set_exec_cb(&a, cb);
    lv_anim_set_path_cb(&a, lv_anim_path_ease_out);
    lv_anim_start(&a);
}

void pk_ui_anim_stop(int32_t obj)
{
    lv_obj_t * o = get_obj(obj);
    if(o) lv_anim_delete(o, NULL);
}

static float scroller_max_cb(void * user)
{
    sc_slot_t * sl = (sc_slot_t *)user;
    return sl ? sl->max_val : 0.0f;
}

int32_t pk_ui_scroller_create(double extent, double overscroll)
{
    if(scroller_count >= MAX_SCROLLERS) return -1;
    int32_t id = scroller_count++;
    scrollers[id].max_val = 0.0f;
    pk_scroller_opts_t opts;
    memset(&opts, 0, sizeof opts);
    opts.max = scroller_max_cb;
    opts.user = &scrollers[id];
    opts.extent = (float)extent;
    opts.overscroll = (float)overscroll;
    scrollers[id].sc = pk_scroller_create(&opts);
    return id;
}

void pk_ui_scroller_set_max(int32_t s, double max_px)
{
    if(s >= 0 && s < scroller_count) scrollers[s].max_val = (float)(max_px > 0 ? max_px : 0.0);
}

void pk_ui_scroller_begin_drag(int32_t s)
{
    if(s >= 0 && s < scroller_count && scrollers[s].sc) pk_scroller_begin_drag(scrollers[s].sc);
}

void pk_ui_scroller_drag(int32_t s, double delta_px)
{
    if(s >= 0 && s < scroller_count && scrollers[s].sc) pk_scroller_drag(scrollers[s].sc, (float)delta_px);
}

void pk_ui_scroller_end_drag(int32_t s, double vel_px_per_sec)
{
    if(s >= 0 && s < scroller_count && scrollers[s].sc) pk_scroller_end_drag(scrollers[s].sc, (float)vel_px_per_sec);
}

void pk_ui_scroller_scroll_to(int32_t s, double to, double dur_ms)
{
    if(s >= 0 && s < scroller_count && scrollers[s].sc) pk_scroller_scroll_to(scrollers[s].sc, (float)to, (float)dur_ms);
}

void pk_ui_scroller_jump_to(int32_t s, double to)
{
    if(s >= 0 && s < scroller_count && scrollers[s].sc) pk_scroller_jump_to(scrollers[s].sc, (float)to);
}

double pk_ui_scroller_step(int32_t s)
{
    if(s >= 0 && s < scroller_count && scrollers[s].sc) {
        pk_scroller_step(scrollers[s].sc);
        return (double)pk_scroller_offset(scrollers[s].sc);
    }
    return 0.0;
}

double pk_ui_scroller_offset(int32_t s)
{
    if(s >= 0 && s < scroller_count && scrollers[s].sc) return (double)pk_scroller_offset(scrollers[s].sc);
    return 0.0;
}

int32_t pk_ui_scroller_state(int32_t s)
{
    if(s >= 0 && s < scroller_count && scrollers[s].sc) return (int32_t)pk_scroller_state(scrollers[s].sc);
    return 0;
}

int32_t pk_ui_viewport_width(void) { return pk_viewport_width(); }
int32_t pk_ui_viewport_height(void) { return pk_viewport_height(); }
int32_t pk_ui_frame_index(void) { return (int32_t)pk_frame_index(); }
int32_t pk_ui_tick_ms(void) { return (int32_t)pk__tick_ms(); }
int32_t pk_ui_buttons(void) { return (int32_t)pk_buttons(); }
int32_t pk_ui_touch_count(void) { return pk_touch_count(); }
int32_t pk_ui_touch_x(int32_t idx) { return pk_touch_get(idx).x; }
int32_t pk_ui_touch_y(int32_t idx) { return pk_touch_get(idx).y; }
int32_t pk_ui_touch_id(int32_t idx) { return pk_touch_get(idx).id; }
