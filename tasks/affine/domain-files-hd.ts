// hd-lang v0.0.11 ports of the AFFiNE Edgeless shared domain modules:
//   - src/domain/mod.hd     (re-exports metrics, scene, theme)
//   - src/domain/metrics.hd (exact 480x272 geometry constants & rects)
//   - src/domain/scene.hd   (pure seed scene data types, 3 frames, 16 sticky cards,
//                            4 connectors, 5 light Aqua node color presets)
//   - src/domain/theme.hd   (Mac OS X Aqua studio style helpers over `$ Ui`)

export const AFFINE_DOMAIN_MOD_HD = `pub use pkg.domain.{metrics, scene, theme}
`;

export const AFFINE_METRICS_HD = `# Shared geometry constants for AFFiNE Edgeless Infinite Canvas (480x272).
use pkg.ui.{Rect, hit_rect}

pub let SCREEN_W: i32 = 480
pub let SCREEN_H: i32 = 272

# Top-left compact HUD (y: 6..26)
pub let TITLE_PILL_RECT: Rect = Rect { x: 8, y: 6, w: 152, h: 20 }
pub let UNDO_BTN_RECT: Rect = Rect { x: 164, y: 6, w: 44, h: 20 }
pub let REDO_BTN_RECT: Rect = Rect { x: 212, y: 6, w: 44, h: 20 }

# Top-right Minimap HUD (non-overlapping with initial cards)
pub let MINIMAP_RECT: Rect = Rect { x: 396, y: 6, w: 76, h: 44 }

# Floating Selection Inspector Bar (visible ONLY when selection is non-empty)
pub let INSP_BAR_RECT: Rect = Rect { x: 84, y: 210, w: 344, h: 26 }
pub let INSP_COLOR_RECT: Rect = Rect { x: 88, y: 212, w: 56, h: 22 }
pub let INSP_DUP_RECT: Rect = Rect { x: 148, y: 212, w: 48, h: 22 }
pub let INSP_ALIGN_RECT: Rect = Rect { x: 200, y: 212, w: 54, h: 22 }
pub let INSP_LOCK_RECT: Rect = Rect { x: 258, y: 212, w: 54, h: 22 }
pub let INSP_DEL_RECT: Rect = Rect { x: 316, y: 212, w: 52, h: 22 }
pub let INSP_FRONT_RECT: Rect = Rect { x: 372, y: 212, w: 52, h: 22 }

# Bottom Floating AFFiNE Edgeless Tool Dock (always visible, topmost)
pub let DOCK_RECT: Rect = Rect { x: 10, y: 240, w: 460, h: 28 }
pub let TOOL_SELECT_RECT: Rect = Rect { x: 14, y: 242, w: 56, h: 24 }
pub let TOOL_HAND_RECT: Rect = Rect { x: 74, y: 242, w: 50, h: 24 }
pub let TOOL_NOTE_RECT: Rect = Rect { x: 128, y: 242, w: 56, h: 24 }
pub let TOOL_LINK_RECT: Rect = Rect { x: 188, y: 242, w: 50, h: 24 }
pub let TOOL_FRAME_RECT: Rect = Rect { x: 242, y: 242, w: 58, h: 24 }
pub let ZOOM_OUT_RECT: Rect = Rect { x: 306, y: 242, w: 26, h: 24 }
pub let ZOOM_LABEL_RECT: Rect = Rect { x: 334, y: 242, w: 48, h: 24 }
pub let ZOOM_IN_RECT: Rect = Rect { x: 384, y: 242, w: 26, h: 24 }
pub let FIT_BTN_RECT: Rect = Rect { x: 416, y: 242, w: 50, h: 24 }

pub let FRAME_HEADER_H: i32 = 22
pub let CAMERA_STEP_PX: f64 = 40.0
pub let ZOOM_STEP: f64 = 0.25
pub let MIN_ZOOM: f64 = 0.25
pub let MAX_ZOOM: f64 = 2.0
pub let MIN_NODE_W: f64 = 60.0
pub let MIN_NODE_H: f64 = 36.0
pub let SNAP_THRESHOLD_PX: f64 = 6.0
pub let RESIZE_HANDLE_SIZE: i32 = 10

pub fn in_rect(px: i32, py: i32, r: Rect) -> bool:
    hit_rect(px, py, r)
`;

