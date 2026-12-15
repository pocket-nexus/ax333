// AFFiNE Edgeless prompts for the MoonBit + LVGL track, derived mechanically from
// tasks/affine/prompts.ts: every behavioral, visual and numeric requirement is
// kept verbatim; only PocketJS/TypeScript API names are mapped to MoonBit + LVGL.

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
      throw new Error(`affine prompts-moonbit ${label}: expected ${count} match(es) for ${JSON.stringify(from)}, found ${n}`);
    }
    out = out.split(from).join(to);
  }
  return out.replace(/\bBTN\.([A-Z]+)/g, "@ui.PK_BTN_$1");
}

const SYSTEM_MAPS: Mapping[] = [
  [
    "3. Implement all interactive canvas state (camera, viewport culling, selection, drag, live connectors, marquee, frame parenting, undo/redo) idiomatically using THIS workspace's framework (do NOT import react-dom or browser DOM elements!).",
    "3. Implement all interactive canvas state (camera, viewport culling, selection, drag, live connectors, marquee, frame parenting, undo/redo) idiomatically in MoonBit + LVGL (`src/main.mbt` exporting `app_init` / `app_frame`, using `@ui.*` and `@domain.*`) for THIS workspace (legacy-affine/* is reference only: no JavaScript, no react-dom, no browser DOM!).",
  ],
  ["0 idle HostOps, lean drag HostOps", "0 idle UI ops, lean drag UI ops"],
];

