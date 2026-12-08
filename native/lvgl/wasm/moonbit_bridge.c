/* Bridge linking a MoonBit program (compiled via moon build --target wasm
 * --release + wasm2c into app_wasm.h / app_wasm.c) onto the Pocket LVGL sim
 * & PSP hosts. */

#include "app_wasm.h"
#include "pk_ui_api.h"
#include "pocket_lvgl.h"
#include <setjmp.h>
#include <stdio.h>

#ifndef __PSP__
extern jmp_buf pk_wasm_trap_env;
extern int pk_wasm_trap_armed;
extern int pk_wasm_trapped;
#endif

static int app_alive = 0;

struct w2c_ui {
    int dummy;
};

struct w2c_spectest {
    int dummy;
};

static w2c_app app_mod;
static struct w2c_ui ui_inst;
static struct w2c_spectest spectest_inst;

/* Optional spectest.print_char import emitted by MoonBit println() */
void w2c_spectest_print_char(struct w2c_spectest * s, u32 ch)
{
    (void)s;
    (void)ch;
}

/* ---- Direct LVGL UI imports from module "ui" ---- */
u32 w2c_ui_screen(struct w2c_ui * s) { (void)s; return (u32)pk_ui_screen(); }
u32 w2c_ui_layer_top(struct w2c_ui * s) { (void)s; return (u32)pk_ui_layer_top(); }
u32 w2c_ui_create_box(struct w2c_ui * s, u32 p) { (void)s; return (u32)pk_ui_create_box((int32_t)p); }
u32 w2c_ui_create_label(struct w2c_ui * s, u32 p) { (void)s; return (u32)pk_ui_create_label((int32_t)p); }
void w2c_ui_delete_obj(struct w2c_ui * s, u32 o) { (void)s; pk_ui_delete_obj((int32_t)o); }
void w2c_ui_move_foreground(struct w2c_ui * s, u32 o) { (void)s; pk_ui_move_foreground((int32_t)o); }
void w2c_ui_move_to_index(struct w2c_ui * s, u32 o, u32 i) { (void)s; pk_ui_move_to_index((int32_t)o, (int32_t)i); }
void w2c_ui_set_parent(struct w2c_ui * s, u32 o, u32 p) { (void)s; pk_ui_set_parent((int32_t)o, (int32_t)p); }

void w2c_ui_set_pos(struct w2c_ui * s, u32 o, u32 x, u32 y) { (void)s; pk_ui_set_pos((int32_t)o, (int32_t)x, (int32_t)y); }
void w2c_ui_set_size(struct w2c_ui * s, u32 o, u32 w, u32 h) { (void)s; pk_ui_set_size((int32_t)o, (int32_t)w, (int32_t)h); }
void w2c_ui_set_hidden(struct w2c_ui * s, u32 o, u32 h) { (void)s; pk_ui_set_hidden((int32_t)o, (int32_t)h); }
void w2c_ui_set_clickable(struct w2c_ui * s, u32 o, u32 c) { (void)s; pk_ui_set_clickable((int32_t)o, (int32_t)c); }
void w2c_ui_set_clip_corner(struct w2c_ui * s, u32 o, u32 c) { (void)s; pk_ui_set_clip_corner((int32_t)o, (int32_t)c); }
void w2c_ui_align_center(struct w2c_ui * s, u32 o) { (void)s; pk_ui_align_center((int32_t)o); }
void w2c_ui_align_left_mid(struct w2c_ui * s, u32 o, u32 x, u32 y) { (void)s; pk_ui_align_left_mid((int32_t)o, (int32_t)x, (int32_t)y); }
void w2c_ui_align_right_mid(struct w2c_ui * s, u32 o, u32 x, u32 y) { (void)s; pk_ui_align_right_mid((int32_t)o, (int32_t)x, (int32_t)y); }

