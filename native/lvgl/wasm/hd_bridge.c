/* Bridge linking an hd-lang program (compiled via hd build --format wasm +
 * wasm2c into app_wasm.h / app_wasm.c) onto the Pocket LVGL sim & PSP hosts.
 *
 * The build defines HD_PKG_PREFIX (e.g. w2c_hd0x3Apkg0x3A<hash>) parsed from
 * app_wasm.h, plus optional defines when hd:rt or hd:Clock are imported. */

#include "app_wasm.h"
#include "pk_ui_api.h"
#include "pocket_lvgl.h"
#include <setjmp.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifndef __PSP__
extern jmp_buf pk_wasm_trap_env;
extern int pk_wasm_trap_armed;
extern int pk_wasm_trapped;
#endif

#define CAT2(a, b) a##b
#define CAT(a, b) CAT2(a, b)
#ifdef HD_PKG_PREFIX
#define HD_FN(name) CAT(HD_PKG_PREFIX, _##name)
#define HD_STRUCT struct HD_PKG_PREFIX

HD_STRUCT {
    int dummy;
};
static HD_STRUCT ui_inst;
#endif

struct w2c_hd0x3Art {
    int dummy;
};

struct w2c_hd0x3AConsole {
    int dummy;
};

struct w2c_hd0x3AClock {
    int dummy;
};

static w2c_app app_mod;
static struct w2c_hd0x3Art rt_inst;
static struct w2c_hd0x3AConsole con_inst;
static struct w2c_hd0x3AClock clk_inst;

static u32 pending_frame_op = 0;
static u32 next_op_id = 1;
static u32 frame_buttons = 0;
static int app_alive = 0;

/* ---- hd:rt host imports ---- */
void w2c_hd0x3Art_abort(struct w2c_hd0x3Art * rt, u32 op)
{
    (void)rt;
    if(op == pending_frame_op) pending_frame_op = 0;
}

u32 w2c_hd0x3Art_block(struct w2c_hd0x3Art * rt)
{
    (void)rt;
    return 0u;
}

void w2c_hd0x3Art_fact(struct w2c_hd0x3Art * rt, u32 len)
{
    (void)rt;
    (void)len;
}

u64 w2c_hd0x3Art_hash_seed(struct w2c_hd0x3Art * rt)
{
    (void)rt;
    return 0x9e3779b97f4a7c15ull;
}

void w2c_hd0x3Art_panic(struct w2c_hd0x3Art * rt)
{
    (void)rt;
    printf("HD_PANIC\n");
    app_alive = 0;
}

void w2c_hd0x3Art_stderr(struct w2c_hd0x3Art * rt, u32 len)
{
    (void)rt;
#ifdef HD_HAS_HD_X
    wasm_rt_memory_t * x = w2c_app_hd0x2Ex(&app_mod);
    if(x && x->data && len > 0) {
        size_t n = len < x->size ? len : (size_t)x->size;
        fwrite(x->data, 1, n, stderr);
    }
#else
    (void)len;
#endif
}

void w2c_hd0x3AConsole_write_sync(struct w2c_hd0x3AConsole * c, u32 len)
{
    (void)c;
    (void)len;
}

void w2c_hd0x3AConsole_write_error_sync(struct w2c_hd0x3AConsole * c, u32 len)
{
    (void)c;
    (void)len;
}

u64 w2c_hd0x3AClock_now(struct w2c_hd0x3AClock * c)
{
    (void)c;
    return (u64)pk_ui_tick_ms() * 1000000ull;
}

u64 w2c_hd0x3AClock_monotonic(struct w2c_hd0x3AClock * c)
{
    (void)c;
    return (u64)pk_ui_tick_ms() * 1000000ull;
}

#ifdef HD_PKG_PREFIX
#ifdef HD_HAS_NEXT_FRAME
/* ---- Suspending frame yield: ui.next_frame!() -> i32 ---- */
struct wasm_multi_ii HD_FN(next_frame0x2Estart)(HD_STRUCT * s)
{
    (void)s;
    u32 op = next_op_id++;
    if(op == 0) op = next_op_id++;
    pending_frame_op = op;
    struct wasm_multi_ii r = {1u /* pending */, op};
    return r;
}

