// Shared framework-agnostic transport & geometry constants for
// Task 3: Brownfield Migration of LodyAI/Lody Frontend (480x272, PSP-runnable).

export const LODY_METRICS_TS = `// Fixed 480x272 layout constants for Pocket Lody (native PSP landscape).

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

export function DIFF_ACCEPT_RECT(index: number) {
  return { x: 356, y: 74 + index * 46, w: 54, h: 20 };
}
export function DIFF_REJECT_RECT(index: number) {
  return { x: 416, y: 74 + index * 46, w: 54, h: 20 };
}

export const TOOL_TOGGLE_RECT = { x: 156, y: 92, w: 184, h: 22 } as const;
export const APPROVE_BTN_RECT = { x: 156, y: 158, w: 84, h: 24 } as const;
export const DENY_BTN_RECT = { x: 246, y: 158, w: 84, h: 24 } as const;
export const WITHDRAW_BTN_RECT = { x: 266, y: 210, w: 72, h: 22 } as const;

export const SEND_TURN_RECT = { x: 156, y: 240, w: 88, h: 26 } as const;
export const QUEUE_TURN_RECT = { x: 250, y: 240, w: 92, h: 26 } as const;
export const UNDO_ARCHIVE_RECT = { x: 348, y: 240, w: 124, h: 26 } as const;

export function SESSION_ROW_RECT(visibleIndex: number) {
  return {
    x: 4,
    y: 54 + visibleIndex * SESSION_ROW_H,
    w: SIDEBAR_W - 8,
    h: SESSION_ROW_H,
  };
}

export const SESSION_TREE_TOGGLE_X = 16;
`;

