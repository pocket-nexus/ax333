/* Pocket LVGL platform layer (AX333 C + LVGL track).
 *
 * The host (deterministic simulator or Sony PSP) owns lv_init(), the display,
 * the touch pointer indev, the 60 Hz virtual clock and the frame loop. Your app
 * implements `void app_main(void)` and builds its UI with plain LVGL v9 APIs.
 *
 * Frame order (every 60 Hz frame):
 *   1. pk_on_frame() callbacks run with the held-button bitmask
 *   2. the pointer indev is read (LVGL input events: PRESSED/PRESSING/RELEASED/
 *      CLICKED/LONG_PRESSED/GESTURE, multi-touch pinch via LV_EVENT_GESTURE)
 *   3. lv_timer_handler(): LVGL timers, animations, layout, rendering
 *
 * The clock is VIRTUAL: lv_tick advances exactly 1000/60 ms per frame. Use
 * lv_timer / lv_anim for all timing; never read wall-clock time. */

#ifndef POCKET_LVGL_H
#define POCKET_LVGL_H

#include "lvgl.h"
#include <stdbool.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/** Implemented by the app (src/main.c). Called once after LVGL, the display
 *  and the pointer indev are ready. Build the initial UI here. */
void app_main(void);

/* ---- Viewport ---------------------------------------------------------- */

/** Logical viewport width in px (320 portrait in the simulator, 480 on PSP). */
int32_t pk_viewport_width(void);
/** Logical viewport height in px (480 portrait in the simulator, 272 on PSP). */
int32_t pk_viewport_height(void);

/* ---- Hardware buttons (Sony PSP bit layout) ------------------------------ */

#define PK_BTN_SELECT   0x0001u
#define PK_BTN_START    0x0008u
#define PK_BTN_UP       0x0010u
#define PK_BTN_RIGHT    0x0020u
#define PK_BTN_DOWN     0x0040u
#define PK_BTN_LEFT     0x0080u
#define PK_BTN_LTRIGGER 0x0100u
#define PK_BTN_RTRIGGER 0x0200u
#define PK_BTN_TRIANGLE 0x1000u
#define PK_BTN_CIRCLE   0x2000u
#define PK_BTN_CROSS    0x4000u
#define PK_BTN_SQUARE   0x8000u

typedef void (*pk_frame_cb_t)(uint32_t buttons, void * user);

/** Register a callback that runs once per 60 Hz frame (step 1 above) with the
 *  currently held buttons. Edge-detect with `down = buttons & ~prev`.
 *  Returns false when the callback table (16 entries) is full. */
bool pk_on_frame(pk_frame_cb_t cb, void * user);
/** Remove a callback registered with pk_on_frame(). */
void pk_off_frame(pk_frame_cb_t cb, void * user);
/** Held-button bitmask for the current frame. */
uint32_t pk_buttons(void);
/** Number of frames stepped since boot. */
uint32_t pk_frame_index(void);

/* ---- Touch -------------------------------------------------------------- */

/** LVGL's pointer indev. It follows the FIRST active contact; while two
 *  fingers are down LVGL's gesture recognizer reports pinch through
 *  LV_EVENT_GESTURE (lv_event_get_gesture_type() == LV_INDEV_GESTURE_PINCH,
 *  lv_event_get_pinch_scale(), lv_event_get_gesture_state()). */
lv_indev_t * pk_pointer_indev(void);

typedef struct {
    int32_t id; /**< stable contact id while the finger stays down */
    int32_t x;  /**< screen x (logical px) */
    int32_t y;  /**< screen y (logical px) */
} pk_touch_t;

/** Number of fingers currently down (0..4). */
int pk_touch_count(void);
/** Raw contact `index` (0 <= index < pk_touch_count()), in arrival order. */
pk_touch_t pk_touch_get(int index);

#ifdef __cplusplus
}
#endif

#include "pk_scroller.h"

#endif /*POCKET_LVGL_H*/
