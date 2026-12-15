// Workspace scaffolding for the MoonBit + LVGL 9.6 track:
// FRAMEWORK_GUIDE.md, src/ui/ui.mbt (host WASM imports + UTF-8 string helper +
// constants), moon.mod, src/moon.pkg, starter src/main.mbt, and package.json.

import { join } from "node:path";
import { AX333_ROOT } from "./pocket-root.ts";

export const MOONBIT_MOD_SRC = `name = "ax333/app"
version = "0.1.0"
source = "src"
`;

export const MOONBIT_UI_PKG_SRC = ``;

export const MOONBIT_UI_SRC = `// Pocket LVGL 9.6 host UI bindings for MoonBit.
// Do not rename the extern import names; the native host binds module "ui" directly.

fn ffi_screen() -> Int = "ui" "screen"
fn ffi_layer_top() -> Int = "ui" "layer_top"
fn ffi_create_box(parent : Int) -> Int = "ui" "create_box"
fn ffi_create_label(parent : Int) -> Int = "ui" "create_label"
fn ffi_delete_obj(obj : Int) -> Unit = "ui" "delete_obj"
fn ffi_move_foreground(obj : Int) -> Unit = "ui" "move_foreground"
fn ffi_move_to_index(obj : Int, idx : Int) -> Unit = "ui" "move_to_index"
fn ffi_set_parent(obj : Int, parent : Int) -> Unit = "ui" "set_parent"

fn ffi_set_pos(obj : Int, x : Int, y : Int) -> Unit = "ui" "set_pos"
fn ffi_set_size(obj : Int, w : Int, h : Int) -> Unit = "ui" "set_size"
fn ffi_set_hidden(obj : Int, hidden : Int) -> Unit = "ui" "set_hidden"
fn ffi_set_clickable(obj : Int, clickable : Int) -> Unit = "ui" "set_clickable"
fn ffi_set_clip_corner(obj : Int, clip : Int) -> Unit = "ui" "set_clip_corner"
fn ffi_align_center(obj : Int) -> Unit = "ui" "align_center"
fn ffi_align_left_mid(obj : Int, ox : Int, oy : Int) -> Unit = "ui" "align_left_mid"
fn ffi_align_right_mid(obj : Int, ox : Int, oy : Int) -> Unit = "ui" "align_right_mid"

fn ffi_set_bg_color(obj : Int, rgb : Int, opa : Int) -> Unit = "ui" "set_bg_color"
fn ffi_set_bg_grad(obj : Int, rgb_from : Int, rgb_to : Int, dir : Int) -> Unit = "ui" "set_bg_grad"
fn ffi_set_bg_grad3(obj : Int, c0 : Int, c1 : Int, c2 : Int, dir : Int) -> Unit = "ui" "set_bg_grad3"
fn ffi_set_border(obj : Int, width : Int, rgb : Int) -> Unit = "ui" "set_border"
fn ffi_set_bevel(obj : Int, outer_rgb : Int, inner_rgb : Int) -> Unit = "ui" "set_bevel"
fn ffi_set_radius(obj : Int, r : Int) -> Unit = "ui" "set_radius"
fn ffi_set_shadow(obj : Int, width : Int, ofs_y : Int, opa : Int) -> Unit = "ui" "set_shadow"
fn ffi_set_pad(obj : Int, left : Int, right : Int, top : Int, bottom : Int) -> Unit = "ui" "set_pad"
fn ffi_set_flex(obj : Int, flow : Int, main_align : Int, cross_align : Int) -> Unit = "ui" "set_flex"
fn ffi_set_opa(obj : Int, opa : Int) -> Unit = "ui" "set_opa"
fn ffi_set_translate(obj : Int, tx : Int, ty : Int) -> Unit = "ui" "set_translate"
fn ffi_set_scale(obj : Int, scale_256 : Int) -> Unit = "ui" "set_scale"

fn ffi_str_reset() -> Unit = "ui" "str_reset"
fn ffi_str_push(byte_val : Int) -> Unit = "ui" "str_push"
fn ffi_set_text_buf(obj : Int) -> Unit = "ui" "set_text_buf"
fn ffi_set_text_style(obj : Int, rgb : Int, font_size : Int, strike : Int) -> Unit = "ui" "set_text_style"
fn ffi_set_text_align(obj : Int, align : Int) -> Unit = "ui" "set_text_align"
fn ffi_set_long_mode(obj : Int, mode : Int) -> Unit = "ui" "set_long_mode"

fn ffi_anim_prop(obj : Int, prop : Int, from : Int, to : Int, dur_ms : Int) -> Unit = "ui" "anim_prop"
fn ffi_anim_stop(obj : Int) -> Unit = "ui" "anim_stop"

fn ffi_scroller_create(extent : Double, overscroll : Double) -> Int = "ui" "scroller_create"
fn ffi_scroller_set_max(sc : Int, max_px : Double) -> Unit = "ui" "scroller_set_max"
fn ffi_scroller_begin_drag(sc : Int) -> Unit = "ui" "scroller_begin_drag"
fn ffi_scroller_drag(sc : Int, delta_px : Double) -> Unit = "ui" "scroller_drag"
fn ffi_scroller_end_drag(sc : Int, vel_px_per_sec : Double) -> Unit = "ui" "scroller_end_drag"
fn ffi_scroller_scroll_to(sc : Int, to : Double, dur_ms : Double) -> Unit = "ui" "scroller_scroll_to"
fn ffi_scroller_jump_to(sc : Int, to : Double) -> Unit = "ui" "scroller_jump_to"
fn ffi_scroller_step(sc : Int) -> Double = "ui" "scroller_step"
fn ffi_scroller_offset(sc : Int) -> Double = "ui" "scroller_offset"
fn ffi_scroller_state(sc : Int) -> Int = "ui" "scroller_state"

fn ffi_viewport_width() -> Int = "ui" "viewport_width"
fn ffi_viewport_height() -> Int = "ui" "viewport_height"
fn ffi_frame_index() -> Int = "ui" "frame_index"
fn ffi_tick_ms() -> Int = "ui" "tick_ms"
fn ffi_buttons() -> Int = "ui" "buttons"
fn ffi_touch_count() -> Int = "ui" "touch_count"
fn ffi_touch_x(idx : Int) -> Int = "ui" "touch_x"
fn ffi_touch_y(idx : Int) -> Int = "ui" "touch_y"
fn ffi_touch_id(idx : Int) -> Int = "ui" "touch_id"

// Public UI API wrappers
pub fn screen() -> Int { ffi_screen() }
pub fn layer_top() -> Int { ffi_layer_top() }
pub fn create_box(parent : Int) -> Int { ffi_create_box(parent) }
pub fn create_label(parent : Int) -> Int { ffi_create_label(parent) }
pub fn delete_obj(obj : Int) -> Unit { ffi_delete_obj(obj) }
pub fn move_foreground(obj : Int) -> Unit { ffi_move_foreground(obj) }
pub fn move_to_index(obj : Int, idx : Int) -> Unit { ffi_move_to_index(obj, idx) }
pub fn set_parent(obj : Int, parent : Int) -> Unit { ffi_set_parent(obj, parent) }

pub fn set_pos(obj : Int, x : Int, y : Int) -> Unit { ffi_set_pos(obj, x, y) }
pub fn set_size(obj : Int, w : Int, h : Int) -> Unit { ffi_set_size(obj, w, h) }
pub fn set_hidden(obj : Int, hidden : Bool) -> Unit { ffi_set_hidden(obj, if hidden { 1 } else { 0 }) }
pub fn set_clickable(obj : Int, clickable : Bool) -> Unit { ffi_set_clickable(obj, if clickable { 1 } else { 0 }) }
pub fn set_clip_corner(obj : Int, clip : Bool) -> Unit { ffi_set_clip_corner(obj, if clip { 1 } else { 0 }) }
pub fn align_center(obj : Int) -> Unit { ffi_align_center(obj) }
pub fn align_left_mid(obj : Int, ox : Int, oy : Int) -> Unit { ffi_align_left_mid(obj, ox, oy) }
pub fn align_right_mid(obj : Int, ox : Int, oy : Int) -> Unit { ffi_align_right_mid(obj, ox, oy) }

pub fn set_bg_color(obj : Int, rgb : Int, opa : Int) -> Unit { ffi_set_bg_color(obj, rgb, opa) }
pub fn set_bg_grad(obj : Int, rgb_from : Int, rgb_to : Int, dir : Int) -> Unit { ffi_set_bg_grad(obj, rgb_from, rgb_to, dir) }
pub fn set_bg_grad3(obj : Int, c0 : Int, c1 : Int, c2 : Int, dir : Int) -> Unit { ffi_set_bg_grad3(obj, c0, c1, c2, dir) }
pub fn set_border(obj : Int, width : Int, rgb : Int) -> Unit { ffi_set_border(obj, width, rgb) }
pub fn set_bevel(obj : Int, outer_rgb : Int, inner_rgb : Int) -> Unit { ffi_set_bevel(obj, outer_rgb, inner_rgb) }
pub fn set_radius(obj : Int, r : Int) -> Unit { ffi_set_radius(obj, r) }
pub fn set_shadow(obj : Int, width : Int, ofs_y : Int, opa : Int) -> Unit { ffi_set_shadow(obj, width, ofs_y, opa) }
pub fn set_pad(obj : Int, left : Int, right : Int, top : Int, bottom : Int) -> Unit { ffi_set_pad(obj, left, right, top, bottom) }
pub fn set_flex(obj : Int, flow : Int, main_align : Int, cross_align : Int) -> Unit { ffi_set_flex(obj, flow, main_align, cross_align) }
pub fn set_opa(obj : Int, opa : Int) -> Unit { ffi_set_opa(obj, opa) }
pub fn set_translate(obj : Int, tx : Int, ty : Int) -> Unit { ffi_set_translate(obj, tx, ty) }
pub fn set_scale(obj : Int, scale_256 : Int) -> Unit { ffi_set_scale(obj, scale_256) }

pub fn set_text(obj : Int, text : String) -> Unit {
  ffi_str_reset()
  for ch in text {
    let cp = ch.to_int()
    if cp < 0x80 {
      ffi_str_push(cp)
    } else if cp < 0x800 {
      ffi_str_push(0xC0 | (cp >> 6))
      ffi_str_push(0x80 | (cp & 0x3F))
    } else if cp < 0x10000 {
      ffi_str_push(0xE0 | (cp >> 12))
      ffi_str_push(0x80 | ((cp >> 6) & 0x3F))
      ffi_str_push(0x80 | (cp & 0x3F))
    } else {
      ffi_str_push(0xF0 | (cp >> 18))
      ffi_str_push(0x80 | ((cp >> 12) & 0x3F))
      ffi_str_push(0x80 | ((cp >> 6) & 0x3F))
      ffi_str_push(0x80 | (cp & 0x3F))
    }
  }
  ffi_set_text_buf(obj)
}

pub fn set_text_style(obj : Int, rgb : Int, font_size : Int, strike : Bool) -> Unit {
  ffi_set_text_style(obj, rgb, font_size, if strike { 1 } else { 0 })
}
pub fn set_text_align(obj : Int, align : Int) -> Unit { ffi_set_text_align(obj, align) }
pub fn set_long_mode(obj : Int, mode : Int) -> Unit { ffi_set_long_mode(obj, mode) }

pub fn anim_prop(obj : Int, prop : Int, from : Int, to : Int, dur_ms : Int) -> Unit {
  ffi_anim_prop(obj, prop, from, to, dur_ms)
}
pub fn anim_stop(obj : Int) -> Unit { ffi_anim_stop(obj) }

pub fn scroller_create(extent : Double, overscroll : Double) -> Int { ffi_scroller_create(extent, overscroll) }
pub fn scroller_set_max(sc : Int, max_px : Double) -> Unit { ffi_scroller_set_max(sc, max_px) }
pub fn scroller_begin_drag(sc : Int) -> Unit { ffi_scroller_begin_drag(sc) }
pub fn scroller_drag(sc : Int, delta_px : Double) -> Unit { ffi_scroller_drag(sc, delta_px) }
pub fn scroller_end_drag(sc : Int, vel_px_per_sec : Double) -> Unit { ffi_scroller_end_drag(sc, vel_px_per_sec) }
pub fn scroller_scroll_to(sc : Int, to : Double, dur_ms : Double) -> Unit { ffi_scroller_scroll_to(sc, to, dur_ms) }
pub fn scroller_jump_to(sc : Int, to : Double) -> Unit { ffi_scroller_jump_to(sc, to) }
pub fn scroller_step(sc : Int) -> Double { ffi_scroller_step(sc) }
pub fn scroller_offset(sc : Int) -> Double { ffi_scroller_offset(sc) }
pub fn scroller_state(sc : Int) -> Int { ffi_scroller_state(sc) }

pub fn viewport_width() -> Int { ffi_viewport_width() }
pub fn viewport_height() -> Int { ffi_viewport_height() }
pub fn frame_index() -> Int { ffi_frame_index() }
pub fn tick_ms() -> Int { ffi_tick_ms() }
pub fn buttons() -> Int { ffi_buttons() }
pub fn touch_count() -> Int { ffi_touch_count() }
pub fn touch_x(idx : Int) -> Int { ffi_touch_x(idx) }
pub fn touch_y(idx : Int) -> Int { ffi_touch_y(idx) }
pub fn touch_id(idx : Int) -> Int { ffi_touch_id(idx) }

// Hardware button bitmasks (PSP / PocketJS standard)
pub const PK_BTN_SELECT : Int = 1
pub const PK_BTN_START : Int = 8
pub const PK_BTN_UP : Int = 16
pub const PK_BTN_RIGHT : Int = 32
pub const PK_BTN_DOWN : Int = 64
pub const PK_BTN_LEFT : Int = 128
pub const PK_BTN_LTRIGGER : Int = 256
pub const PK_BTN_RTRIGGER : Int = 512
pub const PK_BTN_TRIANGLE : Int = 4096
pub const PK_BTN_CIRCLE : Int = 8192
pub const PK_BTN_CROSS : Int = 16384
pub const PK_BTN_SQUARE : Int = 32768

// Gradient directions
pub const GRAD_NONE : Int = 0
pub const GRAD_VER : Int = 1
pub const GRAD_HOR : Int = 2

// Text alignment
pub const ALIGN_LEFT : Int = 0
pub const ALIGN_CENTER : Int = 1
pub const ALIGN_RIGHT : Int = 2

// Label long modes
pub const LONG_WRAP : Int = 0
pub const LONG_DOTS : Int = 1
pub const LONG_CLIP : Int = 2

// Flex layout constants
pub const FLEX_NONE : Int = 0
pub const FLEX_ROW : Int = 1
pub const FLEX_COLUMN : Int = 2
pub const FLEX_START : Int = 0
pub const FLEX_CENTER : Int = 1
pub const FLEX_END : Int = 2
pub const FLEX_SPACE_BETWEEN : Int = 3

// Native animation properties
pub const ANIM_X : Int = 0
pub const ANIM_Y : Int = 1
pub const ANIM_TX : Int = 2
pub const ANIM_TY : Int = 3
pub const ANIM_OPA : Int = 4
pub const ANIM_SCALE : Int = 5
pub const ANIM_W : Int = 6
pub const ANIM_H : Int = 7

// Scroller states
pub const SCROLLER_IDLE : Int = 0
pub const SCROLLER_DRAGGING : Int = 1
pub const SCROLLER_DECELERATING : Int = 2
pub const SCROLLER_SPRINGING : Int = 3
pub const SCROLLER_ANIMATING : Int = 4

pub(all) struct Rect {
  x : Int
  y : Int
  w : Int
  h : Int
}

pub fn hit_rect(px : Int, py : Int, r : Rect) -> Bool {
  px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h
}

pub fn hit_box(px : Int, py : Int, x : Int, y : Int, w : Int, h : Int) -> Bool {
  px >= x && px < x + w && py >= y && py < y + h
}
`;