export const AFFINE_SCENE_HD = `# Pure seed scene data types for toeverything/AFFiNE Edgeless.
# Your hd-lang app owns ALL spatial math & interactive state (world/screen
# projection, viewport culling, hit-testing, orthogonal connector routing,
# frame containment, resize handles, snap guides, fit-camera, minimap
# navigation, undo/redo)!

pub let NODE_COLOR_COUNT: i32 = 5

@derive(Eq)
pub enum EdgelessTool:
    Select
    Hand
    Link

pub struct EdgelessCamera:
    pub cx: f64
    pub cy: f64
    pub zoom: f64

pub struct NodeColorPreset:
    pub id: string
    pub bg: i32
    pub border: i32
    pub accent: i32
    pub tag_bg: i32
    pub title_color: i32
    pub tag_text_color: i32

pub struct EdgelessFrame:
    pub id: string
    pub title: string
    pub x: f64
    pub y: f64
    pub w: f64
    pub h: f64
    pub tint: i32
    pub border: i32

pub struct EdgelessNode:
    pub id: string
    pub title: string
    pub tag: string
    pub x: f64
    pub y: f64
    pub w: f64
    pub h: f64
    pub color_index: i32
    pub frame_id: string
    pub locked: bool
    pub z_order: i32

pub struct EdgelessEdge:
    pub id: string
    pub from_id: string
    pub to_id: string

pub struct EdgelessScene:
    pub frames: List[EdgelessFrame]
    pub nodes: List[EdgelessNode]
    pub edges: List[EdgelessEdge]

pub fn node_color_preset(index: i32) -> NodeColorPreset:
    idx := ((index % NODE_COLOR_COUNT) + NODE_COLOR_COUNT) % NODE_COLOR_COUNT
    if idx == 0:
        NodeColorPreset {
            id: "amber",
            bg: 0xfffbeb,
            border: 0xd97706,
            accent: 0xf59e0b,
            tag_bg: 0xfef3c7,
            title_color: 0x451a03,
            tag_text_color: 0x451a03,
        }
    else if idx == 1:
        NodeColorPreset {
            id: "indigo",
            bg: 0xeef4ff,
            border: 0x3b82f6,
            accent: 0x2563eb,
            tag_bg: 0xdbeafe,
            title_color: 0x172554,
            tag_text_color: 0x172554,
        }
    else if idx == 2:
        NodeColorPreset {
            id: "emerald",
            bg: 0xecfdf5,
            border: 0x059669,
            accent: 0x10b981,
            tag_bg: 0xd1fae5,
            title_color: 0x064e3b,
            tag_text_color: 0x064e3b,
        }
    else if idx == 3:
        NodeColorPreset {
            id: "rose",
            bg: 0xfff1f2,
            border: 0xe11d48,
            accent: 0xf43f5e,
            tag_bg: 0xffe4e6,
            title_color: 0x4c0519,
            tag_text_color: 0x4c0519,
        }
    else:
        NodeColorPreset {
            id: "cyan",
            bg: 0xecfeff,
            border: 0x0891b2,
            accent: 0x06b6d4,
            tag_bg: 0xcffafe,
            title_color: 0x164e63,
            tag_text_color: 0x164e63,
        }

pub fn node_colors() -> List[NodeColorPreset]:
    [
        node_color_preset(0),
        node_color_preset(1),
        node_color_preset(2),
        node_color_preset(3),
        node_color_preset(4),
    ]

fn make_frame(id: string, title: string, x: f64, y: f64, w: f64, h: f64, tint: i32, border: i32) -> EdgelessFrame:
    EdgelessFrame { id: id, title: title, x: x, y: y, w: w, h: h, tint: tint, border: border }

fn make_node(
    id: string,
    title: string,
    tag: string,
    x: f64,
    y: f64,
    w: f64,
    h: f64,
    color_index: i32,
    frame_id: string,
    z_order: i32,
) -> EdgelessNode:
    EdgelessNode {
        id: id,
        title: title,
        tag: tag,
        x: x,
        y: y,
        w: w,
        h: h,
        color_index: color_index,
        frame_id: frame_id,
        locked: false,
        z_order: z_order,
    }

fn make_edge(id: string, from_id: string, to_id: string) -> EdgelessEdge:
    EdgelessEdge { id: id, from_id: from_id, to_id: to_id }

pub fn seed_edgeless_scene() -> EdgelessScene:
    let frames: List[EdgelessFrame] = [
        make_frame("f-1", "Core Pipeline", 18.0, 38.0, 214.0, 94.0, 0xffffff, 0x3b82f6),
        make_frame("f-2", "PSP 333MHz", 252.0, 56.0, 204.0, 140.0, 0xffffff, 0x10b981),
        make_frame("f-3", "Archive Cluster", 520.0, 40.0, 250.0, 180.0, 0xffffff, 0xa855f7),
    ]

    let nodes: List[EdgelessNode] = [
        # Inside Frame 1 ("Core Pipeline")
        make_node("n-1", "LiveData", "RX", 28.0, 66.0, 90.0, 46.0, 0, "f-1", 1),
        make_node("n-2", "BlockSuite", "DOC", 132.0, 66.0, 90.0, 46.0, 1, "f-1", 2),
        # Inside Frame 2 ("PSP 333MHz")
        make_node("n-3", "QuickJS 8MB", "VM", 264.0, 84.0, 96.0, 44.0, 2, "f-2", 3),
        make_node("n-4", "60fps Gate", "GPU", 348.0, 140.0, 96.0, 44.0, 3, "f-2", 4),
        # Standalone in-viewport cards (ideal for marquee selection & dynamic reparenting)
        make_node("n-5", "Sync Engine", "CRDT", 28.0, 150.0, 94.0, 44.0, 4, "", 5),
        make_node("n-6", "Delta Merge", "OPS", 136.0, 150.0, 94.0, 44.0, 1, "", 6),
        # Off-screen world cards (culled at initial camera cx=0, cy=0, zoom=1.0)
        make_node("n-7", "Offscreen Telemetry", "LOG", 540.0, 74.0, 110.0, 44.0, 0, "f-3", 7),
        make_node("n-8", "Font Atlas", "PAK", 662.0, 74.0, 94.0, 44.0, 2, "f-3", 8),
        make_node("n-9", "Style Table", "CSS", 540.0, 136.0, 94.0, 44.0, 3, "f-3", 9),
        make_node("n-10", "Arena Heap", "MEM", 662.0, 136.0, 94.0, 44.0, 4, "f-3", 10),
        make_node("n-11", "Touch HitTest", "INP", 540.0, 244.0, 98.0, 44.0, 1, "", 11),
        make_node("n-12", "Spring Kinetic", "PHY", 662.0, 244.0, 98.0, 44.0, 0, "", 12),
        make_node("n-13", "Snapshot Diff", "GIT", 800.0, 74.0, 98.0, 44.0, 2, "", 13),
        make_node("n-14", "HostOps Meter", "PRF", 800.0, 136.0, 98.0, 44.0, 3, "", 14),
        make_node("n-15", "WASM Core", "SIM", 800.0, 244.0, 98.0, 44.0, 4, "", 15),
        make_node("n-16", "EBOOT Runner", "PSP", 540.0, 310.0, 98.0, 44.0, 1, "", 16),
    ]

    let edges: List[EdgelessEdge] = [
        make_edge("e-1", "n-1", "n-2"),
        make_edge("e-2", "n-2", "n-3"),
        make_edge("e-3", "n-3", "n-4"),
        make_edge("e-4", "n-5", "n-6"),
    ]

    EdgelessScene { frames: frames, nodes: nodes, edges: edges }

pub fn clone_scene(src: &EdgelessScene) -> EdgelessScene:
    let mut frames: List[EdgelessFrame] = []
    for f in src.frames:
        frames.push(EdgelessFrame {
            id: f.id,
            title: f.title,
            x: f.x,
            y: f.y,
            w: f.w,
            h: f.h,
            tint: f.tint,
            border: f.border,
        })
    let mut nodes: List[EdgelessNode] = []
    for n in src.nodes:
        nodes.push(EdgelessNode {
            id: n.id,
            title: n.title,
            tag: n.tag,
            x: n.x,
            y: n.y,
            w: n.w,
            h: n.h,
            color_index: n.color_index,
            frame_id: n.frame_id,
            locked: n.locked,
            z_order: n.z_order,
        })
    let mut edges: List[EdgelessEdge] = []
    for e in src.edges:
        edges.push(EdgelessEdge { id: e.id, from_id: e.from_id, to_id: e.to_id })
    EdgelessScene { frames: frames, nodes: nodes, edges: edges }

pub fn format_zoom_percent(zoom: f64) -> string:
    pct := i32(zoom * 100.0 + 0.5)
    "\${pct}%"
`;