const PHASE1_MAPS: Mapping[] = [
  ["using this workspace's target framework!", "using MoonBit + LVGL (this workspace's target stack: `src/main.mbt`, `@ui.*`, `@domain.*`)!"],
  ["- `src/domain/edgeless-metrics.ts`", "- `src/domain/metrics.mbt`"],
  [
    "- `src/domain/edgeless-model.ts` (pure seed data types ONLY: light Aqua `NODE_COLORS`, `LiveData`, `seedEdgelessScene`, `cloneScene`, `formatZoomPercent`)",
    "- `src/domain/scene.mbt` (pure seed data types ONLY: light Aqua `@domain.node_color_preset` / `@domain.node_colors`, `@domain.seed_edgeless_scene`, `@domain.clone_scene`, `@domain.format_zoom_percent`)",
  ],
  [
    "- `src/domain/theme.ts` — **Mac OS X Aqua** studio visual tokens (`AQUA_CANVAS`: pure static PocketJS Tailwind class strings for light drafting surface, brushed-metal floating HUD/dock, glossy blue/silver capsules, and shadowed frames/cards — zero PocketUI runtime components!).",
    "- `src/domain/theme.mbt` — **Mac OS X Aqua** studio visual style helpers (`@domain.style_root`, `@domain.style_frame`, `@domain.style_frame_header`, `@domain.style_card`, `@domain.style_card_selected`, `@domain.style_title_pill`, `@domain.style_hud_bar`, `@domain.style_dock_bar`, `@domain.style_minimap`, `@domain.style_minimap_viewport`, `@domain.style_pill_blue`, `@domain.style_pill_glass`, `@domain.AQUA_CONNECTOR_COLOR`, etc. — call `@domain.style_pill_blue(obj)` for light drafting surface, brushed-metal floating HUD/dock, glossy blue/silver capsules, and shadowed frames/cards — no extra widget libraries!).",
  ],
  [
    "Note: `src/domain/edgeless-model.ts` provides ONLY pure seed data — **YOU must implement all spatial math & reactive canvas state in your framework**:",
    "Note: `src/domain/scene.mbt` provides ONLY pure seed data — **YOU must implement all spatial math & reactive canvas state in MoonBit (`app_init` / `app_frame`)**:",
  ],
  [
    "using `AQUA_CANVAS` from `src/domain/theme.ts` (`#eef2f7` crisp light studio canvas, brushed-metal floating title pill / inspector / tool dock with glossy Aqua capsules, crisp white frames, and pastel shadowed sticky cards). Do NOT fall back to dark-mode Tailwind classes!",
    "using the `@domain.style_*` helpers from `src/domain/theme.mbt` (`0xeef2f7` crisp light studio canvas, brushed-metal floating title pill / inspector / tool dock with glossy Aqua capsules, crisp white frames, and pastel shadowed sticky cards). Do NOT fall back to a dark theme!",
  ],
  ["idle frames emit 0 HostOps!", "idle frames emit 0 UI ops!"],
  ["Initialize scene from `seedEdgelessScene()`", "Initialize scene from `@domain.seed_edgeless_scene()`"],
  [
    "use `AQUA_CANVAS.frame` (`flex-col`, crisp white card with shadow) at projected screen rect `((f.x - cx)*zoom, (f.y - cy)*zoom, f.w*zoom, f.h*zoom)` with a 2px top `frame.border` accent bar and brushed-metal header (`AQUA_CANVAS.frameHeader`, `FRAME_HEADER_H = 22`)",
    "use `@domain.style_frame` (crisp white card with shadow) at projected screen rect `((f.x - cx)*zoom, (f.y - cy)*zoom, f.w*zoom, f.h*zoom)` with a 2px top `frame.border` accent bar and brushed-metal header (`@domain.style_frame_header`, `@domain.FRAME_HEADER_H = 22`)",
  ],
  [
    "render them with `AQUA_CANVAS.connectorColor` / `AQUA_CANVAS.connectorHighlight`!",
    "render each segment as a 2px-thick `@ui.create_box` bar colored with `@domain.AQUA_CONNECTOR_COLOR` / `@domain.AQUA_CONNECTOR_HIGHLIGHT`!",
  ],
  [
    "use `AQUA_CANVAS.card` / `cardSelected` (`flex-col`) at projected screen rect styled with `NODE_COLORS[node.colorIndex]` (`bg`, top 3px `accent` stripe, `titleClass` dark bold text, and compact `tagBg` + `tagTextClass` pill",
    "use `@domain.style_card` / `@domain.style_card_selected` at projected screen rect styled with `@domain.node_color_preset(node.color_index)` (`bg`, top 3px `accent` stripe, `title_color` 10px text, and compact `tag_bg` + `tag_text_color` pill",
  ],
  ["`TITLE_PILL_RECT`", "`@domain.title_pill_rect`"],
  ["`UNDO_BTN_RECT`", "`@domain.undo_btn_rect`"],
  ["`REDO_BTN_RECT`", "`@domain.redo_btn_rect`"],
  ["`MINIMAP_RECT`", "`@domain.minimap_rect`"],
  ["(`AQUA_CANVAS.titlePill`)", "(`@domain.style_title_pill`)"],
  ["(`AQUA_CANVAS.minimap`)", "(`@domain.style_minimap`)"],
  ["(`AQUA_CANVAS.minimapViewport`)", "(`@domain.style_minimap_viewport`)"],
  ["(`DOCK_RECT`, high `zIndex`)", "(`@domain.dock_rect`, topmost on `@ui.layer_top()` or raised via `@ui.move_foreground`)"],
  ["`TOOL_SELECT_RECT`", "`@domain.tool_select_rect`"],
  ["`TOOL_HAND_RECT`", "`@domain.tool_hand_rect`"],
  ["`TOOL_NOTE_RECT`", "`@domain.tool_note_rect`"],
  ["`TOOL_LINK_RECT`", "`@domain.tool_link_rect`"],
  ["`ZOOM_OUT_RECT`", "`@domain.zoom_out_rect`"],
  ["`ZOOM_LABEL_RECT`", "`@domain.zoom_label_rect`"],
  ["`ZOOM_IN_RECT`", "`@domain.zoom_in_rect`"],
  ["`FIT_BTN_RECT`", "`@domain.fit_btn_rect`"],
  ["displays `formatZoomPercent(cam.zoom)`", "displays `@domain.format_zoom_percent(cam.zoom)`"],
  [
    "(unrestricted 2D pan — omit `axis` on `createGesture`!)",
    "(unrestricted 2D pointer drag via `@ui.touch_count()` / `@ui.touch_x(0)` / `@ui.touch_y(0)`)",
  ],
  ["(mounted ONLY when `selectedIds.length > 0`, high `zIndex`):", "(visible ONLY when selection is non-empty, topmost):"],
  ["`INSP_COLOR_RECT`", "`@domain.insp_color_rect`"],
  ["`colorIndex = (colorIndex + 1) % NODE_COLORS.length`", "`color_index = (color_index + 1) % @domain.NODE_COLOR_COUNT`"],
  ["(sorted by ascending `zOrder`)", "(sorted by ascending `z_order`)"],
  ["`INSP_DUP_RECT`", "`@domain.insp_dup_rect`"],
  ["`INSP_DEL_RECT`", "`@domain.insp_del_rect`"],
  ["Keep **idle frames at 0 HostOps**, active drag/pan HostOps `<= 25/f`", "Keep **idle frames at 0 UI ops**, active drag/pan UI ops `<= 25/f`"],
];

