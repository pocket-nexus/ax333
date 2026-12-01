export const SCREEN_W = 480;
export const SCREEN_H = 272;
export const SIDEBAR_W = 148;
export const HEADER_H = 28;
export const COMPOSER_H = 34;
export const RIGHT_PANEL_W = 132;
export const SESSION_ROW_H = 24;

export const ORGANIZE_BTN_RECT = { x: 4, y: 4, w: 68, h: 20 } as const;
export const MACHINE_FILTER_RECT = { x: 76, y: 4, w: 68, h: 20 } as const;
export const APPROVE_ALL_RECT = { x: 4, y: 246, w: 140, h: 22 } as const;

export const PIN_SPLIT_BTN_RECT = { x: 262, y: 4, w: 46, h: 20 } as const;
export const NEW_TAB_BTN_RECT = { x: 312, y: 4, w: 52, h: 20 } as const;
export const DIFF_TAB_BTN_RECT = { x: 368, y: 4, w: 50, h: 20 } as const;
export const ARCHIVE_BTN_RECT = { x: 422, y: 4, w: 54, h: 20 } as const;

export const DIFF_ACCEPT_RECT = (index: number) => ({
  x: 356,
  y: 74 + index * 46,
  w: 54,
  h: 20,
});
export const DIFF_REJECT_RECT = (index: number) => ({
  x: 416,
  y: 74 + index * 46,
  w: 54,
  h: 20,
});

export const TOOL_TOGGLE_RECT = { x: 156, y: 92, w: 184, h: 22 } as const;
export const APPROVE_BTN_RECT = { x: 156, y: 158, w: 84, h: 24 } as const;
export const DENY_BTN_RECT = { x: 246, y: 158, w: 84, h: 24 } as const;
export const WITHDRAW_BTN_RECT = { x: 266, y: 210, w: 72, h: 22 } as const;

export const SEND_TURN_RECT = { x: 156, y: 240, w: 88, h: 26 } as const;
export const QUEUE_TURN_RECT = { x: 250, y: 240, w: 92, h: 26 } as const;
export const UNDO_ARCHIVE_RECT = { x: 348, y: 240, w: 124, h: 26 } as const;

export const SESSION_ROW_RECT = (visibleIndex: number) => ({
  x: 4,
  y: 54 + visibleIndex * SESSION_ROW_H,
  w: SIDEBAR_W - 8,
  h: SESSION_ROW_H,
});

export const SESSION_TREE_TOGGLE_X = 16;