export const LODY_TRANSPORT_TS = `// Deterministic lightweight Lody session transport driven by PocketJS's \`after\` clock.

export type ExecutionState = "idle" | "busy" | "approval" | "failed";
export type SidebarOrganizeMode = "workspace" | "status";
export type MachineOsFilter = "all" | "darwin" | "linux";

export interface LodyMachine {
  id: string;
  name: string;
  os: "darwin" | "linux";
  online: boolean;
}

export interface LodyMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  streaming?: boolean;
}

export interface LodyToolCall {
  name: string;
  status: "done" | "running";
  output: string;
}

export interface LodyApproval {
  id: string;
  action: string;
  target: string;
}

export interface LodyDiffFile {
  path: string;
  added: number;
  removed: number;
}

export interface PendingSend {
  id: string;
  sessionId: string;
  text: string;
  phase: "queued" | "sending";
}

export interface LodySession {
  id: string;
  title: string;
  machineId: string;
  executionState: ExecutionState;
  openedByRowSessionId?: string | undefined;
  archived?: boolean | undefined;
  messages: LodyMessage[];
  toolCall?: LodyToolCall | undefined;
  pendingApproval?: LodyApproval | undefined;
  diffFiles: LodyDiffFile[];
}

export interface LodySnapshot {
  machines: LodyMachine[];
  sessions: LodySession[];
  pendingSends: Record<string, PendingSend[]>;
}

export function statusBadge(status: ExecutionState): string {
  if (status === "busy") return "[RUN]";
  if (status === "approval") return "[ASK]";
  if (status === "failed") return "[ERR]";
  return "[IDL]";
}

export function buildVisibleSessionRows(
  sessions: readonly LodySession[],
  machines: readonly LodyMachine[],
  organizeMode: SidebarOrganizeMode,
  machineFilter: MachineOsFilter,
  collapsedByOpener: Record<string, boolean>,
): Array<{ session: LodySession; depth: number; hasChildren: boolean; collapsed: boolean }> {
  const machineOsById = new Map(machines.map((m) => [m.id, m.os]));
  const filtered = sessions.filter((s) => {
    if (s.archived) return false;
    if (machineFilter === "all") return true;
    return machineOsById.get(s.machineId) === machineFilter;
  });

  if (organizeMode === "status") {
    const rank: Record<ExecutionState, number> = { approval: 0, busy: 1, failed: 2, idle: 3 };
    return [...filtered]
      .sort((a, b) => rank[a.executionState] - rank[b.executionState])
      .map((session) => ({ session, depth: 0, hasChildren: false, collapsed: false }));
  }

  const byParent = new Map<string, LodySession[]>();
  const roots: LodySession[] = [];
  const visibleIds = new Set(filtered.map((s) => s.id));
  for (const s of filtered) {
    if (s.openedByRowSessionId && visibleIds.has(s.openedByRowSessionId)) {
      const list = byParent.get(s.openedByRowSessionId) ?? [];
      list.push(s);
      byParent.set(s.openedByRowSessionId, list);
    } else {
      roots.push(s);
    }
  }

  const rows: Array<{ session: LodySession; depth: number; hasChildren: boolean; collapsed: boolean }> = [];
  for (const root of roots) {
    const kids = byParent.get(root.id) ?? [];
    const collapsed = Boolean(collapsedByOpener[root.id]);
    rows.push({ session: root, depth: 0, hasChildren: kids.length > 0, collapsed });
    if (!collapsed) {
      for (const child of kids) {
        rows.push({ session: child, depth: 1, hasChildren: false, collapsed: false });
      }
    }
  }
  return rows;
}

export type ScheduleFn = (seconds: number, cb: () => void) => () => void;

export interface LodyTransport {
  getSnapshot(): LodySnapshot;
  subscribe(listener: (snap: LodySnapshot) => void): () => void;
  sendTurn(sessionId: string, text: string): void;
  queueTurn(sessionId: string, text: string): void;
  withdrawQueued(sessionId: string, sendId: string): void;
  resolveApproval(sessionId: string, approved: boolean): void;
  approveAllPending(): number;
  setArchived(sessionId: string, archived: boolean): void;
  spawnChildSession(parentSessionId: string): LodySession | null;
}

export function createLodyTransport(schedule: ScheduleFn): LodyTransport {
  let state: LodySnapshot = {
    machines: [
      { id: "mac-studio", name: "Mac Studio", os: "darwin", online: true },
      { id: "linux-gpu", name: "Linux GPU", os: "linux", online: false },
    ],
    sessions: [
      {
        id: "sess-1",
        title: "Refactor auth",
        machineId: "mac-studio",
        executionState: "approval",
        messages: [
          { id: "m1", role: "user", text: "Migrate token refresh middleware" },
          { id: "m2", role: "assistant", text: "Updated auth middleware and ran unit tests." },
        ],
        toolCall: {
          name: "run_tests",
          status: "done",
          output: "18/18 auth tests passed in 140ms",
        },
        pendingApproval: {
          id: "apr-1",
          action: "deploy_staging",
          target: "auth-service",
        },
        diffFiles: [
          { path: "src/auth.ts", added: 42, removed: 11 },
          { path: "src/token.ts", added: 19, removed: 4 },
        ],
      },
      {
        id: "sess-1a",
        title: "Auth sub-tab",
        machineId: "mac-studio",
        openedByRowSessionId: "sess-1",
        executionState: "busy",
        messages: [
          { id: "m3", role: "user", text: "Inspect OAuth redirect logs" },
          { id: "m4", role: "assistant", text: "Scanning redirect traces..." },
        ],
        diffFiles: [{ path: "src/oauth.ts", added: 7, removed: 2 }],
      },
      {
        id: "sess-2",
        title: "Fix GPU OOM",
        machineId: "linux-gpu",
        executionState: "approval",
        messages: [
          { id: "m5", role: "user", text: "Lower batch size on worker 2" },
          { id: "m6", role: "assistant", text: "Ready to restart worker pool." },
        ],
        pendingApproval: {
          id: "apr-2",
          action: "restart_gpu_pool",
          target: "linux-gpu",
        },
        diffFiles: [{ path: "worker/pool.py", added: 12, removed: 3 }],
      },
      {
        id: "sess-3",
        title: "Eval harness",
        machineId: "mac-studio",
        executionState: "idle",
        messages: [
          { id: "m7", role: "user", text: "Add PSP 333MHz gate" },
          { id: "m8", role: "assistant", text: "PSP bench gate wired cleanly." },
        ],
        diffFiles: [{ path: "eval/psp-gate.ts", added: 88, removed: 0 }],
      },
      {
        id: "sess-4",
        title: "Lint CI job",
        machineId: "linux-gpu",
        executionState: "failed",
        messages: [
          { id: "m9", role: "user", text: "Check ESLint rules" },
          { id: "m10", role: "assistant", text: "Failed: remote host offline." },
        ],
        diffFiles: [],
      },
    ],
    pendingSends: {},
  };

  let nextId = 100;
  const listeners = new Set<(snap: LodySnapshot) => void>();
  const emit = () => {
    const snap: LodySnapshot = {
      machines: state.machines.map((m) => ({ ...m })),
      sessions: state.sessions.map((s) => ({
        ...s,
        messages: s.messages.map((m) => ({ ...m })),
        ...(s.toolCall ? { toolCall: { ...s.toolCall } } : {}),
        ...(s.pendingApproval ? { pendingApproval: { ...s.pendingApproval } } : {}),
        diffFiles: s.diffFiles.map((d) => ({ ...d })),
      })),
      pendingSends: Object.fromEntries(
        Object.entries(state.pendingSends).map(([k, v]) => [k, v.map((p) => ({ ...p }))]),
      ),
    };
    for (const fn of listeners) fn(snap);
  };

  const STREAM_CHUNKS = [
    "Analyzing ",
    "failing ",
    "assertions ",
    "in ",
    "auth.ts ",
    "— Done!",
  ];

  return {
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    sendTurn(sessionId, text) {
      const s = state.sessions.find((x) => x.id === sessionId);
      if (!s) return;
      const userMsgId = \`m-\${nextId++}\`;
      const asstMsgId = \`m-\${nextId++}\`;
      s.executionState = "busy";
      s.messages.push({ id: userMsgId, role: "user", text });
      s.messages.push({ id: asstMsgId, role: "assistant", text: "", streaming: true });
      emit();

      STREAM_CHUNKS.forEach((chunk, idx) => {
        schedule(0.08 * (idx + 1), () => {
          const target = state.sessions.find((x) => x.id === sessionId);
          const msg = target?.messages.find((m) => m.id === asstMsgId);
          if (!target || !msg) return;
          msg.text += chunk;
          if (idx === STREAM_CHUNKS.length - 1) {
            msg.streaming = false;
            target.executionState = target.pendingApproval ? "approval" : "idle";
          }
          emit();
        });
      });
    },
    queueTurn(sessionId, text) {
      const list = state.pendingSends[sessionId] ?? [];
      list.push({ id: \`q-\${nextId++}\`, sessionId, text, phase: "queued" });
      state.pendingSends[sessionId] = list;
      emit();
    },
    withdrawQueued(sessionId, sendId) {
      const list = state.pendingSends[sessionId];
      if (!list) return;
      state.pendingSends[sessionId] = list.filter((x) => x.id !== sendId);
      emit();
    },
    resolveApproval(sessionId, approved) {
      const s = state.sessions.find((x) => x.id === sessionId);
      if (!s || !s.pendingApproval) return;
      const action = s.pendingApproval.action;
      s.pendingApproval = undefined;
      s.executionState = "idle";
      s.messages.push({
        id: \`m-\${nextId++}\`,
        role: "assistant",
        text: approved ? \`Approved: \${action}\` : \`Denied: \${action}\`,
      });
      emit();
    },
    approveAllPending() {
      let count = 0;
      for (const s of state.sessions) {
        if (!s.archived && s.pendingApproval) {
          const action = s.pendingApproval.action;
          s.pendingApproval = undefined;
          s.executionState = "idle";
          s.messages.push({
            id: \`m-\${nextId++}\`,
            role: "assistant",
            text: \`Approved: \${action}\`,
          });
          count += 1;
        }
      }
      if (count > 0) emit();
      return count;
    },
    setArchived(sessionId, archived) {
      const s = state.sessions.find((x) => x.id === sessionId);
      if (!s) return;
      s.archived = archived;
      emit();
    },
    spawnChildSession(parentSessionId) {
      const parent = state.sessions.find((x) => x.id === parentSessionId);
      if (!parent) return null;
      const rootId = parent.openedByRowSessionId ?? parent.id;
      const childNum =
        state.sessions.filter((x) => x.openedByRowSessionId === rootId && x.title.startsWith("Sub-tab")).length + 1;
      const child: LodySession = {
        id: \`sess-sub-\${nextId++}\`,
        title: \`Sub-tab \${childNum}\`,
        machineId: parent.machineId,
        openedByRowSessionId: rootId,
        executionState: "idle",
        messages: [
          { id: \`m-\${nextId++}\`, role: "assistant", text: \`Spawned \${"Sub-tab " + childNum}\` },
        ],
        diffFiles: [],
      };
      state.sessions.push(child);
      emit();
      return { ...child };
    },
  };
}
`;

