// AFFiNE Edgeless prompts for the hd-lang + LVGL track, derived mechanically from
// tasks/affine/prompts.ts: every behavioral, visual and numeric requirement is
// kept verbatim; only PocketJS/TypeScript API names are mapped to hd-lang + LVGL.

import {
  AFFINE_PHASE1_PROMPT,
  AFFINE_PHASE2_PROMPT,
  AFFINE_PHASE3_PROMPT,
  AFFINE_SYSTEM_PROMPT,
} from "./prompts.ts";

type Mapping = readonly [from: string, to: string, count?: number];

function apply(src: string, maps: readonly Mapping[], label: string): string {
  let out = src;
  for (const [from, to, count = 1] of maps) {
    const n = out.split(from).length - 1;
    if (n !== count) {
      throw new Error(`affine prompts-hd ${label}: expected ${count} match(es) for ${JSON.stringify(from)}, found ${n}`);
    }
    out = out.split(from).join(to);
  }
  return out.replace(/\bBTN\.([A-Z]+)/g, "PK_BTN_$1");
}

const SYSTEM_MAPS: Mapping[] = [
  [
    "3. Implement all interactive canvas state (camera, viewport culling, selection, drag, live connectors, marquee, frame parenting, undo/redo) idiomatically using THIS workspace's framework (do NOT import react-dom or browser DOM elements!).",
    "3. Implement all interactive canvas state (camera, viewport culling, selection, drag, live connectors, marquee, frame parenting, undo/redo) idiomatically in hd-lang + LVGL (`src/main.hd`, `src/ui.hd`, `src/domain/*.hd`) for THIS workspace (legacy-affine/* is reference only: no JavaScript, no react-dom, no browser DOM!).",
  ],
  ["0 idle HostOps, lean drag HostOps", "0 idle UI ops, lean drag UI ops"],
];

const PHASE1_MAPS: Mapping[] = [
  ["using this workspace's target framework!", "using hd-lang + LVGL (this workspace's target stack: `src/main.hd`, `src/ui.hd`, `src/domain/*.hd`)!"],
  ["- `src/domain/edgeless-metrics.ts`", "- `src/domain/metrics.hd`"],
  [
    "- `src/domain/edgeless-model.ts` (pure seed data types ONLY: light Aqua `NODE_COLORS`, `LiveData`, `seedEdgelessScene`, `cloneScene`, `formatZoomPercent`)",
    "- `src/domain/scene.hd` (pure seed data types ONLY: light Aqua `node_color_preset` / `node_colors`, `seed_edgeless_scene`, `clone_scene`, `format_zoom_percent`)",
  ],
  [
    "- `src/domain/theme.ts` — **Mac OS X Aqua** studio visual tokens (`AQUA_CANVAS`: pure static PocketJS Tailwind class strings for light drafting surface, brushed-metal floating HUD/dock, glossy blue/silver capsules, and shadowed frames/cards — zero PocketUI runtime components!).",
    "- `src/domain/theme.hd` — **Mac OS X Aqua** studio visual style helpers (`style_root`, `style_frame`, `style_frame_header`, `style_card`, `style_card_selected`, `style_title_pill`, `style_hud_bar`, `style_dock_bar`, `style_minimap`, `style_minimap_viewport`, `style_pill_blue`, `style_pill_glass`, `AQUA_CONNECTOR_COLOR`, etc. taking `$ Ui` — call `style_pill_blue(obj)` for light drafting surface, brushed-metal floating HUD/dock, glossy blue/silver capsules, and shadowed frames/cards — no extra widget libraries!).",
  ],
  [
    "Note: `src/domain/edgeless-model.ts` provides ONLY pure seed data — **YOU must implement all spatial math & reactive canvas state in your framework**:",
    "Note: `src/domain/scene.hd` provides ONLY pure seed data — **YOU must implement all spatial math & reactive canvas state in hd-lang**:",
  ],
  [
    "using `AQUA_CANVAS` from `src/domain/theme.ts` (`#eef2f7` crisp light studio canvas, brushed-metal floating title pill / inspector / tool dock with glossy Aqua capsules, crisp white frames, and pastel shadowed sticky cards). Do NOT fall back to dark-mode Tailwind classes!",
    "using the `style_*` helpers from `src/domain/theme.hd` (`0xeef2f7` crisp light studio canvas, brushed-metal floating title pill / inspector / tool dock with glossy Aqua capsules, crisp white frames, and pastel shadowed sticky cards). Do NOT fall back to a dark theme!",
  ],
  ["idle frames emit 0 HostOps!", "idle frames emit 0 UI ops!"],
  ["Initialize scene from `seedEdgelessScene()`", "Initialize scene from `seed_edgeless_scene()`"],
  [
    "use `AQUA_CANVAS.frame` (`flex-col`, crisp white card with shadow) at projected screen rect `((f.x - cx)*zoom, (f.y - cy)*zoom, f.w*zoom, f.h*zoom)` with a 2px top `frame.border` accent bar and brushed-metal header (`AQUA_CANVAS.frameHeader`, `FRAME_HEADER_H = 22`)",
    "use `style_frame` (crisp white card with shadow) at projected screen rect `((f.x - cx)*zoom, (f.y - cy)*zoom, f.w*zoom, f.h*zoom)` with a 2px top `frame.border` accent bar and brushed-metal header (`style_frame_header`, `FRAME_HEADER_H = 22`)",
  ],
  [
    "render them with `AQUA_CANVAS.connectorColor` / `AQUA_CANVAS.connectorHighlight`!",
    "render each segment as a 2px-thick `ui.create_box` bar colored with `AQUA_CONNECTOR_COLOR` / `AQUA_CONNECTOR_HIGHLIGHT`!",
  ],
  [
    "use `AQUA_CANVAS.card` / `cardSelected` (`flex-col`) at projected screen rect styled with `NODE_COLORS[node.colorIndex]` (`bg`, top 3px `accent` stripe, `titleClass` dark bold text, and compact `tagBg` + `tagTextClass` pill",
    "use `style_card` / `style_card_selected` at projected screen rect styled with `node_color_preset(node.color_index)` (`bg`, top 3px `accent` stripe, `title_color` 10px text, and compact `tag_bg` + `tag_text_color` pill",
  ],
  ["(`AQUA_CANVAS.titlePill`)", "(`style_title_pill`)"],
  ["(`AQUA_CANVAS.minimap`)", "(`style_minimap`)"],
  ["(`AQUA_CANVAS.minimapViewport`)", "(`style_minimap_viewport`)"],
  ["(`DOCK_RECT`, high `zIndex`)", "(`DOCK_RECT`, topmost on `ui.layer_top()` or raised via `ui.move_foreground`)"],
  ["displays `formatZoomPercent(cam.zoom)`", "displays `format_zoom_percent(cam.zoom)`"],
  [
    "(unrestricted 2D pan — omit `axis` on `createGesture`!)",
    "(unrestricted 2D pointer drag via `ui.touch_count()` / `ui.touch_x(0)` / `ui.touch_y(0)`)",
  ],
  ["(mounted ONLY when `selectedIds.length > 0`, high `zIndex`):", "(visible ONLY when selection is non-empty, topmost):"],
  ["`colorIndex = (colorIndex + 1) % NODE_COLORS.length`", "`color_index = (color_index + 1) % NODE_COLOR_COUNT`"],
  ["(sorted by ascending `zOrder`)", "(sorted by ascending `z_order`)"],
  ["Keep **idle frames at 0 HostOps**, active drag/pan HostOps `<= 25/f`", "Keep **idle frames at 0 UI ops**, active drag/pan UI ops `<= 25/f`"],
];

