// Shared geometry constants for Task 4: toeverything/AFFiNE Brownfield Migration (480x272).
// Mirrored verbatim into every trial workspace at `src/domain/affine-metrics.ts`.

export const SCREEN_W = 480;
export const SCREEN_H = 272;

export const SIDEBAR_W = 132;
export const HEADER_H = 28;
export const FOOTER_Y = 242;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

// Top header controls (y: 4..24)
export const SIDEBAR_TOGGLE_RECT: Rect = { x: 4, y: 4, w: 26, h: 20 };
export const FAV_FILTER_RECT: Rect = { x: 34, y: 4, w: 94, h: 20 };
export const MODE_TOGGLE_RECT: Rect = { x: 246, y: 4, w: 68, h: 20 };
export const SPLIT_BTN_RECT: Rect = { x: 318, y: 4, w: 46, h: 20 };
export const COMMENT_BTN_RECT: Rect = { x: 368, y: 4, w: 54, h: 20 };
export const SYNC_BTN_RECT: Rect = { x: 426, y: 4, w: 50, h: 20 };

// Sidebar controls
export const DOC_LIST_Y = 32;
export const DOC_ROW_H = 28;
export const DOC_ROW_RECT = (index: number): Rect => ({
  x: 4,
  y: DOC_LIST_Y + index * DOC_ROW_H,
  w: 124,
  h: 24,
});
export const PEER_SYNC_RECT: Rect = { x: 4, y: 218, w: 124, h: 22 };
export const NEW_DOC_BTN_RECT: Rect = { x: 4, y: 244, w: 124, h: 22 };

// Page mode block rows (fits both single-pane and split-pane left column cleanly)
export const BLOCK_LIST_Y = 34;
export const BLOCK_ROW_H = 26;
export const MAX_VISIBLE_BLOCKS = 7;
export const BLOCK_ROW_RECT = (index: number): Rect => ({
  x: 140,
  y: BLOCK_LIST_Y + index * BLOCK_ROW_H,
  w: 160,
  h: 22,
});
export const BLOCK_CHECK_MAX_X = 168;

// Edgeless mode spatial canvas
export const EDGELESS_CANVAS_RECT: Rect = { x: 136, y: 30, w: 340, h: 208 };
export const EDGELESS_CARD_W = 112;
export const EDGELESS_CARD_H = 44;

// Split-view secondary pane controls (Phase 2 & 3)
export const SPLIT_PANE_X = 308;
export const SPLIT_PANE_W = 168;
export const SPLIT_DOC_CYCLE_RECT: Rect = { x: 312, y: 32, w: 68, h: 20 };
export const SPLIT_MODE_RECT: Rect = { x: 384, y: 32, w: 88, h: 20 };

// Right comment drawer (Phase 2)
export const COMMENT_DRAWER_X = 332;
export const COMMENT_DRAWER_W = 144;
export const ADD_COMMENT_RECT: Rect = { x: 340, y: 212, w: 128, h: 22 };

// Bottom footer controls (y: 244..266)
export const ADD_BLOCK_RECT: Rect = { x: 136, y: 244, w: 68, h: 22 };
export const INDENT_BTN_RECT: Rect = { x: 208, y: 244, w: 54, h: 22 };

export const ADD_NOTE_RECT: Rect = { x: 136, y: 244, w: 68, h: 22 };
export const ZOOM_OUT_RECT: Rect = { x: 208, y: 244, w: 25, h: 22 };
export const ZOOM_IN_RECT: Rect = { x: 237, y: 244, w: 25, h: 22 };

export const UNDO_BTN_RECT: Rect = { x: 268, y: 244, w: 52, h: 22 };
export const REDO_BTN_RECT: Rect = { x: 324, y: 244, w: 52, h: 22 };
export const READONLY_BTN_RECT: Rect = { x: 380, y: 244, w: 96, h: 22 };

export function hitRect(x: number, y: number, r: Rect): boolean {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}