const PHASE2_MAPS: Mapping[] = [
  ["Check `src/domain/edgeless-metrics.ts`", "Check `src/domain/metrics.mbt`"],
  ["`TOOL_FRAME_RECT`", "`@domain.tool_frame_rect`", 3],
  ["`INSP_LOCK_RECT`", "`@domain.insp_lock_rect`", 3],
  ["whose `frameId === frame.id`", "whose `frame_id == frame.id`"],
];

const PHASE3_MAPS: Mapping[] = [
  ["strict HostOps / PSP 333MHz budgets!", "strict UI-op / PSP 333MHz budgets!"],
  ["Check `src/domain/edgeless-metrics.ts`", "Check `src/domain/metrics.mbt`"],
  ["`INSP_ALIGN_RECT`", "`@domain.insp_align_rect`", 3],
  ["`INSP_FRONT_RECT`", "`@domain.insp_front_rect`", 3],
  ["update `node.frameId = frame ? frame.id : null`!", "update `node.frame_id` to `frame.id` (or `\"\"` if outside)!"],
  ["clears `frameId = null`.", "clears `frame_id` to `\"\"`."],
  ["`zOrder = maxZOrder + 1`", "`z_order = max_z_order + 1`"],
  ["(hide the guide on release so idle frames emit 0 HostOps!).", "(hide the guide on release so idle frames emit 0 UI ops!)."],
  [
    "Register a high-priority gesture on `MINIMAP_RECT` (`x: 396, y: 6, w: 76, h: 44`):",
    "Handle touch press/drag on `@domain.minimap_rect` (`x: 396, y: 6, w: 76, h: 44`) before canvas hit-testing:",
  ],
  ["idle frames emit **0 HostOps**!).", "idle frames emit **0 UI ops**!)."],
  ["In `onFrame(buttons)` / `useFrame(buttons)`", "In `app_frame(buttons : Int)`"],
  ["(`BTN`)", "(`@ui.PK_BTN_*`)"],
  ["**0 idle HostOps**, **active drag HostOps <= 25/f**", "**0 idle UI ops**, **active drag UI ops <= 25/f**"],
];

export const MOONBIT_AFFINE_SYSTEM_PROMPT = apply(AFFINE_SYSTEM_PROMPT, SYSTEM_MAPS, "system");
export const MOONBIT_AFFINE_PHASE1_PROMPT = apply(AFFINE_PHASE1_PROMPT, PHASE1_MAPS, "phase1");
export const MOONBIT_AFFINE_PHASE2_PROMPT = apply(AFFINE_PHASE2_PROMPT, PHASE2_MAPS, "phase2");
export const MOONBIT_AFFINE_PHASE3_PROMPT = apply(AFFINE_PHASE3_PROMPT, PHASE3_MAPS, "phase3");

if (import.meta.main) {
  console.log(
    MOONBIT_AFFINE_SYSTEM_PROMPT,
    "\n=====\n",
    MOONBIT_AFFINE_PHASE1_PROMPT,
    "\n=====\n",
    MOONBIT_AFFINE_PHASE2_PROMPT,
    "\n=====\n",
    MOONBIT_AFFINE_PHASE3_PROMPT,
  );
}