u32 HD_FN(next_frame0x2Efinish)(HD_STRUCT * s, u32 op)
{
    (void)s;
    (void)op;
#ifdef HD_HAS_HD_X
    wasm_rt_memory_t * x = w2c_app_hd0x2Ex(&app_mod);
    if(x && x->data && x->size >= 16) {
        int64_t sv = (int64_t)(int32_t)frame_buttons;
        uint64_t zz = ((uint64_t)sv << 1) ^ (uint64_t)(sv >> 63);
        u32 n = 0;
        do {
            uint8_t byte = (uint8_t)(zz & 0x7fu);
            zz >>= 7;
            if(zz != 0) byte |= 0x80u;
            x->data[n++] = byte;
        } while(zz != 0);
        return n;
    }
#endif
    return 0u;
}
#endif

/* ---- Direct LVGL UI host trait methods ---- */
u32 HD_FN(screen)(HD_STRUCT * s) { (void)s; return (u32)pk_ui_screen(); }
u32 HD_FN(layer_top)(HD_STRUCT * s) { (void)s; return (u32)pk_ui_layer_top(); }
u32 HD_FN(create_box)(HD_STRUCT * s, u32 p) { (void)s; return (u32)pk_ui_create_box((int32_t)p); }
u32 HD_FN(create_label)(HD_STRUCT * s, u32 p) { (void)s; return (u32)pk_ui_create_label((int32_t)p); }
void HD_FN(delete_obj)(HD_STRUCT * s, u32 o) { (void)s; pk_ui_delete_obj((int32_t)o); }
void HD_FN(move_foreground)(HD_STRUCT * s, u32 o) { (void)s; pk_ui_move_foreground((int32_t)o); }
void HD_FN(move_to_index)(HD_STRUCT * s, u32 o, u32 i) { (void)s; pk_ui_move_to_index((int32_t)o, (int32_t)i); }
void HD_FN(set_parent)(HD_STRUCT * s, u32 o, u32 p) { (void)s; pk_ui_set_parent((int32_t)o, (int32_t)p); }

void HD_FN(set_pos)(HD_STRUCT * s, u32 o, u32 x, u32 y) { (void)s; pk_ui_set_pos((int32_t)o, (int32_t)x, (int32_t)y); }
void HD_FN(set_size)(HD_STRUCT * s, u32 o, u32 w, u32 h) { (void)s; pk_ui_set_size((int32_t)o, (int32_t)w, (int32_t)h); }
void HD_FN(set_hidden)(HD_STRUCT * s, u32 o, u32 h) { (void)s; pk_ui_set_hidden((int32_t)o, (int32_t)h); }
void HD_FN(set_clickable)(HD_STRUCT * s, u32 o, u32 c) { (void)s; pk_ui_set_clickable((int32_t)o, (int32_t)c); }
void HD_FN(set_clip_corner)(HD_STRUCT * s, u32 o, u32 c) { (void)s; pk_ui_set_clip_corner((int32_t)o, (int32_t)c); }
void HD_FN(align_center)(HD_STRUCT * s, u32 o) { (void)s; pk_ui_align_center((int32_t)o); }
void HD_FN(align_left_mid)(HD_STRUCT * s, u32 o, u32 x, u32 y) { (void)s; pk_ui_align_left_mid((int32_t)o, (int32_t)x, (int32_t)y); }
void HD_FN(align_right_mid)(HD_STRUCT * s, u32 o, u32 x, u32 y) { (void)s; pk_ui_align_right_mid((int32_t)o, (int32_t)x, (int32_t)y); }

