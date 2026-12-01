export const SCREEN_W = 480;
export const SCREEN_H = 272;
export const SIDEBAR_W = 108;
export const TOPBAR_H = 32;
export const LIST_W = 204;
export const DETAIL_X = SIDEBAR_W + LIST_W; // 312
export const DETAIL_W = SCREEN_W - DETAIL_X; // 168
export const ROW_H = 26;
export const VISIBLE_ROWS = 8;

export const VIEW_BTN_RECTS = {
  inbox: { x: 6, y: 32, w: 96, h: 28 },
  active: { x: 6, y: 64, w: 96, h: 28 },
  backlog: { x: 6, y: 96, w: 96, h: 28 },
} as const;

export const PRIO_FILTER_RECT = { x: 6, y: 134, w: 96, h: 28 } as const;
export const SORT_BTN_RECT = { x: 6, y: 168, w: 96, h: 28 } as const;
export const OFFLINE_BTN_RECT = { x: 6, y: 204, w: 96, h: 28 } as const;
export const PALETTE_BTN_RECT = { x: 6, y: 236, w: 96, h: 28 } as const;

export const BLOCKER_JUMP_RECT = { x: 114, y: 204, w: 120, h: 28 } as const;
export const BLOCKER_FORCE_RECT = { x: 246, y: 204, w: 120, h: 28 } as const;

export const FILTER_RECTS = {
  all: { x: 114, y: 4, w: 48, h: 24 },
  auth: { x: 166, y: 4, w: 54, h: 24 },
  perf: { x: 224, y: 4, w: 54, h: 24 },
} as const;

export const SELECT_BTN_RECT = { x: 344, y: 4, w: 62, h: 24 } as const;
export const UNDO_BTN_RECT = { x: 282, y: 4, w: 58, h: 24 } as const;
export const REDO_BTN_RECT = { x: 410, y: 4, w: 62, h: 24 } as const;

export const DETAIL_NEXT_STATUS_RECT = { x: 320, y: 150, w: 152, h: 26 } as const;
export const DETAIL_CYCLE_PRIO_RECT = { x: 320, y: 182, w: 152, h: 26 } as const;
export const DETAIL_ASSIGN_RECT = { x: 320, y: 214, w: 152, h: 26 } as const;

export const RETRY_BTN_RECT = { x: 404, y: 244, w: 68, h: 24 } as const;
export const BULK_DONE_RECT = { x: 114, y: 244, w: 116, h: 24 } as const;
export const BULK_URGENT_RECT = { x: 236, y: 244, w: 124, h: 24 } as const;

export const CONFLICT_KEEP_MINE_RECT = { x: 104, y: 166, w: 126, h: 28 } as const;
export const CONFLICT_USE_SERVER_RECT = { x: 250, y: 166, w: 126, h: 28 } as const;

export const PALETTE_ITEM_RECT = (index: number) => ({
  x: 100,
  y: 72 + index * 32,
  w: 280,
  h: 28,
});

export const LIST_ROW_RECT = (visibleIndex: number) => ({
  x: SIDEBAR_W,
  y: TOPBAR_H + visibleIndex * ROW_H,
  w: LIST_W,
  h: ROW_H,
});
