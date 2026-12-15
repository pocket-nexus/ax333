// Workspace scaffolding for the C + LVGL track: FRAMEWORK_GUIDE.md, starter
// sources and package.json. The guide mirrors the PocketJS "minimal"
// scaffolding guide section by section (runtime rules, text inset, styling,
// motion, input, scroller, buttons, a11y, virtual clock, perf gate, commands)
// and maps each item to its LVGL v9.6 equivalent.

import { join } from "node:path";
import { AX333_ROOT } from "./pocket-root.ts";
import { LVGL_DIR } from "../native/lvgl/build.ts";

export function lvglFrameworkGuide(opts: { viewportWidth: number; viewportHeight: number; includeButtons?: boolean }): string {
  const w = opts.viewportWidth;
  const h = opts.viewportHeight;
  const buttonsNote = opts.includeButtons ?? true
    ? `- **Hardware Buttons (\`PK_BTN_*\`)**: \`pk_on_frame(cb, user)\` registers \`void cb(uint32_t buttons, void *user)\`, called with the held-button bitmask every 60 Hz frame. Edge-detect with \`uint32_t down = buttons & ~prev; prev = buttons;\`. Bits: \`PK_BTN_UP\`, \`PK_BTN_DOWN\`, \`PK_BTN_LEFT\`, \`PK_BTN_RIGHT\`, \`PK_BTN_CIRCLE\` (confirm/toggle), \`PK_BTN_CROSS\` (back/cancel), \`PK_BTN_SQUARE\`, \`PK_BTN_TRIANGLE\`, \`PK_BTN_LTRIGGER\`, \`PK_BTN_RTRIGGER\`, \`PK_BTN_START\`, \`PK_BTN_SELECT\`.\n`
    : "";
  return `# C + LVGL (v9.6) Guide

## Pocket LVGL Runtime Rules

- LVGL v9.6 (C11) renders into a native RGB565 framebuffer on a deterministic 60 Hz host (simulator and real Sony PSP 333MHz). Default viewport: \`${w}x${h}\` px (call \`pk_viewport_width()\` / \`pk_viewport_height()\` when supporting responsive viewports such as PSP \`480x272\`). The host owns \`lv_init()\`, the display, the touch indev and the frame loop — you implement \`void app_main(void)\`.
- Everything is an \`lv_obj_t\` (\`lv_obj_create\`, \`lv_label_create\`, \`lv_button_create\`, ...). Text MUST be rendered with \`lv_label\` (or widgets that contain labels): the rendered UI tree that verification inspects is every non-hidden object, and labels are its text nodes. Remove things from the rendered tree with \`lv_obj_set_hidden(obj, true)\` or \`lv_obj_delete(obj)\` (LVGL 9.6 deprecates \`lv_obj_add_flag\`/\`lv_obj_remove_flag\`/\`lv_obj_has_flag\` in favor of the dedicated setters/getters such as \`lv_obj_set_hidden\`, \`lv_obj_set_clickable\`, \`lv_obj_set_scrollable\`, \`lv_obj_is_hidden\`). Start custom objects from \`lv_obj_remove_style_all(obj)\` (the default theme adds padding, borders and scrollbars).
- **Label inset rule (IMPORTANT)**: give text a real left inset — put \`lv_obj_set_style_pad_left(row, 12, 0)\` on the row container (or position the label at x >= 12) so a label's own x is >= 10 and text never collides with borders or focus bars.
- Styling: local styles \`lv_obj_set_style_*(obj, value, 0)\` — \`bg_color\` + \`bg_opa\`, vertical gradients via \`bg_grad_color\` + \`bg_grad_dir = LV_GRAD_DIR_VER\`, \`radius\`, \`border_*\`, \`text_color\`, \`text_font\`, \`opa\`, \`translate_x\` / \`translate_y\`, \`transform_scale\` (256 = 1.0), or shared \`lv_style_t\` objects. Colors: \`lv_color_hex(0xRRGGBB)\`. Layout: absolute \`lv_obj_set_pos\` / \`lv_obj_set_size\`, or flex (\`lv_obj_set_flex_flow\`). Raise an object with \`lv_obj_move_foreground()\`.
- **Native smooth motion**: Use \`lv_anim_t\` (\`lv_anim_init\`, \`lv_anim_set_var\`, \`lv_anim_set_values\`, \`lv_anim_set_duration\` (**milliseconds**), \`lv_anim_set_exec_cb\`, \`lv_anim_set_path_cb(&a, lv_anim_path_ease_out)\`, \`lv_anim_start\`), \`lv_obj_fade_in/out\`, \`lv_screen_load_anim\`, and the kinetic \`pk_scroller\` (NOT instant snaps) for view transitions, list reflows, button scrolls, modals, and camera moves.
- **Input & gestures quick reference**: the pointer indev (\`pk_pointer_indev()\`) follows the first finger. Object events (\`lv_obj_add_event_cb\`): \`LV_EVENT_PRESSED\`, \`LV_EVENT_PRESSING\`, \`LV_EVENT_RELEASED\`, \`LV_EVENT_CLICKED\`, \`LV_EVENT_LONG_PRESSED\`, \`LV_EVENT_PRESS_LOST\`, \`LV_EVENT_GESTURE\`, \`LV_EVENT_SCROLL\`. Pointer: \`lv_indev_get_point(lv_indev_active(), &p)\`, last motion \`lv_indev_get_vect()\`; long-press time \`lv_indev_set_long_press_time(pk_pointer_indev(), ms)\`. Only clickable objects receive input; the topmost clickable object under the finger at the press owns the whole press (\`lv_layer_top()\` is above the active screen): it keeps receiving PRESSING/RELEASED after the finger moves away and gets CLICKED on release unless LVGL scrolling took over, LONG_PRESSED fires after the hold time even if the finger moved, and events reach parents only with \`lv_obj_set_event_bubble(obj, true)\`. Multi-touch: raw contacts via \`pk_touch_count()\` / \`pk_touch_get(i)\` (\`id, x, y\`), or LVGL pinch via \`LV_EVENT_GESTURE\` (\`lv_event_get_gesture_type(e) == LV_INDEV_GESTURE_PINCH\`, \`lv_event_get_pinch_scale(e)\`).
- **Scroller quick reference** (\`pk_scroller.h\`, the same kinetic physics as PocketJS \`createScroller\`: iOS rubber-band overscroll \`displayed = (1 - 1/(travel*0.55/extent + 1)) * extent\` capped at \`overscroll\`, fling decay, edge spring): \`pk_scroller_create(&(pk_scroller_opts_t){ .max = fn, .extent = vpH, .overscroll = 160, .on_change = fn, .user = ptr })\`; \`pk_scroller_offset()\`, \`pk_scroller_state()\`, \`pk_scroller_begin_drag()\`, \`pk_scroller_drag(s, deltaPx)\`, \`pk_scroller_end_drag(s, velocityPxPerSec)\`, \`pk_scroller_scroll_to(s, to, durMs)\`, \`pk_scroller_jump_to()\`, \`pk_scroller_scroll_by()\`, \`pk_scroller_stop()\`, \`pk_scroller_chase_to()\`, \`pk_scroller_step(s)\` (call once per frame from \`pk_on_frame\`). It only computes an offset — apply it to your content yourself. LVGL's built-in object scrolling also works, but its elastic overscroll is not this curve.
${buttonsNote}- **Gamepad-only a11y & zero modal deadlock**: Hardware buttons (\`PK_BTN_*\`) MUST operate every primary action and modal dialog (including confirming/cancelling modals without touch). Never swallow all buttons inside an open modal!
- Virtual clock: \`lv_tick\` advances exactly 1000/60 ms per frame. Use \`lv_timer_create()\` (one-shot: \`lv_timer_set_repeat_count(t, 1)\`; cancel with \`lv_timer_delete()\`) and \`lv_anim\`; NEVER wall-clock time (\`time()\`, \`clock()\`, \`gettimeofday()\`) or busy waits.
- Performance & PSP 333MHz gate: keep idle frames at 0 UI ops (UI ops = LVGL mutation calls made by your code: \`lv_obj_set_*\`, \`lv_obj_add/remove_*\`, \`lv_label_set_text*\`, object create/delete, \`lv_anim_start\`, ...), active interaction ops \`<= 25/f\`, live (non-hidden) objects \`<= 145\`, and interactive peak frames lean (\`<= 45 ms\` on the 333MHz PSP, where LVGL renders in software). For windowed lists, **reuse a fixed pool of visible row objects in place** instead of deleting and recreating all rows on view/tab switches.
- Commands: \`bun run check\`, \`bun run build\`, \`bun run sim\`.

## C + LVGL Specifics

1. **Entry** (\`src/main.c\`) — every \`.c\` file under \`src/\` is compiled (gnu11) and linked with LVGL:
\`\`\`c
#include "pocket_lvgl.h"   /* lvgl.h + pk_* platform API + pk_scroller */
#include "app.h"

void app_main(void) { app_create(lv_screen_active()); }
\`\`\`

2. **Objects, labels, events**:
\`\`\`c
lv_obj_t * row = lv_obj_create(parent);
lv_obj_remove_style_all(row);
lv_obj_set_size(row, pk_viewport_width(), 48);
lv_obj_set_style_bg_opa(row, LV_OPA_COVER, 0);
lv_obj_set_style_bg_color(row, lv_color_hex(0x0f1117), 0);
lv_obj_set_style_pad_left(row, 12, 0);
lv_obj_set_clickable(row, true);
lv_obj_add_event_cb(row, on_row_clicked, LV_EVENT_CLICKED, user_data);
lv_obj_t * title = lv_label_create(row);
lv_obj_set_style_text_color(title, lv_color_hex(0xffffff), 0);
lv_obj_set_style_text_font(title, &lv_font_montserrat_20, 0);   /* 10/12/14/16/20/24 available */
lv_label_set_text(title, "Hello");
lv_obj_align(title, LV_ALIGN_LEFT_MID, 0, 0);
\`\`\`

3. **Frame loop, buttons, scroller, timers**:
\`\`\`c
static uint32_t prev;
static void on_frame(uint32_t buttons, void * user) {
    uint32_t down = buttons & ~prev; prev = buttons;
    if(down & PK_BTN_CIRCLE) { /* ... */ }
    pk_scroller_step(scroller);
}
pk_on_frame(on_frame, NULL);
lv_timer_t * t = lv_timer_create(on_timeout, 3000, user);   /* virtual ms */
lv_timer_set_repeat_count(t, 1);
\`\`\`
- Include your own headers relative to \`src/\` (e.g. \`#include "domain/model.h"\`). Use static storage or \`lv_malloc()\` / \`malloc()\` (LVGL heap: 4 MB).
- \`bun run check\` = clang syntax/type pass (implicit declarations, incompatible pointers and missing returns are errors); \`bun run build\` = compiles and links your app with LVGL; \`bun run sim\` = boots your app in the deterministic simulator, steps frames, prints the live UI text tree, object count, idle UI ops, and rendered pixel check.
`;
}