type Grad = [string, string] | [string, string, string];
interface AquaTok {
  key: string;
  bg?: string;
  grad?: Grad;
  border?: string;
  borderW?: number;
  radius?: number;
  shadow?: boolean;
  padHor?: number;
  row?: boolean;
  center?: boolean;
  text?: { color: string; size: 10 | 12 };
}

// Mirrors domain-files-c.ts TOKENS verbatim (no clip_corner on rounded Aqua surfaces
// for PSP 333MHz software rendering performance, while keeping shadow + grad3).
const TOKENS: AquaTok[] = [
  { key: "root", bg: "#eef2f7" },
  { key: "frame", bg: "#ffffff", border: "#b4bfd0", radius: 7, shadow: true },
  { key: "frame_header", grad: ["#f2f2f2", "#dfdfdf", "#cacaca"], row: true, padHor: 8 },
  { key: "frame_title", text: { color: "#141414", size: 10 } },
  { key: "card", bg: "#ffffff", border: "#b4bfd0", radius: 6, shadow: true },
  { key: "card_selected", bg: "#ffffff", border: "#2a5fb8", borderW: 2, radius: 6, shadow: true },
  { key: "card_link_source", bg: "#ffffff", border: "#3b8ce6", borderW: 2, radius: 6, shadow: true },
  { key: "card_locked", bg: "#ffffff", border: "#d97706", radius: 6, shadow: true },
  { key: "card_tag_box", radius: 3, padHor: 4 },
  { key: "marquee", bg: "#3b8ce6", border: "#2a5fb8", radius: 2 },
  { key: "title_pill", grad: ["#f4f4f4", "#dcdcdc", "#c4c4c4"], border: "#9a9a9a", radius: 10, shadow: true, row: true, padHor: 8 },
  { key: "hud_bar", grad: ["#f4f4f4", "#dcdcdc", "#c4c4c4"], border: "#9a9a9a", radius: 10, shadow: true },
  { key: "dock_bar", grad: ["#f4f4f4", "#dcdcdc", "#c4c4c4"], border: "#9a9a9a", radius: 11, shadow: true },
  { key: "minimap", bg: "#e6edf5", border: "#9aa8ba", radius: 6, shadow: true },
  { key: "minimap_viewport", grad: ["#9ccdf8", "#3b8ce6"], border: "#2b58a4", radius: 3 },
  { key: "pill_glass", grad: ["#fbfbfb", "#dcdcdc", "#ececec"], border: "#8c8c8c", radius: 10, center: true },
  { key: "pill_glass_shadow", grad: ["#fbfbfb", "#dcdcdc", "#ececec"], border: "#8c8c8c", radius: 10, shadow: true, center: true },
  { key: "pill_blue", grad: ["#9ccdf8", "#3b8ce6", "#58a8f0"], border: "#2b58a4", radius: 10, shadow: true, center: true },
  { key: "pill_note", grad: ["#e4f2ff", "#c7e1ff", "#d8ebff"], border: "#5d9ae6", radius: 10, center: true },
  { key: "pill_frame", grad: ["#f3efff", "#dfd6ff", "#eae4ff"], border: "#9682e0", radius: 10, center: true },
  { key: "pill_warn", grad: ["#fde68a", "#f59e0b", "#d97706"], border: "#b4690e", radius: 10, center: true },
  { key: "zoom_well", bg: "#ffffff", border: "#a8a8a8", radius: 10, center: true },
  { key: "text_bold", text: { color: "#141414", size: 10 } },
  { key: "text_symbol", text: { color: "#141414", size: 12 } },
  { key: "text_on_blue", text: { color: "#ffffff", size: 10 } },
  { key: "text_accent", text: { color: "#1e5cb3", size: 10 } },
  { key: "text_frame_accent", text: { color: "#4c1d95", size: 10 } },
  { key: "text_danger", text: { color: "#c8281c", size: 10 } },
];