export const LODY_THEME_TS = `// Mac OS X Aqua visual tokens for Pocket Lody (pure static PocketJS Tailwind classes,
// zero PocketUI runtime overhead). Do not use single-side border-b/border-t/border-l.

export const AQUA = {
  root: "w-full h-full bg-[#ececec] overflow-hidden",
  sidebar: "absolute bg-[#e6edf5]",
  sidebarDivider: "absolute bg-[#a8b4c4]",
  machineStrip: "absolute bg-[#dce6f2] border border-[#b8c4d4]",
  chromeBar: "absolute bg-gradient-to-b from-[#f0f0f0] via-[#dadada] to-[#bcbcbc]",
  footerBar: "absolute bg-gradient-to-b from-[#eaeaea] via-[#d8d8d8] to-[#c2c2c2] border border-[#a8a8a8]",
  workspace: "absolute bg-[#ffffff]",
  diffPanel: "absolute bg-[#f4f6f9] border border-[#b8b8b8]",
  diffHeader: "absolute flex-row items-center px-2 bg-gradient-to-b from-[#ececec] to-[#d2d2d2]",
  diffRow: "absolute flex-row items-center px-1.5 rounded-[4px] bg-[#ffffff] border border-[#cfd9e6] overflow-hidden",
  pillGlass: "absolute items-center justify-center rounded-[10px] border border-[#8c8c8c] bg-gradient-to-b from-[#fbfbfb] via-[#dcdcdc] to-[#ececec]",
  pillGlassShadow: "absolute items-center justify-center rounded-[10px] border border-[#8c8c8c] bg-gradient-to-b from-[#fbfbfb] via-[#dcdcdc] to-[#ececec] shadow",
  pillBlue: "absolute items-center justify-center rounded-[10px] border border-[#2b58a4] bg-gradient-to-b from-[#9ccdf8] via-[#3b8ce6] to-[#58a8f0]",
  pillBlueShadow: "absolute items-center justify-center rounded-[10px] border border-[#2b58a4] bg-gradient-to-b from-[#9ccdf8] via-[#3b8ce6] to-[#58a8f0] shadow",
  pillWarnShadow: "absolute items-center justify-center rounded-[10px] border border-[#b4690e] bg-gradient-to-b from-[#fde68a] via-[#f59e0b] to-[#d97706] shadow",
  sessionRow: "absolute rounded-[5px] bg-[#f5f8fc] border border-[#cfd9e6] overflow-hidden",
  sessionRowActive: "absolute rounded-[5px] bg-gradient-to-b from-[#5b92e5] via-[#3974cf] to-[#2860b8] border border-[#2453a0] overflow-hidden",
  bubbleUser: "absolute flex-row items-center px-2 rounded-[8px] border border-[#7eb0e8] bg-gradient-to-b from-[#dceeff] via-[#c7e1ff] to-[#b5d6ff] overflow-hidden",
  bubbleAssistant: "absolute flex-row items-center px-2 rounded-[8px] border border-[#c8c8c8] bg-gradient-to-b from-[#ffffff] via-[#f5f5f5] to-[#eaeaea] overflow-hidden",
  toolBar: "absolute flex-row items-center px-2 rounded-[6px] border border-[#b0bccb] bg-gradient-to-b from-[#f4f7fb] to-[#e1e8f2] overflow-hidden",
  toolOutput: "absolute flex-row items-center px-2 rounded-[5px] bg-[#f8fafc] border border-[#c4d0df] overflow-hidden",
  approvalCard: "absolute rounded-[8px] border border-[#d4a24c] bg-gradient-to-b from-[#fffbe8] to-[#fdf1c4] shadow",
  queuedCard: "absolute rounded-[8px] border border-[#82b0e8] bg-gradient-to-b from-[#edf5ff] to-[#dcebff]",
  textTitle: "text-xs font-bold text-[#141414]",
  textBody: "text-[10px] text-[#141414]",
  textBold: "text-[10px] font-bold text-[#141414]",
  textMuted: "text-[10px] font-bold text-[#334155]",
  textDisclosure: "text-[10px] font-bold text-[#5a6b82]",
  textOnBlue: "text-[10px] font-bold text-white",
  textUserBubble: "text-[10px] font-bold text-[#0f294a]",
  textAccent: "text-[10px] font-bold text-[#1e5cb3]",
  textGood: "text-[10px] font-bold text-[#1f7a1f]",
  textWarn: "text-[10px] font-bold text-[#9a6300]",
  textApproval: "text-[10px] font-bold text-[#7c4a00]",
  textBad: "text-[10px] font-bold text-[#c8281c]",
} as const;
`;