const PHASE2_MAPS: Mapping[] = [
  ["Check `src/domain/edgeless-metrics.ts`", "Check `src/domain/metrics.hd`"],
  ["whose `frameId === frame.id`", "whose `frame_id == frame.id`"],
];

const PHASE3_MAPS: Mapping[] = [
  ["strict HostOps / PSP 333MHz budgets!", "strict UI-op / PSP 333MHz budgets!"],
  ["Check `src/domain/edgeless-metrics.ts`", "Check `src/domain/metrics.hd`"],
  ["update `node.frameId = frame ? frame.id : null`!", "update `node.frame_id` to `frame.id` (or `\"\"` if outside)!"],
  ["clears `frameId = null`.", "clears `frame_id` to `\"\"`."],
  ["`zOrder = maxZOrder + 1`", "`z_order = max_z_order + 1`"],
  ["(hide the guide on release so idle frames emit 0 HostOps!).", "(hide the guide on release so idle frames emit 0 UI ops!)."],
  [
    "Register a high-priority gesture on `MINIMAP_RECT` (`x: 396, y: 6, w: 76, h: 44`):",
    "Handle touch press/drag on `MINIMAP_RECT` (`x: 396, y: 6, w: 76, h: 44`) before canvas hit-testing:",
  ],
  ["idle frames emit **0 HostOps**!).", "idle frames emit **0 UI ops**!)."],
  ["In `onFrame(buttons)` / `useFrame(buttons)`", "In your `while true: buttons := ui.next_frame!()` loop"],
  ["(`BTN`)", "(`PK_BTN_*`)"],
  ["**0 idle HostOps**, **active drag HostOps <= 25/f**", "**0 idle UI ops**, **active drag UI ops <= 25/f**"],
];

export const HD_AFFINE_SYSTEM_PROMPT = apply(AFFINE_SYSTEM_PROMPT, SYSTEM_MAPS, "system");
export const HD_AFFINE_PHASE1_PROMPT = apply(AFFINE_PHASE1_PROMPT, PHASE1_MAPS, "phase1");
export const HD_AFFINE_PHASE2_PROMPT = apply(AFFINE_PHASE2_PROMPT, PHASE2_MAPS, "phase2");
export const HD_AFFINE_PHASE3_PROMPT = apply(AFFINE_PHASE3_PROMPT, PHASE3_MAPS, "phase3");

if (import.meta.main) {
  console.log(
    HD_AFFINE_SYSTEM_PROMPT,
    "\n=====\n",
    HD_AFFINE_PHASE1_PROMPT,
    "\n=====\n",
    HD_AFFINE_PHASE2_PROMPT,
    "\n=====\n",
    HD_AFFINE_PHASE3_PROMPT,
  );
}