void HD_FN(set_bg_color)(HD_STRUCT * s, u32 o, u32 rgb, u32 opa) { (void)s; pk_ui_set_bg_color((int32_t)o, (int32_t)rgb, (int32_t)opa); }
void HD_FN(set_bg_grad)(HD_STRUCT * s, u32 o, u32 a, u32 b, u32 d) { (void)s; pk_ui_set_bg_grad((int32_t)o, (int32_t)a, (int32_t)b, (int32_t)d); }
void HD_FN(set_bg_grad3)(HD_STRUCT * s, u32 o, u32 c0, u32 c1, u32 c2, u32 d) { (void)s; pk_ui_set_bg_grad3((int32_t)o, (int32_t)c0, (int32_t)c1, (int32_t)c2, (int32_t)d); }
void HD_FN(set_border)(HD_STRUCT * s, u32 o, u32 w, u32 rgb) { (void)s; pk_ui_set_border((int32_t)o, (int32_t)w, (int32_t)rgb); }
void HD_FN(set_bevel)(HD_STRUCT * s, u32 o, u32 out_c, u32 in_c) { (void)s; pk_ui_set_bevel((int32_t)o, (int32_t)out_c, (int32_t)in_c); }
void HD_FN(set_radius)(HD_STRUCT * s, u32 o, u32 r) { (void)s; pk_ui_set_radius((int32_t)o, (int32_t)r); }
void HD_FN(set_shadow)(HD_STRUCT * s, u32 o, u32 w, u32 y, u32 opa) { (void)s; pk_ui_set_shadow((int32_t)o, (int32_t)w, (int32_t)y, (int32_t)opa); }
void HD_FN(set_pad)(HD_STRUCT * s, u32 o, u32 l, u32 r, u32 t, u32 b) { (void)s; pk_ui_set_pad((int32_t)o, (int32_t)l, (int32_t)r, (int32_t)t, (int32_t)b); }
void HD_FN(set_flex)(HD_STRUCT * s, u32 o, u32 f, u32 m, u32 c) { (void)s; pk_ui_set_flex((int32_t)o, (int32_t)f, (int32_t)m, (int32_t)c); }
void HD_FN(set_opa)(HD_STRUCT * s, u32 o, u32 opa) { (void)s; pk_ui_set_opa((int32_t)o, (int32_t)opa); }
void HD_FN(set_translate)(HD_STRUCT * s, u32 o, u32 tx, u32 ty) { (void)s; pk_ui_set_translate((int32_t)o, (int32_t)tx, (int32_t)ty); }
void HD_FN(set_scale)(HD_STRUCT * s, u32 o, u32 sc) { (void)s; pk_ui_set_scale((int32_t)o, (int32_t)sc); }

void HD_FN(set_text)(HD_STRUCT * s, u32 o, u32 ptr, u32 len)
{
    (void)s;
#ifdef HD_HAS_HD_HEAP
    wasm_rt_memory_t * heap = w2c_app_hd0x2Eheap(&app_mod);
    if(!heap || !heap->data || (uint64_t)ptr + (uint64_t)len > heap->size) {
        pk_ui_set_text_n((int32_t)o, NULL, 0);
        return;
    }
    pk_ui_set_text_n((int32_t)o, heap->data + ptr, (size_t)len);
#else
    (void)o; (void)ptr; (void)len;
#endif
}

void HD_FN(set_text_style)(HD_STRUCT * s, u32 o, u32 rgb, u32 sz, u32 st) { (void)s; pk_ui_set_text_style((int32_t)o, (int32_t)rgb, (int32_t)sz, (int32_t)st); }
void HD_FN(set_text_align)(HD_STRUCT * s, u32 o, u32 a) { (void)s; pk_ui_set_text_align((int32_t)o, (int32_t)a); }
void HD_FN(set_long_mode)(HD_STRUCT * s, u32 o, u32 m) { (void)s; pk_ui_set_long_mode((int32_t)o, (int32_t)m); }

void HD_FN(anim_prop)(HD_STRUCT * s, u32 o, u32 p, u32 f, u32 t, u32 d) { (void)s; pk_ui_anim_prop((int32_t)o, (int32_t)p, (int32_t)f, (int32_t)t, (int32_t)d); }
void HD_FN(anim_stop)(HD_STRUCT * s, u32 o) { (void)s; pk_ui_anim_stop((int32_t)o); }

u32 HD_FN(scroller_create)(HD_STRUCT * s, f64 ext, f64 ov) { (void)s; return (u32)pk_ui_scroller_create(ext, ov); }
void HD_FN(scroller_set_max)(HD_STRUCT * s, u32 sc, f64 m) { (void)s; pk_ui_scroller_set_max((int32_t)sc, m); }
void HD_FN(scroller_begin_drag)(HD_STRUCT * s, u32 sc) { (void)s; pk_ui_scroller_begin_drag((int32_t)sc); }
void HD_FN(scroller_drag)(HD_STRUCT * s, u32 sc, f64 d) { (void)s; pk_ui_scroller_drag((int32_t)sc, d); }
void HD_FN(scroller_end_drag)(HD_STRUCT * s, u32 sc, f64 v) { (void)s; pk_ui_scroller_end_drag((int32_t)sc, v); }
void HD_FN(scroller_scroll_to)(HD_STRUCT * s, u32 sc, f64 to, f64 dur) { (void)s; pk_ui_scroller_scroll_to((int32_t)sc, to, dur); }
void HD_FN(scroller_jump_to)(HD_STRUCT * s, u32 sc, f64 to) { (void)s; pk_ui_scroller_jump_to((int32_t)sc, to); }
f64 HD_FN(scroller_step)(HD_STRUCT * s, u32 sc) { (void)s; return pk_ui_scroller_step((int32_t)sc); }
f64 HD_FN(scroller_offset)(HD_STRUCT * s, u32 sc) { (void)s; return pk_ui_scroller_offset((int32_t)sc); }
u32 HD_FN(scroller_state)(HD_STRUCT * s, u32 sc) { (void)s; return (u32)pk_ui_scroller_state((int32_t)sc); }

