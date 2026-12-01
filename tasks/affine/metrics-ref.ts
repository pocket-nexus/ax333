// Shared geometry constants for Task 4: toeverything/AFFiNE Edgeless Infinite Canvas (480x272).
// Mirrored verbatim into every trial workspace at `src/domain/edgeless-metrics.ts`.

export const SCREEN_W = 480;
export const SCREEN_H = 272;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

// Top-left compact HUD (y: 6..26)
export const TITLE_PILL_RECT: Rect = { x: 8, y: 6, w: 152, h: 20 };
export const UNDO_BTN_RECT: Rect = { x: 164, y: 6, w: 44, h: 20 };
export const REDO_BTN_RECT: Rect = { x: 212, y: 6, w: 44, h: 20 };

// Top-right Minimap HUD (non-overlapping with initial cards)
export const MINIMAP_RECT: Rect = { x: 396, y: 6, w: 76, h: 44 };

// Floating Selection Inspector Bar (visible ONLY when selectedIds.length > 0)
export const INSP_BAR_RECT: Rect = { x: 84, y: 210, w: 344, h: 26 };
export const INSP_COLOR_RECT: Rect = { x: 88, y: 212, w: 56, h: 22 };
export const INSP_DUP_RECT: Rect = { x: 148, y: 212, w: 48, h: 22 };
export const INSP_ALIGN_RECT: Rect = { x: 200, y: 212, w: 54, h: 22 };
export const INSP_LOCK_RECT: Rect = { x: 258, y: 212, w: 54, h: 22 };
export const INSP_DEL_RECT: Rect = { x: 316, y: 212, w: 52, h: 22 };
export const INSP_FRONT_RECT: Rect = { x: 372, y: 212, w: 52, h: 22 };

// Bottom Floating AFFiNE Edgeless Tool Dock (always visible, highest zIndex)
export const DOCK_RECT: Rect = { x: 10, y: 240, w: 460, h: 28 };
export const TOOL_SELECT_RECT: Rect = { x: 14, y: 242, w: 56, h: 24 };
export const TOOL_HAND_RECT: Rect = { x: 74, y: 242, w: 50, h: 24 };
export const TOOL_NOTE_RECT: Rect = { x: 128, y: 242, w: 56, h: 24 };
export const TOOL_LINK_RECT: Rect = { x: 188, y: 242, w: 50, h: 24 };
export const TOOL_FRAME_RECT: Rect = { x: 242, y: 242, w: 58, h: 24 };
export const ZOOM_OUT_RECT: Rect = { x: 306, y: 242, w: 26, h: 24 };
export const ZOOM_LABEL_RECT: Rect = { x: 334, y: 242, w: 48, h: 24 };
export const ZOOM_IN_RECT: Rect = { x: 384, y: 242, w: 26, h: 24 };
export const FIT_BTN_RECT: Rect = { x: 416, y: 242, w: 50, h: 24 };

export const FRAME_HEADER_H = 22;
export const CAMERA_STEP_PX = 40;
export const ZOOM_STEP = 0.25;
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 2.0;
export const MIN_NODE_W = 60;
export const MIN_NODE_H = 36;
export const SNAP_THRESHOLD_PX = 6;
export const RESIZE_HANDLE_SIZE = 10;

export function hitRect(x: number, y: number, r: Rect): boolean {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}
