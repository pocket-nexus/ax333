// Workspace scaffolding for the hd-lang + LVGL 9.6 track:
// FRAMEWORK_GUIDE.md, src/ui.hd (@host trait Ui + constants), hd.toml,
// starter src/main.hd, and package.json.

import { join } from "node:path";
import { AX333_ROOT } from "./pocket-root.ts";

export const HD_UI_SRC = `# Pocket LVGL 9.6 host UI capability for hd-lang.
# Do not rename the trait or its method signatures; the native host binds them directly.

@host
pub trait Ui:
    # Yield until the next 60 Hz frame and return the held-button bitmask (PK_BTN_*).
    fn next_frame!(&self) -> i32

    # Objects (handles: 1 = active screen, 2 = top overlay layer, >= 3 = created)
    fn screen(&self) -> i32
    fn layer_top(&self) -> i32
    fn create_box(&self, parent: i32) -> i32
    fn create_label(&self, parent: i32) -> i32
    fn delete_obj(&self, obj: i32) -> void
    fn move_foreground(&self, obj: i32) -> void
    fn move_to_index(&self, obj: i32, idx: i32) -> void
    fn set_parent(&self, obj: i32, parent: i32) -> void

    # Geometry & visibility
    fn set_pos(&self, obj: i32, x: i32, y: i32) -> void
    fn set_size(&self, obj: i32, w: i32, h: i32) -> void
    fn set_hidden(&self, obj: i32, hidden: i32) -> void
    fn set_clickable(&self, obj: i32, clickable: i32) -> void
    fn set_clip_corner(&self, obj: i32, clip: i32) -> void
    fn align_center(&self, obj: i32) -> void
    fn align_left_mid(&self, obj: i32, ox: i32, oy: i32) -> void
    fn align_right_mid(&self, obj: i32, ox: i32, oy: i32) -> void

    # Styling (rgb = 0xRRGGBB, opa = 0..255)
    fn set_bg_color(&self, obj: i32, rgb: i32, opa: i32) -> void
    fn set_bg_grad(&self, obj: i32, rgb_from: i32, rgb_to: i32, dir: i32) -> void
    fn set_bg_grad3(&self, obj: i32, c0: i32, c1: i32, c2: i32, dir: i32) -> void
    fn set_border(&self, obj: i32, width: i32, rgb: i32) -> void
    fn set_bevel(&self, obj: i32, outer_rgb: i32, inner_rgb: i32) -> void
    fn set_radius(&self, obj: i32, r: i32) -> void
    fn set_shadow(&self, obj: i32, width: i32, ofs_y: i32, opa: i32) -> void
    fn set_pad(&self, obj: i32, left: i32, right: i32, top: i32, bottom: i32) -> void
    fn set_flex(&self, obj: i32, flow: i32, main_align: i32, cross_align: i32) -> void
    fn set_opa(&self, obj: i32, opa: i32) -> void
    fn set_translate(&self, obj: i32, tx: i32, ty: i32) -> void
    fn set_scale(&self, obj: i32, scale_256: i32) -> void

    # Text / labels (font_size: 10, 12, 14, 16, 20, 24; strike: 0 or 1)
    fn set_text(&self, obj: i32, text: string) -> void
    fn set_text_style(&self, obj: i32, rgb: i32, font_size: i32, strike: i32) -> void
    fn set_text_align(&self, obj: i32, align: i32) -> void
    fn set_long_mode(&self, obj: i32, mode: i32) -> void

    # Native LVGL smooth animations (prop: ANIM_X..ANIM_H)
    fn anim_prop(&self, obj: i32, prop: i32, from: i32, to: i32, dur_ms: i32) -> void
    fn anim_stop(&self, obj: i32) -> void

    # Kinetic rubber-band scroller (same iOS physics curve as PocketJS createScroller)
    fn scroller_create(&self, extent: f64, overscroll: f64) -> i32
    fn scroller_set_max(&self, sc: i32, max_px: f64) -> void
    fn scroller_begin_drag(&self, sc: i32) -> void
    fn scroller_drag(&self, sc: i32, delta_px: f64) -> void
    fn scroller_end_drag(&self, sc: i32, vel_px_per_sec: f64) -> void
    fn scroller_scroll_to(&self, sc: i32, to: f64, dur_ms: f64) -> void
    fn scroller_jump_to(&self, sc: i32, to: f64) -> void
    fn scroller_step(&self, sc: i32) -> f64
    fn scroller_offset(&self, sc: i32) -> f64
    fn scroller_state(&self, sc: i32) -> i32

    # Viewport, virtual clock, hardware buttons & raw multi-touch contacts
    fn viewport_width(&self) -> i32
    fn viewport_height(&self) -> i32
    fn frame_index(&self) -> i32
    fn tick_ms(&self) -> i32
    fn buttons(&self) -> i32
    fn touch_count(&self) -> i32
    fn touch_x(&self, idx: i32) -> i32
    fn touch_y(&self, idx: i32) -> i32
    fn touch_id(&self, idx: i32) -> i32

# Hardware button bitmasks (PSP / PocketJS standard)
pub let PK_BTN_SELECT: i32 = 1
pub let PK_BTN_START: i32 = 8
pub let PK_BTN_UP: i32 = 16
pub let PK_BTN_RIGHT: i32 = 32
pub let PK_BTN_DOWN: i32 = 64
pub let PK_BTN_LEFT: i32 = 128
pub let PK_BTN_LTRIGGER: i32 = 256
pub let PK_BTN_RTRIGGER: i32 = 512
pub let PK_BTN_TRIANGLE: i32 = 4096
pub let PK_BTN_CIRCLE: i32 = 8192
pub let PK_BTN_CROSS: i32 = 16384
pub let PK_BTN_SQUARE: i32 = 32768

# Gradient directions
pub let GRAD_NONE: i32 = 0
pub let GRAD_VER: i32 = 1
pub let GRAD_HOR: i32 = 2

# Text alignment
pub let ALIGN_LEFT: i32 = 0
pub let ALIGN_CENTER: i32 = 1
pub let ALIGN_RIGHT: i32 = 2

# Label long modes
pub let LONG_WRAP: i32 = 0
pub let LONG_DOTS: i32 = 1
pub let LONG_CLIP: i32 = 2

# Flex layout constants
pub let FLEX_NONE: i32 = 0
pub let FLEX_ROW: i32 = 1
pub let FLEX_COLUMN: i32 = 2
pub let FLEX_START: i32 = 0
pub let FLEX_CENTER: i32 = 1
pub let FLEX_END: i32 = 2
pub let FLEX_SPACE_BETWEEN: i32 = 3

# Native animation properties
pub let ANIM_X: i32 = 0
pub let ANIM_Y: i32 = 1
pub let ANIM_TX: i32 = 2
pub let ANIM_TY: i32 = 3
pub let ANIM_OPA: i32 = 4
pub let ANIM_SCALE: i32 = 5
pub let ANIM_W: i32 = 6
pub let ANIM_H: i32 = 7

# Scroller states
pub let SCROLLER_IDLE: i32 = 0
pub let SCROLLER_DRAGGING: i32 = 1
pub let SCROLLER_DECELERATING: i32 = 2
pub let SCROLLER_SPRINGING: i32 = 3
pub let SCROLLER_ANIMATING: i32 = 4

pub struct Rect:
    pub x: i32
    pub y: i32
    pub w: i32
    pub h: i32

pub fn hit_rect(px: i32, py: i32, r: Rect) -> bool:
    px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h

pub fn hit_box(px: i32, py: i32, x: i32, y: i32, w: i32, h: i32) -> bool:
    px >= x && px < x + w && py >= y && py < y + h
`;