export function lvglStarterFiles(title: string): Record<string, string> {
  return {
    "src/app.h": `#ifndef APP_H
#define APP_H

#include "pocket_lvgl.h"

void app_create(lv_obj_t * screen);

#endif
`,
    "src/app.c": `#include "app.h"

void app_create(lv_obj_t * screen)
{
    lv_obj_set_style_bg_color(screen, lv_color_hex(0x0f1117), 0);
    lv_obj_set_style_bg_opa(screen, LV_OPA_COVER, 0);
    lv_obj_t * label = lv_label_create(screen);
    lv_obj_set_style_text_color(label, lv_color_hex(0xffffff), 0);
    lv_obj_set_style_text_font(label, &lv_font_montserrat_16, 0);
    lv_label_set_text(label, "${title}");
    lv_obj_center(label);
}
`,
    "src/main.c": `#include "pocket_lvgl.h"
#include "app.h"

void app_main(void)
{
    app_create(lv_screen_active());
}
`,
  };
}

export function lvglWorkspacePackageJson(opts: { name: string; width: number; height: number }): string {
  const toolScript = join(AX333_ROOT, "lib/workspace-tool.ts");
  const flags = `--viewport=${opts.width}x${opts.height} --density=1`;
  return (
    JSON.stringify(
      {
        name: opts.name,
        private: true,
        type: "module",
        scripts: {
          check: `bun ${toolScript} check lvgl ${flags}`,
          build: `bun ${toolScript} build lvgl ${flags}`,
          sim: `bun ${toolScript} sim lvgl ${flags}`,
        },
      },
      null,
      2,
    ) + "\n"
  );
}

/** compile_flags.txt so clangd-style tooling resolves LVGL headers. */
export function lvglCompileFlags(): string {
  return [
    "-std=gnu11",
    "-DLV_CONF_INCLUDE_SIMPLE",
    `-I${join(AX333_ROOT, "native/lvgl")}`,
    `-I${join(AX333_ROOT, "native/lvgl/pk")}`,
    `-I${LVGL_DIR}`,
    "-Isrc",
    "",
  ].join("\n");
}
