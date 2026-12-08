/* Unified handle-based LVGL 9.6 + pk_scroller + input C API shared by both
 * the hd-lang and MoonBit tracks. Compiled with -include pk_ops.h on host so
 * every LVGL mutation counts identically to pure C + LVGL. */
#ifndef PK_UI_API_H
#define PK_UI_API_H

#include <stddef.h>
#include <stdint.h>

void pk_ui_init(void);

/* Object handles: 1 = lv_screen_active(), 2 = lv_layer_top(), >= 3 = created */
int32_t pk_ui_screen(void);
int32_t pk_ui_layer_top(void);
int32_t pk_ui_create_box(int32_t parent);
int32_t pk_ui_create_label(int32_t parent);
void pk_ui_delete_obj(int32_t obj);
void pk_ui_move_foreground(int32_t obj);
void pk_ui_move_to_index(int32_t obj, int32_t idx);
void pk_ui_set_parent(int32_t obj, int32_t parent);

/* Geometry & visibility */
void pk_ui_set_pos(int32_t obj, int32_t x, int32_t y);
void pk_ui_set_size(int32_t obj, int32_t w, int32_t h);
void pk_ui_set_hidden(int32_t obj, int32_t hidden);
void pk_ui_set_clickable(int32_t obj, int32_t clickable);
void pk_ui_set_clip_corner(int32_t obj, int32_t clip);
void pk_ui_align_center(int32_t obj);
void pk_ui_align_left_mid(int32_t obj, int32_t ox, int32_t oy);
void pk_ui_align_right_mid(int32_t obj, int32_t ox, int32_t oy);

/* Styling */
void pk_ui_set_bg_color(int32_t obj, int32_t rgb, int32_t opa);
void pk_ui_set_bg_grad(int32_t obj, int32_t rgb_from, int32_t rgb_to, int32_t dir);
void pk_ui_set_bg_grad3(int32_t obj, int32_t c0, int32_t c1, int32_t c2, int32_t dir);
void pk_ui_set_border(int32_t obj, int32_t width, int32_t rgb);
void pk_ui_set_bevel(int32_t obj, int32_t outer_rgb, int32_t inner_rgb);
void pk_ui_set_radius(int32_t obj, int32_t r);
void pk_ui_set_shadow(int32_t obj, int32_t width, int32_t ofs_y, int32_t opa);
void pk_ui_set_pad(int32_t obj, int32_t left, int32_t right, int32_t top, int32_t bottom);
void pk_ui_set_flex(int32_t obj, int32_t flow, int32_t main_align, int32_t cross_align);
void pk_ui_set_opa(int32_t obj, int32_t opa);
void pk_ui_set_translate(int32_t obj, int32_t tx, int32_t ty);
void pk_ui_set_scale(int32_t obj, int32_t scale_256);

/* Text / labels */
void pk_ui_set_text_n(int32_t obj, const uint8_t * utf8, size_t len);
void pk_ui_str_reset(void);
void pk_ui_str_push(int32_t byte_val);
void pk_ui_set_text_buf(int32_t obj);
void pk_ui_set_text_style(int32_t obj, int32_t rgb, int32_t font_size, int32_t strike);
void pk_ui_set_text_align(int32_t obj, int32_t align);
void pk_ui_set_long_mode(int32_t obj, int32_t mode);

/* Native smooth animations (prop: 0=x, 1=y, 2=tx, 3=ty, 4=opa, 5=scale, 6=w, 7=h) */
void pk_ui_anim_prop(int32_t obj, int32_t prop, int32_t from, int32_t to, int32_t dur_ms);
void pk_ui_anim_stop(int32_t obj);

/* Kinetic scroller (same rubber-band curve as PocketJS createScroller) */
int32_t pk_ui_scroller_create(double extent, double overscroll);
void pk_ui_scroller_set_max(int32_t s, double max_px);
void pk_ui_scroller_begin_drag(int32_t s);
void pk_ui_scroller_drag(int32_t s, double delta_px);
void pk_ui_scroller_end_drag(int32_t s, double vel_px_per_sec);
void pk_ui_scroller_scroll_to(int32_t s, double to, double dur_ms);
void pk_ui_scroller_jump_to(int32_t s, double to);
double pk_ui_scroller_step(int32_t s);
double pk_ui_scroller_offset(int32_t s);
int32_t pk_ui_scroller_state(int32_t s);

/* Viewport, virtual clock, buttons & raw multi-touch */
int32_t pk_ui_viewport_width(void);
int32_t pk_ui_viewport_height(void);
int32_t pk_ui_frame_index(void);
int32_t pk_ui_tick_ms(void);
int32_t pk_ui_buttons(void);
int32_t pk_ui_touch_count(void);
int32_t pk_ui_touch_x(int32_t idx);
int32_t pk_ui_touch_y(int32_t idx);
int32_t pk_ui_touch_id(int32_t idx);

#endif /* PK_UI_API_H */