export function hdManifest(pkgName = "app"): string {
  return `[package]
name = "${pkgName}"

[host]
"ui.Ui" = { c = "hd_ui", js = "providers/ui.mjs" }

[capabilities]
"pkg.ui.Ui" = true
`;
}

export function hdStarterFiles(title: string): Record<string, string> {
  return {
    "hd.toml": hdManifest("app"),
    "src/ui.hd": HD_UI_SRC,
    "src/main.hd": `use pkg.ui.{Ui}

pub fn main!() -> void $ Ui:
    ui := $.use(Ui)
    scr := ui.screen()
    ui.set_bg_color(scr, 0x0f1117, 255)
    lbl := ui.create_label(scr)
    ui.set_text_style(lbl, 0xffffff, 16, 0)
    ui.set_text(lbl, "${title}")
    ui.align_center(lbl)

    while true:
        _buttons := ui.next_frame!()
`,
  };
}

export function hdFrameworkGuide(opts: { viewportWidth: number; viewportHeight: number; includeButtons?: boolean }): string {
  const w = opts.viewportWidth;
  const h = opts.viewportHeight;
  const buttonsNote =
    opts.includeButtons ?? true
      ? `- **Hardware Buttons (\`PK_BTN_*\`)**: \`buttons := ui.next_frame!()\` yields once per 60 Hz frame and returns the held-button bitmask. Edge-detect with \`down := buttons & ~prev_buttons; prev_buttons = buttons\`. Bits in \`pkg.ui\`: \`PK_BTN_UP\`, \`PK_BTN_DOWN\`, \`PK_BTN_LEFT\`, \`PK_BTN_RIGHT\`, \`PK_BTN_CIRCLE\` (confirm/toggle), \`PK_BTN_CROSS\` (back/cancel), \`PK_BTN_SQUARE\`, \`PK_BTN_TRIANGLE\`, \`PK_BTN_LTRIGGER\`, \`PK_BTN_RTRIGGER\`, \`PK_BTN_START\`, \`PK_BTN_SELECT\`.\n`
      : "";
  return `# hd-lang + LVGL (v9.6) Guide

## Pocket LVGL Runtime Rules

- Your hd-lang program compiles to WebAssembly and runs natively on LVGL v9.6 (RGB565 framebuffer) on a deterministic 60 Hz host (both simulator and real Sony PSP 333MHz). Default viewport: \`${w}x${h}\` px (call \`ui.viewport_width()\` / \`ui.viewport_height()\` to support responsive viewports such as PSP \`480x272\`).
- The entry point is \`pub fn main!() -> void $ Ui:\`. Obtain the UI host capability via \`ui := $.use(Ui)\`, construct your UI tree, and drive your 60 Hz event loop with \`while true: buttons := ui.next_frame!()\`.
- Every UI node is an \`i32\` handle (\`ui.screen()\` = 1, \`ui.layer_top()\` = 2, \`ui.create_box(parent)\`, \`ui.create_label(parent)\`). Text MUST be rendered with \`create_label\` + \`set_text\`: verification inspects every non-hidden object and its labels. Hide elements with \`ui.set_hidden(obj, 1)\` (show with \`0\`) or destroy them with \`ui.delete_obj(obj)\`.
- **Label inset rule (IMPORTANT)**: give text a real left inset — put \`ui.set_pad(row, 12, 0, 0, 0)\` on the row container (or position the label at \`x >= 12\`) so a label's own \`x >= 10\` and text never collides with borders or focus bars.
- **Styling**: \`set_bg_color(obj, 0xRRGGBB, 0..255)\`, 2-stop gradient \`set_bg_grad(obj, from, to, GRAD_VER | GRAD_HOR)\`, 3-stop gradient \`set_bg_grad3(obj, c0, c1, c2, GRAD_VER | GRAD_HOR)\`, \`set_border(obj, width, rgb)\`, Win98 2-layer bevel \`set_bevel(obj, outer_rgb, inner_rgb)\`, \`set_radius(obj, r)\`, \`set_shadow(obj, width, ofs_y, opa)\`, \`set_pad(obj, l, r, t, b)\`, \`set_flex(obj, flow, main, cross)\`, \`set_opa(obj, opa)\`, \`set_translate(obj, tx, ty)\`, \`set_scale(obj, scale_256)\` (256 = 1.0), \`set_clip_corner(obj, 0|1)\`, \`move_foreground(obj)\`, \`move_to_index(obj, idx)\`, \`set_parent(obj, parent)\`.
- **Text styling**: \`set_text(lbl, s)\`, \`set_text_style(lbl, rgb, font_size, strike)\` (fonts \`10/12/14/16/20/24\`, \`strike = 0|1\`), \`set_text_align(lbl, ALIGN_LEFT|ALIGN_CENTER|ALIGN_RIGHT)\`, \`set_long_mode(lbl, LONG_WRAP|LONG_DOTS|LONG_CLIP)\`, \`align_center(lbl)\`, \`align_left_mid(lbl, ox, oy)\`, \`align_right_mid(lbl, ox, oy)\`.
- **Native smooth motion**: Use \`ui.anim_prop(obj, prop, from, to, dur_ms)\` (\`ANIM_X\`, \`ANIM_Y\`, \`ANIM_TX\`, \`ANIM_TY\`, \`ANIM_OPA\`, \`ANIM_SCALE\`, \`ANIM_W\`, \`ANIM_H\`; stop with \`ui.anim_stop(obj)\`) and the kinetic \`scroller_*\` API (NOT instant snaps) for view transitions, list reflows, button scrolls, modals, and camera moves.
- **Touch & multi-touch input**: On every frame after \`next_frame!()\`, read raw touch contacts with \`ui.touch_count()\`, \`ui.touch_x(i)\`, \`ui.touch_y(i)\`, \`ui.touch_id(i)\`. Track \`was_down\`, \`start_x/y\`, \`last_x/y\`, \`press_start_ms\` (from \`ui.tick_ms()\`) in your own state struct to distinguish taps, drags, swipes, long-presses (>= 380 ms), double-taps, and 2-finger pinch gestures cleanly. Use \`hit_box(px, py, x, y, w, h)\` / \`hit_rect(px, py, rect)\` from \`pkg.ui\` (respecting z-order: check open modals/overlays before underlying panes).
- **Kinetic scroller** (same iOS rubber-band physics as PocketJS \`createScroller\`): \`sc := ui.scroller_create(extent, overscroll)\`, \`ui.scroller_set_max(sc, max_px)\`, \`ui.scroller_begin_drag(sc)\`, \`ui.scroller_drag(sc, delta_px)\`, \`ui.scroller_end_drag(sc, vel_px_per_sec)\`, \`ui.scroller_scroll_to(sc, to, dur_ms)\`, \`ui.scroller_jump_to(sc, to)\`, \`off := ui.scroller_step(sc)\`, \`ui.scroller_offset(sc)\`, \`ui.scroller_state(sc)\` (\`SCROLLER_IDLE=0\`, \`DRAGGING=1\`, \`DECELERATING=2\`, \`SPRINGING=3\`, \`ANIMATING=4\`). Only step/apply when \`scroller_state(sc) != SCROLLER_IDLE\` so idle frames emit 0 UI ops!
${buttonsNote}- **Gamepad-only a11y & zero modal deadlock**: Hardware buttons (\`PK_BTN_*\`) MUST operate every primary action and modal dialog (including confirming/cancelling modals without touch). Never swallow all buttons inside an open modal!
- **Virtual clock**: \`ui.tick_ms()\` advances deterministically by ~16.67 ms (1000/60 ms) per frame, and \`ui.frame_index()\` increments by 1 each frame. Drive all timers, undo toasts, long-presses, and domain async transports using \`ui.tick_ms()\` — NEVER wall-clock time.
- **Performance & PSP 333MHz gate (CRITICAL)**:
  - Keep **idle frames at 0 UI ops**! Only call \`ui.set_*\` / \`ui.create_*\` / \`ui.delete_*\` when state actually changes (or a scroller/drag/stream is actively moving). Never re-apply all styles or text every frame in your \`while true:\` loop!
  - Active interaction ops \`<= 25/f\`, live (non-hidden) objects \`<= 145\`, and PSP 333MHz peak frame time \`<= 45 ms\` (avg \`<= 16.67 ms\`).
  - For windowed lists, **reuse a fixed pool of visible row objects in place** instead of deleting and recreating rows on scroll or tab switch.
- Commands: \`bun run check\`, \`bun run build\`, \`bun run sim\`.

## hd-lang v0.0.11 Quick Reference

1. **Syntax & Blocks**: Indentation-based (4 spaces), blocks open with \`:\`, comments start with \`#\`, empty block is \`pass\`. No semicolons.
2. **Bindings & Mutability**:
   - \`x := expr\` — immutable binding.
   - \`let x: i32 = 0\` — reassignable local variable (\`x = x + 1\`).
   - \`let mut items: List[Item] = []\` / \`let mut st = State { ... }\` — required to mutate fields or call \`&mut self\` methods (\`items.push(...)\`, \`st.field = ...\`).
   - Structs and Lists are **value types** (copied on \`b := a\`). Pass \`&T\` to borrow read-only or \`&mut T\` to mutate in place (\`update(&mut st)\`).
3. **Numbers & Conversions (IMPORTANT)**:
   - Plain integer literal \`0\` defaults to \`usize\` if unconstrained; annotate \`let i: i32 = 0\` or use \`+0\` for \`i32\`.
   - Conversions are explicit calls: \`i32(x)\`, \`usize(x)\`, \`f64(x)\`, \`u32(x)\`. No implicit casts.
   - Indexing \`List[T]\` takes \`usize\`: \`items[usize(idx)]\`. \`items.len()\` returns \`usize\`.
   - Bitwise ops: \`&\`, \`|\`, \`^\`, \`~\` (bitwise NOT), \`<<\`, \`>>\`. Boolean ops: \`&&\`, \`||\`, \`!\`.
4. **Collections & Strings**:
   - \`let mut xs: List[i32] = [1, 2, 3]\` -> \`xs.push(4)\`, \`xs.pop()\`, \`xs.remove(idx)\`, \`xs.insert(idx, v)\`, \`xs.clear()\`, \`xs.len()\`, \`xs.is_empty()\`.
   - \`let mut m: Map[string, i32] = {}\` -> \`m["k"] = 1\`, \`m.get("k").unwrap_or(0)\`, \`m.remove("k")\`, \`m.contains_key("k")\`.
   - String interpolation: \`"Item $name (\${count})"\`. Concatenation: \`a + b\`. Methods: \`.len()\`, \`.contains(t)\`, \`.starts_with(t)\`, \`.lower()\`, \`.upper()\`, \`.trim()\`, \`.replace(a, b)\`, \`.slice(start, end)\`.
5. **Control Flow & Types**:
   - \`if cond:\` / \`else if cond:\` / \`else:\` (also usable as expressions: \`v := if ok: 1 else: 0\`).
   - \`while cond:\`, \`for x in list:\`, \`for i in 0..n:\` (\`0..n\` is \`usize\` if \`n\` is \`usize\`).
   - \`struct Foo:\` (fields with optional defaults); \`@derive(Eq)\` on \`enum Bar:\` to compare with \`==\`; exhaustive \`match x:\` with \`.Variant => ...\` and \`_ => ...\`.
   - \`T?\` is \`Option[T]\`: \`.Some(v)\`, \`.None\`, \`.unwrap_or(default)\`.
6. **Modules & Effects**:
   - Files under \`src/\` are modules: \`use pkg.ui.{Ui, PK_BTN_CIRCLE, ...}\`, \`use pkg.domain.{...}\`.
   - Any function calling \`ui\` methods declares \`$ Ui\` after its return type: \`fn render(st: &mut AppState) -> void $ Ui:\` and grabs \`ui := $.use(Ui)\`.
   - Only functions that call \`next_frame!()\` need \`!\` in their name (\`pub fn main!() -> void $ Ui:\`).
   - Do NOT declare mutable module-level globals — hold all app state in a \`let mut state = ...\` struct inside \`main!\` and pass \`&mut state\` to helper functions.
`;
}

export function hdWorkspacePackageJson(opts: { name: string; width: number; height: number }): string {
  const toolScript = join(AX333_ROOT, "lib/workspace-tool.ts");
  const flags = `--viewport=${opts.width}x${opts.height} --density=1`;
  return (
    JSON.stringify(
      {
        name: opts.name,
        private: true,
        type: "module",
        scripts: {
          check: `bun ${toolScript} check hd ${flags}`,
          build: `bun ${toolScript} build hd ${flags}`,
          sim: `bun ${toolScript} sim hd ${flags}`,
        },
      },
      null,
      2,
    ) + "\n"
  );
}