const hex = (c: string) => `0x${c.slice(1)}`;

function tokenFnHd(t: AquaTok): string {
  const lines = [`pub fn style_${t.key}(obj: i32) -> void $ Ui:`, `    ui := $.use(Ui)`];
  if (t.text) {
    lines.push(`    ui.set_text_style(obj, ${hex(t.text.color)}, ${t.text.size}, 0)`);
    return lines.join("\n");
  }
  if (t.grad) {
    if (t.grad.length === 3) {
      lines.push(`    ui.set_bg_grad3(obj, ${hex(t.grad[0])}, ${hex(t.grad[1])}, ${hex(t.grad[2])}, GRAD_VER)`);
    } else {
      lines.push(`    ui.set_bg_grad(obj, ${hex(t.grad[0])}, ${hex(t.grad[1])}, GRAD_VER)`);
    }
  } else if (t.bg) {
    lines.push(`    ui.set_bg_color(obj, ${hex(t.bg)}, 255)`);
  }
  if (t.border) {
    lines.push(`    ui.set_border(obj, ${t.borderW ?? 1}, ${hex(t.border)})`);
  }
  if (t.radius) {
    lines.push(`    ui.set_radius(obj, ${t.radius})`);
  }
  if (t.shadow) {
    lines.push(`    ui.set_shadow(obj, 4, 1, 51)`);
  }
  if (t.padHor) {
    lines.push(`    ui.set_pad(obj, ${t.padHor}, ${t.padHor}, 0, 0)`);
  }
  if (t.row || t.center) {
    lines.push(`    ui.set_flex(obj, FLEX_ROW, ${t.center ? "FLEX_CENTER" : "FLEX_START"}, FLEX_CENTER)`);
  }
  return lines.join("\n");
}

export const AFFINE_THEME_HD = `# Mac OS X Aqua studio visual style helpers for AFFiNE Edgeless.
# Call any style_*(obj) helper inside a function with \`$ Ui\`.
use pkg.ui.{Ui, GRAD_VER, FLEX_ROW, FLEX_START, FLEX_CENTER}

pub let AQUA_CONNECTOR_COLOR: i32 = 0x7a8da6
pub let AQUA_CONNECTOR_HIGHLIGHT: i32 = 0x2a5fb8
pub let AQUA_CONNECTOR_DOT: i32 = 0x5a718f
pub let AQUA_CONNECTOR_DOT_HIGHLIGHT: i32 = 0x3b8ce6

${TOKENS.map(tokenFnHd).join("\n\n")}
`;
