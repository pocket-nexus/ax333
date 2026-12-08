/* Shared platform state for the Pocket LVGL hosts: viewport, buttons, raw
 * multi-touch, per-frame hooks, the virtual 60 Hz clock and the pointer indev. */

#include "pk_internal.h"
#include "lvgl_private.h"
#include <string.h>

volatile uint32_t pk__ops_total;
volatile uint32_t pk__ops_animate;
volatile uint32_t pk__ops_create;
volatile uint32_t pk__ops_delete;
volatile uint32_t pk__ops_suspended;

static int32_t vp_w = 320;
static int32_t vp_h = 480;
static uint32_t cur_buttons;
static uint32_t frame_index;
static pk_touch_t cur_touches[PK_MAX_TOUCHES];
static int cur_touch_n;
static lv_indev_t * pointer;
static lv_point_t last_point;

/* Gesture-recognizer slots: one per contact id seen (ids 0..PK_MAX_TOUCHES-1). */
static lv_indev_touch_data_t slots[PK_MAX_TOUCHES];

typedef struct {
    pk_frame_cb_t cb;
    void * user;
} hook_t;
static hook_t hooks[16];
static int hook_n;

void pk__set_viewport(int32_t w, int32_t h)
{
    vp_w = w;
    vp_h = h;
}

int32_t pk_viewport_width(void) { return vp_w; }
int32_t pk_viewport_height(void) { return vp_h; }
uint32_t pk_buttons(void) { return cur_buttons; }
uint32_t pk_frame_index(void) { return frame_index; }
lv_indev_t * pk_pointer_indev(void) { return pointer; }
int pk_touch_count(void) { return cur_touch_n; }

pk_touch_t pk_touch_get(int index)
{
    pk_touch_t none = {-1, 0, 0};
    if(index < 0 || index >= cur_touch_n) return none;
    return cur_touches[index];
}

bool pk_on_frame(pk_frame_cb_t cb, void * user)
{
    if(!cb || hook_n >= (int)(sizeof(hooks) / sizeof(hooks[0]))) return false;
    hooks[hook_n].cb = cb;
    hooks[hook_n].user = user;
    hook_n++;
    return true;
}

void pk_off_frame(pk_frame_cb_t cb, void * user)
{
    for(int i = 0; i < hook_n; i++) {
        if(hooks[i].cb == cb && hooks[i].user == user) {
            memmove(&hooks[i], &hooks[i + 1], (size_t)(hook_n - i - 1) * sizeof(hook_t));
            hook_n--;
            return;
        }
    }
}

uint32_t pk__tick_ms(void)
{
    /* Exactly 1000/60 ms per frame, rounded down: 0, 16, 33, 50, 66, ... */
    return (uint32_t)(((uint64_t)frame_index * 1000u) / 60u);
}

void pk__set_input(uint32_t buttons, int n, const pk_touch_t * touches)
{
    cur_buttons = buttons;
    if(n < 0) n = 0;
    if(n > PK_MAX_TOUCHES) n = PK_MAX_TOUCHES;
    cur_touch_n = n;
    if(n > 0) memcpy(cur_touches, touches, (size_t)n * sizeof(pk_touch_t));
}

static void pointer_read_cb(lv_indev_t * indev, lv_indev_data_t * data)
{
    /* Mark every slot released, then press the slots of the live contacts. */
    for(int i = 0; i < PK_MAX_TOUCHES; i++) {
        slots[i].id = (uint8_t)i;
        slots[i].state = LV_INDEV_STATE_RELEASED;
        slots[i].timestamp = pk__tick_ms();
    }
    for(int i = 0; i < cur_touch_n; i++) {
        int id = cur_touches[i].id;
        if(id < 0 || id >= PK_MAX_TOUCHES) continue;
        slots[id].point.x = cur_touches[i].x;
        slots[id].point.y = cur_touches[i].y;
        slots[id].state = LV_INDEV_STATE_PRESSED;
    }
    lv_indev_gesture_recognizers_update(indev, slots, PK_MAX_TOUCHES);
    lv_indev_gesture_recognizers_set_data(indev, data);

    if(cur_touch_n > 0) {
        last_point.x = cur_touches[0].x;
        last_point.y = cur_touches[0].y;
        data->state = LV_INDEV_STATE_PRESSED;
    }
    else {
        data->state = LV_INDEV_STATE_RELEASED;
    }
    data->point = last_point;
    data->continue_reading = false;
}

static lv_timer_cb_t anim_timer_cb;

static void anim_timer_wrap(lv_timer_t * t)
{
    pk__ops_suspended++;
    anim_timer_cb(t);
    pk__ops_suspended--;
}

lv_indev_t * pk__create_pointer(void)
{
    /* Run LVGL's animation timer with UI-op counting suspended. */
    lv_timer_t * at = lv_anim_get_timer();
    if(at && at->timer_cb != anim_timer_wrap) {
        anim_timer_cb = at->timer_cb;
        lv_timer_set_cb(at, anim_timer_wrap);
    }

    pointer = lv_indev_create();
    lv_indev_set_type(pointer, LV_INDEV_TYPE_POINTER);
    lv_indev_set_read_cb(pointer, pointer_read_cb);
    /* Read exactly once per frame, driven by pk__run_frame(). */
    lv_indev_set_mode(pointer, LV_INDEV_MODE_EVENT);
    return pointer;
}

void pk__run_frame(void)
{
    frame_index++;
    for(int i = 0; i < hook_n; i++) {
        hooks[i].cb(cur_buttons, hooks[i].user);
    }
    if(pointer) {
        lv_indev_read(pointer);
        /* lv_indev_read() resumes the indev read timer while pressed; pause it
         * so lv_timer_handler() does not read the same frame's input again. */
        lv_timer_pause(lv_indev_get_read_timer(pointer));
    }
    lv_timer_handler();
}