void w2c_ui_set_bg_color(struct w2c_ui * s, u32 o, u32 rgb, u32 opa) { (void)s; pk_ui_set_bg_color((int32_t)o, (int32_t)rgb, (int32_t)opa); }
void w2c_ui_set_bg_grad(struct w2c_ui * s, u32 o, u32 a, u32 b, u32 d) { (void)s; pk_ui_set_bg_grad((int32_t)o, (int32_t)a, (int32_t)b, (int32_t)d); }
void w2c_ui_set_bg_grad3(struct w2c_ui * s, u32 o, u32 c0, u32 c1, u32 c2, u32 d) { (void)s; pk_ui_set_bg_grad3((int32_t)o, (int32_t)c0, (int32_t)c1, (int32_t)c2, (int32_t)d); }
void w2c_ui_set_border(struct w2c_ui * s, u32 o, u32 w, u32 rgb) { (void)s; pk_ui_set_border((int32_t)o, (int32_t)w, (int32_t)rgb); }
void w2c_ui_set_bevel(struct w2c_ui * s, u32 o, u32 out_c, u32 in_c) { (void)s; pk_ui_set_bevel((int32_t)o, (int32_t)out_c, (int32_t)in_c); }
void w2c_ui_set_radius(struct w2c_ui * s, u32 o, u32 r) { (void)s; pk_ui_set_radius((int32_t)o, (int32_t)r); }
void w2c_ui_set_shadow(struct w2c_ui * s, u32 o, u32 w, u32 y, u32 opa) { (void)s; pk_ui_set_shadow((int32_t)o, (int32_t)w, (int32_t)y, (int32_t)opa); }
void w2c_ui_set_pad(struct w2c_ui * s, u32 o, u32 l, u32 r, u32 t, u32 b) { (void)s; pk_ui_set_pad((int32_t)o, (int32_t)l, (int32_t)r, (int32_t)t, (int32_t)b); }
void w2c_ui_set_flex(struct w2c_ui * s, u32 o, u32 f, u32 m, u32 c) { (void)s; pk_ui_set_flex((int32_t)o, (int32_t)f, (int32_t)m, (int32_t)c); }
void w2c_ui_set_opa(struct w2c_ui * s, u32 o, u32 opa) { (void)s; pk_ui_set_opa((int32_t)o, (int32_t)opa); }
void w2c_ui_set_translate(struct w2c_ui * s, u32 o, u32 tx, u32 ty) { (void)s; pk_ui_set_translate((int32_t)o, (int32_t)tx, (int32_t)ty); }
void w2c_ui_set_scale(struct w2c_ui * s, u32 o, u32 sc) { (void)s; pk_ui_set_scale((int32_t)o, (int32_t)sc); }

void w2c_ui_str_reset(struct w2c_ui * s) { (void)s; pk_ui_str_reset(); }
void w2c_ui_str_push(struct w2c_ui * s, u32 b) { (void)s; pk_ui_str_push((int32_t)b); }
void w2c_ui_set_text_buf(struct w2c_ui * s, u32 o) { (void)s; pk_ui_set_text_buf((int32_t)o); }
void w2c_ui_set_text_style(struct w2c_ui * s, u32 o, u32 rgb, u32 sz, u32 st) { (void)s; pk_ui_set_text_style((int32_t)o, (int32_t)rgb, (int32_t)sz, (int32_t)st); }
void w2c_ui_set_text_align(struct w2c_ui * s, u32 o, u32 a) { (void)s; pk_ui_set_text_align((int32_t)o, (int32_t)a); }
void w2c_ui_set_long_mode(struct w2c_ui * s, u32 o, u32 m) { (void)s; pk_ui_set_long_mode((int32_t)o, (int32_t)m); }

void w2c_ui_anim_prop(struct w2c_ui * s, u32 o, u32 p, u32 f, u32 t, u32 d) { (void)s; pk_ui_anim_prop((int32_t)o, (int32_t)p, (int32_t)f, (int32_t)t, (int32_t)d); }
void w2c_ui_anim_stop(struct w2c_ui * s, u32 o) { (void)s; pk_ui_anim_stop((int32_t)o); }