export function moonbitMainPkgSrc(hasDomain = true): string {
  const imports = hasDomain
    ? `  "ax333/app/ui",\n  "ax333/app/domain",\n`
    : `  "ax333/app/ui",\n`;
  return `import {
${imports}}

pkgtype(kind: "foreign_library")
`;
}

export function moonbitStarterFiles(title: string, hasDomain = true): Record<string, string> {
  return {
    "moon.mod": MOONBIT_MOD_SRC,
    "src/moon.pkg": moonbitMainPkgSrc(hasDomain),
    "src/ui/moon.pkg": MOONBIT_UI_PKG_SRC,
    "src/ui/ui.mbt": MOONBIT_UI_SRC,
    "src/main.mbt": `#export_name("app_init")
pub fn app_init() -> Unit {
  let scr = @ui.screen()
  @ui.set_bg_color(scr, 0x0f1117, 255)
  let lbl = @ui.create_label(scr)
  @ui.set_text_style(lbl, 0xffffff, 16, false)
  @ui.set_text(lbl, "${title}")
  @ui.align_center(lbl)
}

#export_name("app_frame")
pub fn app_frame(_buttons : Int) -> Unit {
  ()
}
`,
  };
}

export function moonbitFrameworkGuide(opts: { viewportWidth: number; viewportHeight: number; includeButtons?: boolean }): string {
  const w = opts.viewportWidth;
  const h = opts.viewportHeight;
  const buttonsNote =
    opts.includeButtons ?? true
      ? `- **Hardware Buttons (\`PK_BTN_*\`)**: \`app_frame(buttons : Int)\` is called every 60 Hz frame with the held-button bitmask. Edge-detect with \`let down = buttons & (prev_buttons.val.lnot()); prev_buttons.val = buttons\`. Constants in \`@ui\`: \`@ui.PK_BTN_UP\`, \`@ui.PK_BTN_DOWN\`, \`@ui.PK_BTN_LEFT\`, \`@ui.PK_BTN_RIGHT\`, \`@ui.PK_BTN_CIRCLE\` (confirm/toggle), \`@ui.PK_BTN_CROSS\` (back/cancel), \`@ui.PK_BTN_SQUARE\`, \`@ui.PK_BTN_TRIANGLE\`, \`@ui.PK_BTN_LTRIGGER\`, \`@ui.PK_BTN_RTRIGGER\`, \`@ui.PK_BTN_START\`, \`@ui.PK_BTN_SELECT\`.\n`
      : "";
  return `# MoonBit + LVGL (v9.6) Guide

## Pocket LVGL Runtime Rules

- Your MoonBit program compiles to WebAssembly (\`moon build --target wasm --release\`) and runs natively on LVGL v9.6 (RGB565 framebuffer) on a deterministic 60 Hz host (both simulator and real Sony PSP 333MHz). Default viewport: \`${w}x${h}\` px (call \`@ui.viewport_width()\` / \`@ui.viewport_height()\` to support responsive viewports such as PSP \`480x272\`).
- Your root package (\`src/\`, with \`pkgtype(kind: "foreign_library")\`) MUST export two functions via \`#export_name\`:
  - \`#export_name("app_init") pub fn app_init() -> Unit\` — called once at boot to construct the initial UI tree and initialize state.
  - \`#export_name("app_frame") pub fn app_frame(buttons : Int) -> Unit\` — called once per 60 Hz frame with the held-button bitmask.
- Every UI node is an \`Int\` handle (\`@ui.screen()\` = 1, \`@ui.layer_top()\` = 2, \`@ui.create_box(parent)\`, \`@ui.create_label(parent)\`). Text MUST be rendered with \`@ui.create_label\` + \`@ui.set_text\`: verification inspects every non-hidden object and its labels. Hide elements with \`@ui.set_hidden(obj, true)\` (show with \`false\`) or destroy them with \`@ui.delete_obj(obj)\`.
- **Label inset rule (IMPORTANT)**: give text a real left inset — put \`@ui.set_pad(row, 12, 0, 0, 0)\` on the row container (or position the label at \`x >= 12\`) so a label's own \`x >= 10\` and text never collides with borders or focus bars.
- **Styling**: \`@ui.set_bg_color(obj, 0xRRGGBB, 0..255)\`, 2-stop gradient \`@ui.set_bg_grad(obj, from, to, @ui.GRAD_VER | @ui.GRAD_HOR)\`, 3-stop gradient \`@ui.set_bg_grad3(obj, c0, c1, c2, @ui.GRAD_VER | @ui.GRAD_HOR)\`, \`@ui.set_border(obj, width, rgb)\`, Win98 2-layer bevel \`@ui.set_bevel(obj, outer_rgb, inner_rgb)\`, \`@ui.set_radius(obj, r)\`, \`@ui.set_shadow(obj, width, ofs_y, opa)\`, \`@ui.set_pad(obj, l, r, t, b)\`, \`@ui.set_flex(obj, flow, main, cross)\`, \`@ui.set_opa(obj, opa)\`, \`@ui.set_translate(obj, tx, ty)\`, \`@ui.set_scale(obj, scale_256)\` (256 = 1.0), \`@ui.set_clip_corner(obj, bool)\`, \`@ui.move_foreground(obj)\`, \`@ui.move_to_index(obj, idx)\`, \`@ui.set_parent(obj, parent)\`.
- **Text styling**: \`@ui.set_text(lbl, s)\`, \`@ui.set_text_style(lbl, rgb, font_size, strike)\` (fonts \`10/12/14/16/20/24\`, \`strike : Bool\`), \`@ui.set_text_align(lbl, @ui.ALIGN_LEFT|ALIGN_CENTER|ALIGN_RIGHT)\`, \`@ui.set_long_mode(lbl, @ui.LONG_WRAP|LONG_DOTS|LONG_CLIP)\`, \`@ui.align_center(lbl)\`, \`@ui.align_left_mid(lbl, ox, oy)\`, \`@ui.align_right_mid(lbl, ox, oy)\`.
- **Native smooth motion**: Use \`@ui.anim_prop(obj, prop, from, to, dur_ms)\` (\`@ui.ANIM_X\`, \`ANIM_Y\`, \`ANIM_TX\`, \`ANIM_TY\`, \`ANIM_OPA\`, \`ANIM_SCALE\`, \`ANIM_W\`, \`ANIM_H\`; stop with \`@ui.anim_stop(obj)\`) and the kinetic \`@ui.scroller_*\` API (NOT instant snaps) for view transitions, list reflows, button scrolls, modals, and camera moves.
- **Touch & multi-touch input**: Inside \`app_frame\`, read raw touch contacts with \`@ui.touch_count()\`, \`@ui.touch_x(i)\`, \`@ui.touch_y(i)\`, \`@ui.touch_id(i)\`. Track \`was_down\`, \`start_x/y\`, \`last_x/y\`, \`press_start_ms\` (from \`@ui.tick_ms()\`) in your state struct to distinguish taps, drags, swipes, long-presses (>= 380 ms), double-taps, and 2-finger pinch gestures cleanly. Use \`@ui.hit_box(px, py, x, y, w, h)\` / \`@ui.hit_rect(px, py, rect)\` (respecting z-order: check open modals/overlays before underlying panes).
- **Kinetic scroller** (same iOS rubber-band physics as PocketJS \`createScroller\`): \`let sc = @ui.scroller_create(extent, overscroll)\`, \`@ui.scroller_set_max(sc, max_px)\`, \`@ui.scroller_begin_drag(sc)\`, \`@ui.scroller_drag(sc, delta_px)\`, \`@ui.scroller_end_drag(sc, vel_px_per_sec)\`, \`@ui.scroller_scroll_to(sc, to, dur_ms)\`, \`@ui.scroller_jump_to(sc, to)\`, \`let off = @ui.scroller_step(sc)\`, \`@ui.scroller_offset(sc)\`, \`@ui.scroller_state(sc)\` (\`@ui.SCROLLER_IDLE=0\`, \`DRAGGING=1\`, \`DECELERATING=2\`, \`SPRINGING=3\`, \`ANIMATING=4\`). Only step/apply when \`@ui.scroller_state(sc) != @ui.SCROLLER_IDLE\` so idle frames emit 0 UI ops!
${buttonsNote}- **Gamepad-only a11y & zero modal deadlock**: Hardware buttons (\`@ui.PK_BTN_*\`) MUST operate every primary action and modal dialog (including confirming/cancelling modals without touch). Never swallow all buttons inside an open modal!
- **Virtual clock**: \`@ui.tick_ms()\` advances deterministically by ~16.67 ms (1000/60 ms) per frame, and \`@ui.frame_index()\` increments by 1 each frame. Drive all timers, undo toasts, long-presses, and domain async transports using \`@ui.tick_ms()\` — NEVER wall-clock time.
- **Performance & PSP 333MHz gate (CRITICAL)**:
  - Keep **idle frames at 0 UI ops**! Only call \`@ui.set_*\` / \`@ui.create_*\` / \`@ui.delete_*\` when state actually changes (or a scroller/drag/stream is actively moving). Never re-apply all styles or text every frame in \`app_frame\`!
  - Active interaction ops \`<= 25/f\`, live (non-hidden) objects \`<= 145\`, and PSP 333MHz peak frame time \`<= 45 ms\` (avg \`<= 16.67 ms\`).
  - For windowed lists, **reuse a fixed pool of visible row objects in place** instead of deleting and recreating rows on scroll or tab switch.
- Commands: \`bun run check\`, \`bun run build\`, \`bun run sim\`.

## MoonBit v1.0 Quick Reference

1. **Package Layout**:
   - \`moon.mod\` sets \`source = "src"\`. All \`.mbt\` files directly in \`src/\` belong to the root package (they share top-level functions/types automatically without importing each other).
   - \`src/moon.pkg\` imports \`"ax333/app/ui"\` (accessed as \`@ui.foo\`) and \`"ax333/app/domain"\` (accessed as \`@domain.foo\`), and sets \`pkgtype(kind: "foreign_library")\`.
2. **Bindings, State & Types**:
   - Local bindings: \`let x = 10\` (immutable), \`let mut y = 0\` (mutable).
   - Top-level mutable state: \`let state : Ref[AppState?] = Ref(None)\` or \`let mut prev_btns : Int = 0\`.
   - Structs are reference types on the heap: \`priv struct Foo { mut x : Int; name : String }\` (use \`priv struct\` for file-local structs or \`pub(all) struct\` for public structs). Only mark fields \`mut\` if you actually mutate them (unused \`mut\` is a compile error in MoonBit v1.0!).
   - Enums: \`#derive(Eq) priv enum Mode { Select; Hand; Link }\`.
   - Numbers: \`Int\` and \`Double\`. Explicit conversions: \`x.to_double()\`, \`d.to_int()\`, \`x.to_string()\`. Bitwise ops: \`&\`, \`|\`, \`^\`, \`x.lnot()\`, \`<<\`, \`>>\`.
3. **Collections & Strings**:
   - \`Array[T]\`: \`let xs : Array[Int] = []\`, \`xs.push(1)\`, \`xs.pop()\`, \`xs.remove(idx)\` (returns removed element), \`xs.clear()\`, \`xs.length()\`, \`xs[i]\`, \`xs[i] = v\`.
   - \`Map[K, V]\`: \`let m : Map[String, Int] = {}\`, \`m["k"] = 1\`, \`m.get("k")\` -> \`Int?\` (\`Some(v)\` / \`None\`), \`m.remove("k")\`, \`m.contains("k")\`.
   - Strings: concatenation \`a + b\`, interpolation \`"Count: \\{n}"\`, \`s.contains(sub)\`, \`s.has_prefix(p)\`, \`s.length()\`, \`s.to_lower()\`, \`s.to_upper()\`.
4. **Control Flow**:
   - \`if cond { ... } else if cond2 { ... } else { ... }\` (also expressions).
   - \`match x { Some(v) => ..., None => ... }\`.
   - Loops: \`for i = 0; i < n; i = i + 1 { ... }\`, \`for item in arr { ... }\`, \`for i, item in arr { ... }\`, \`while cond { ... }\`.
   - Use \`ignore(expr)\` or \`let _ = expr\` when discarding a non-Unit return value (like \`arr.remove(i)\`).
5. **Diagnostics**: \`bun run check\` runs \`moon check --target wasm\` (fast typecheck); \`bun run build\` compiles MoonBit -> WASM -> wasm2c -> native LVGL; \`bun run sim\` boots in the deterministic simulator and prints live node count, idle UI ops/frame, pixel coverage, and visible texts.
`;
}

export function moonbitWorkspacePackageJson(opts: { name: string; width: number; height: number }): string {
  const toolScript = join(AX333_ROOT, "lib/workspace-tool.ts");
  const flags = `--viewport=${opts.width}x${opts.height} --density=1`;
  return (
    JSON.stringify(
      {
        name: opts.name,
        private: true,
        type: "module",
        scripts: {
          check: `bun ${toolScript} check moonbit ${flags}`,
          build: `bun ${toolScript} build moonbit ${flags}`,
          sim: `bun ${toolScript} sim moonbit ${flags}`,
        },
      },
      null,
      2,
    ) + "\n"
  );
}