u32 HD_FN(viewport_width)(HD_STRUCT * s) { (void)s; return (u32)pk_ui_viewport_width(); }
u32 HD_FN(viewport_height)(HD_STRUCT * s) { (void)s; return (u32)pk_ui_viewport_height(); }
u32 HD_FN(frame_index)(HD_STRUCT * s) { (void)s; return (u32)pk_ui_frame_index(); }
u32 HD_FN(tick_ms)(HD_STRUCT * s) { (void)s; return (u32)pk_ui_tick_ms(); }
u32 HD_FN(buttons)(HD_STRUCT * s) { (void)s; return (u32)pk_ui_buttons(); }
u32 HD_FN(touch_count)(HD_STRUCT * s) { (void)s; return (u32)pk_ui_touch_count(); }
u32 HD_FN(touch_x)(HD_STRUCT * s, u32 i) { (void)s; return (u32)pk_ui_touch_x((int32_t)i); }
u32 HD_FN(touch_y)(HD_STRUCT * s, u32 i) { (void)s; return (u32)pk_ui_touch_y((int32_t)i); }
u32 HD_FN(touch_id)(HD_STRUCT * s, u32 i) { (void)s; return (u32)pk_ui_touch_id((int32_t)i); }
#endif /* HD_PKG_PREFIX */

static void on_frame(uint32_t buttons, void * user)
{
    (void)user;
    if(!app_alive || pending_frame_op == 0) return;
    frame_buttons = buttons;
    u32 op = pending_frame_op;
    pending_frame_op = 0;
#ifndef __PSP__
    if(setjmp(pk_wasm_trap_env) != 0) {
        pk_wasm_trap_armed = 0;
        app_alive = 0;
        return;
    }
    pk_wasm_trap_armed = 1;
#endif
#ifdef HD_HAS_HD_X
    wasm_rt_memory_t * x = w2c_app_hd0x2Ex(&app_mod);
    if(x && x->data && x->size >= 4) {
        memcpy(x->data, &op, 4);
    }
#else
    (void)op;
#endif
#ifdef HD_HAS_HD_WAKE
    w2c_app_hd0x2Ewake(&app_mod, 1u);
#endif
#ifdef HD_HAS_HD_POLL
    s32 status = (s32)w2c_app_hd0x2Epoll(&app_mod, 0u);
    if(status != -1) app_alive = 0;
#endif
#ifndef __PSP__
    pk_wasm_trap_armed = 0;
#endif
}

void app_main(void)
{
    pk_ui_init();
    wasm_rt_init();
    pending_frame_op = 0;
    next_op_id = 1;
    frame_buttons = 0;
    app_alive = 0;
    (void)&rt_inst;
    (void)&con_inst;
    (void)&clk_inst;
#ifndef __PSP__
    if(setjmp(pk_wasm_trap_env) != 0) {
        pk_wasm_trap_armed = 0;
        app_alive = 0;
        pk_on_frame(on_frame, NULL);
        return;
    }
    pk_wasm_trap_armed = 1;
#endif
    HD_INSTANTIATE_CALL;
#ifdef HD_HAS_HD_INIT
    w2c_app_hd0x2Einit(&app_mod);
#endif
    app_alive = 1;
#ifdef HD_HAS_HD_POLL
    s32 status = (s32)w2c_app_hd0x2Epoll(&app_mod, 0u);
    if(status != -1) app_alive = 0;
#endif
#ifndef __PSP__
    pk_wasm_trap_armed = 0;
#endif
    pk_on_frame(on_frame, NULL);
}
