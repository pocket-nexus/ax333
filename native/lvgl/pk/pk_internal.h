/* Host-side hooks shared by the simulator and PSP hosts (not for apps). */
#ifndef PK_INTERNAL_H
#define PK_INTERNAL_H

#include "pocket_lvgl.h"

#define PK_MAX_TOUCHES 4

/** Configure the viewport before app_main(). */
void pk__set_viewport(int32_t w, int32_t h);
/** Set this frame's inputs (call before pk__run_frame). */
void pk__set_input(uint32_t buttons, int n, const pk_touch_t * touches);
/** Create the pointer indev (multi-touch + gesture recognizers). */
lv_indev_t * pk__create_pointer(void);
/** Advance the virtual clock one frame, run frame hooks, read input, run LVGL. */
void pk__run_frame(void);
/** Virtual tick source for lv_tick_set_cb. */
uint32_t pk__tick_ms(void);

/* UI-op counters (incremented by the pk_ops.h call-site wrappers that are
 * force-included into app translation units). */
extern volatile uint32_t pk__ops_total;
extern volatile uint32_t pk__ops_animate;
extern volatile uint32_t pk__ops_create;
extern volatile uint32_t pk__ops_delete;
/* > 0 while LVGL's animation engine runs (exec/ready callbacks): calls made
 * there are engine work, like PocketJS's native animate(), and do not count. */
extern volatile uint32_t pk__ops_suspended;

#endif /*PK_INTERNAL_H*/