u32 w2c_ui_scroller_create(struct w2c_ui * s, f64 ext, f64 ov) { (void)s; return (u32)pk_ui_scroller_create(ext, ov); }
void w2c_ui_scroller_set_max(struct w2c_ui * s, u32 sc, f64 m) { (void)s; pk_ui_scroller_set_max((int32_t)sc, m); }
void w2c_ui_scroller_begin_drag(struct w2c_ui * s, u32 sc) { (void)s; pk_ui_scroller_begin_drag((int32_t)sc); }
void w2c_ui_scroller_drag(struct w2c_ui * s, u32 sc, f64 d) { (void)s; pk_ui_scroller_drag((int32_t)sc, d); }
void w2c_ui_scroller_end_drag(struct w2c_ui * s, u32 sc, f64 v) { (void)s; pk_ui_scroller_end_drag((int32_t)sc, v); }
void w2c_ui_scroller_scroll_to(struct w2c_ui * s, u32 sc, f64 to, f64 dur) { (void)s; pk_ui_scroller_scroll_to((int32_t)sc, to, dur); }
void w2c_ui_scroller_jump_to(struct w2c_ui * s, u32 sc, f64 to) { (void)s; pk_ui_scroller_jump_to((int32_t)sc, to); }
f64 w2c_ui_scroller_step(struct w2c_ui * s, u32 sc) { (void)s; return pk_ui_scroller_step((int32_t)sc); }
f64 w2c_ui_scroller_offset(struct w2c_ui * s, u32 sc) { (void)s; return pk_ui_scroller_offset((int32_t)sc); }
u32 w2c_ui_scroller_state(struct w2c_ui * s, u32 sc) { (void)s; return (u32)pk_ui_scroller_state((int32_t)sc); }

u32 w2c_ui_viewport_width(struct w2c_ui * s) { (void)s; return (u32)pk_ui_viewport_width(); }
u32 w2c_ui_viewport_height(struct w2c_ui * s) { (void)s; return (u32)pk_ui_viewport_height(); }
u32 w2c_ui_frame_index(struct w2c_ui * s) { (void)s; return (u32)pk_ui_frame_index(); }
u32 w2c_ui_tick_ms(struct w2c_ui * s) { (void)s; return (u32)pk_ui_tick_ms(); }
u32 w2c_ui_buttons(struct w2c_ui * s) { (void)s; return (u32)pk_ui_buttons(); }
u32 w2c_ui_touch_count(struct w2c_ui * s) { (void)s; return (u32)pk_ui_touch_count(); }
u32 w2c_ui_touch_x(struct w2c_ui * s, u32 i) { (void)s; return (u32)pk_ui_touch_x((int32_t)i); }
u32 w2c_ui_touch_y(struct w2c_ui * s, u32 i) { (void)s; return (u32)pk_ui_touch_y((int32_t)i); }
u32 w2c_ui_touch_id(struct w2c_ui * s, u32 i) { (void)s; return (u32)pk_ui_touch_id((int32_t)i); }

static void on_frame(uint32_t buttons, void * user)
{
    (void)user;
    if(!app_alive) return;
#ifndef __PSP__
    if(setjmp(pk_wasm_trap_env) != 0) {
        pk_wasm_trap_armed = 0;
        app_alive = 0;
        return;
    }
    pk_wasm_trap_armed = 1;
#endif
    w2c_app_app_frame(&app_mod, (u32)buttons);
#ifndef __PSP__
    pk_wasm_trap_armed = 0;
#endif
}

void app_main(void)
{
    pk_ui_init();
    wasm_rt_init();
    app_alive = 0;
#ifndef __PSP__
    if(setjmp(pk_wasm_trap_env) != 0) {
        pk_wasm_trap_armed = 0;
        app_alive = 0;
        pk_on_frame(on_frame, NULL);
        return;
    }
    pk_wasm_trap_armed = 1;
#endif
    MBT_INSTANTIATE_CALL;
    w2c_app_app_init(&app_mod);
    app_alive = 1;
#ifndef __PSP__
    pk_wasm_trap_armed = 0;
#endif
    pk_on_frame(on_frame, NULL);
}
