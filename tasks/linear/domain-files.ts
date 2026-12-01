// Shared framework-agnostic domain & deterministic mock sync client for
// Task 2: Pocket Linear (480x272, PSP-333MHz runnable).
//
// Keeps sync-engine choreography identical across all 8 frameworks so the
// benchmark measures UI framework authoring & reactive state management rather
// than network/CRDT implementation.

export const LINEAR_METRICS_TS = `// Fixed 480x272 geometry constants for Pocket Linear (native PSP landscape).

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

export function PALETTE_ITEM_RECT(index: number) {
  return { x: 100, y: 72 + index * 32, w: 280, h: 28 };
}

export function LIST_ROW_RECT(visibleIndex: number) {
  return { x: SIDEBAR_W, y: TOPBAR_H + visibleIndex * ROW_H, w: LIST_W, h: ROW_H };
}
`;

export const LINEAR_SYNC_TS = `// Deterministic lightweight mock sync engine for Pocket Linear.
// Uses PocketJS's virtual clock \`after(seconds, cb)\` (zero setTimeout / Date.now)
// so every framework sees identical latency, out-of-order async races, targeted
// failures, conflicts, and offline delta queues — runnable on 333MHz PSP.

export type IssueStatus = "backlog" | "todo" | "in_progress" | "done";
export type IssuePriority = "urgent" | "high" | "medium" | "low";
export type ViewTab = "inbox" | "active" | "backlog";
export type FilterTag = "all" | "auth" | "perf";

export interface Issue {
  id: string; // e.g. "LIN-1"
  title: string;
  status: IssueStatus;
  priority: IssuePriority;
  assignee: string;
  tag: "auth" | "perf" | "ui";
  version: number;
  /** Optional IDs of issues that block this issue from being marked "done". */
  blockedBy?: readonly string[];
}

export interface IssuePatch {
  status?: IssueStatus;
  priority?: IssuePriority;
  assignee?: string;
}

export interface MutationResult {
  ok: boolean;
  issueId: string;
  issue?: Issue;
  error?: string;
  conflictServerIssue?: Issue;
}

export interface QueuedMutation {
  opId: number;
  issueId: string;
  patch: IssuePatch;
  forceOverwrite?: boolean | undefined;
}

const STATUS_CYCLE: readonly IssueStatus[] = ["backlog", "todo", "in_progress", "done"];
const PRIO_CYCLE: readonly IssuePriority[] = ["low", "medium", "high", "urgent"];

export function nextStatus(s: IssueStatus): IssueStatus {
  return STATUS_CYCLE[(STATUS_CYCLE.indexOf(s) + 1) % STATUS_CYCLE.length]!;
}

export function nextPriority(p: IssuePriority): IssuePriority {
  return PRIO_CYCLE[(PRIO_CYCLE.indexOf(p) + 1) % PRIO_CYCLE.length]!;
}

export function statusCode(s: IssueStatus): string {
  if (s === "todo") return "[T]";
  if (s === "in_progress") return "[P]";
  if (s === "done") return "[D]";
  return "[B]";
}

export function priorityCode(p: IssuePriority): string {
  if (p === "urgent") return "P0";
  if (p === "high") return "P1";
  if (p === "medium") return "P2";
  return "P3";
}

export function matchesView(issue: Issue, view: ViewTab): boolean {
  if (view === "inbox") return issue.status === "todo";
  if (view === "active") return issue.status === "in_progress";
  return issue.status === "backlog" || issue.status === "done";
}

export function matchesFilter(issue: Issue, filter: FilterTag): boolean {
  if (filter === "all") return true;
  return issue.tag === filter;
}

export function countByView(issues: readonly Issue[]): Record<ViewTab, number> {
  let inbox = 0;
  let active = 0;
  let backlog = 0;
  for (const it of issues) {
    if (it.status === "todo") inbox += 1;
    else if (it.status === "in_progress") active += 1;
    else backlog += 1;
  }
  return { inbox, active, backlog };
}

const SEED_TITLES: readonly [string, "auth" | "perf" | "ui", IssueStatus, IssuePriority, string][] = [
  ["Fix SSO token refresh", "auth", "todo", "urgent", "Alice"],
  ["Zero-copy glyph cache", "perf", "todo", "high", "Bob"],
  ["OAuth PKCE redirect race", "auth", "todo", "high", "Unassigned"],
  ["Reduce QuickJS GC pause", "perf", "todo", "medium", "Carol"],
  ["Session cookie rotation", "auth", "todo", "medium", "Alice"],
  ["Windowed list overscan", "perf", "in_progress", "high", "Bob"],
  ["Passkey fallback modal", "auth", "in_progress", "medium", "Carol"],
  ["Batch HostOps flush", "perf", "in_progress", "urgent", "Alice"],
  ["Compact detail divider", "ui", "backlog", "low", "Unassigned"],
  ["Audit RBAC scopes", "auth", "backlog", "medium", "Bob"],
];

export function seedIssues(): Issue[] {
  const out: Issue[] = [];
  for (let i = 0; i < 60; i++) {
    const base = SEED_TITLES[i % SEED_TITLES.length]!;
    const suffix = i < SEED_TITLES.length ? "" : \` #\${Math.floor(i / SEED_TITLES.length) + 1}\`;
    const status: IssueStatus =
      i < 16 ? (i < 5 ? "todo" : i < 10 ? base[2] : "todo") : i < 32 ? "in_progress" : "backlog";
    out.push({
      id: \`LIN-\${i + 1}\`,
      title: base[0] + suffix,
      status,
      priority: base[3],
      assignee: base[4],
      tag: base[1],
      version: 1,
      ...(i === 2 ? { blockedBy: ["LIN-1"] } : {}),
    });
  }
  return out;
}

export type ScheduleFn = (seconds: number, cb: () => void) => () => void;

/**
 * Deterministic mock Linear sync engine driven by PocketJS's \`after\` clock.
 *
 * Built-in deterministic test hooks:
 *   - \`LIN-2\`: first mutation fails with "503 Unavailable"; subsequent retry succeeds!
 *   - \`LIN-4\`: first non-forced mutation triggers a same-field server conflict (server sets priority="urgent", version=2)!
 *   - \`LIN-6\`: first non-forced mutation triggers a NON-overlapping server conflict (server sets assignee="ServerEve", version=2) for 3-way auto-merge!
 *   - \`LIN-3\`: seeded with \`blockedBy: ["LIN-1"]\` for dependency guard!
 *   - \`fetchView(view, filter)\`: "auth" takes 0.60s while "perf" takes 0.15s (tests stale response cancellation!).
 *   - Going offline queues mutations locally; reconnecting flushes queue AND emits a remote delta updating LIN-5!
 */
export class LinearSyncClient {
  private server = new Map<string, Issue>();
  private lin2FailedOnce = false;
  private lin4ConflictedOnce = false;
  private lin6ConflictedOnce = false;
  private offline = false;
  private queue: QueuedMutation[] = [];
  private nextOpId = 1;
  private deltaListeners = new Set<(issues: Issue[]) => void>();
  private queueListeners = new Set<(count: number) => void>();

  constructor(private readonly schedule: ScheduleFn, initial: readonly Issue[] = seedIssues()) {
    for (const issue of initial) {
      this.server.set(issue.id, { ...issue });
    }
  }

  getInitialSnapshot(): Issue[] {
    return [...this.server.values()].map((i) => ({ ...i }));
  }

  isOffline(): boolean {
    return this.offline;
  }

  pendingQueueCount(): number {
    return this.queue.length;
  }

  onRemoteDelta(fn: (issues: Issue[]) => void): () => void {
    this.deltaListeners.add(fn);
    return () => this.deltaListeners.delete(fn);
  }

  onQueueChange(fn: (count: number) => void): () => void {
    this.queueListeners.add(fn);
    return () => this.queueListeners.delete(fn);
  }

  private emitQueue(): void {
    const n = this.queue.length;
    for (const fn of this.queueListeners) fn(n);
  }

  /**
   * Async view query with deliberate out-of-order latencies:
   *   - filter === "auth" -> 0.60s (slow)
   *   - filter === "perf" -> 0.15s (fast)
   *   - filter === "all"  -> 0.10s
   */
  fetchView(
    view: ViewTab,
    filter: FilterTag,
    cb: (ids: string[]) => void,
  ): () => void {
    const delay = filter === "auth" ? 0.6 : filter === "perf" ? 0.15 : 0.1;
    return this.schedule(delay, () => {
      const ids: string[] = [];
      for (const issue of this.server.values()) {
        if (matchesView(issue, view) && matchesFilter(issue, filter)) {
          ids.push(issue.id);
        }
      }
      cb(ids);
    });
  }

  /**
   * Mutate an issue. If offline, enqueues locally and invokes \`onSettled\` once
   * reconnected. Otherwise settles after 0.35 virtual seconds.
   */
  mutateIssue(
    issueId: string,
    patch: IssuePatch,
    onSettled: (res: MutationResult) => void,
    opts?: { forceOverwrite?: boolean },
  ): number {
    const opId = this.nextOpId++;
    if (this.offline) {
      this.queue.push({ opId, issueId, patch, forceOverwrite: opts?.forceOverwrite });
      this.queuedCallbacks.set(opId, onSettled);
      this.emitQueue();
      return opId;
    }
    this.dispatchMutation({ opId, issueId, patch, forceOverwrite: opts?.forceOverwrite }, onSettled);
    return opId;
  }

  private queuedCallbacks = new Map<number, (res: MutationResult) => void>();

  private dispatchMutation(
    op: QueuedMutation,
    onSettled: (res: MutationResult) => void,
  ): void {
    this.schedule(0.35, () => {
      const current = this.server.get(op.issueId);
      if (!current) {
        onSettled({ ok: false, issueId: op.issueId, error: "Not found" });
        return;
      }

      // Deterministic failure injection on LIN-2 (first attempt fails, retry succeeds)
      if (op.issueId === "LIN-2" && !this.lin2FailedOnce) {
        this.lin2FailedOnce = true;
        onSettled({ ok: false, issueId: op.issueId, error: "503 Unavailable" });
        return;
      }

      // Deterministic conflict injection on LIN-4 (first non-forced attempt)
      if (op.issueId === "LIN-4" && !this.lin4ConflictedOnce && !op.forceOverwrite) {
        this.lin4ConflictedOnce = true;
        const remote: Issue = {
          ...current,
          priority: "urgent",
          assignee: "Carol",
          version: current.version + 1,
        };
        this.server.set(op.issueId, remote);
        onSettled({
          ok: false,
          issueId: op.issueId,
          error: "Conflict",
          conflictServerIssue: { ...remote },
        });
        return;
      }

      // Deterministic non-overlapping field conflict on LIN-6 (server changes assignee only -> 3-way auto-merge!)
      if (op.issueId === "LIN-6" && !this.lin6ConflictedOnce && !op.forceOverwrite) {
        this.lin6ConflictedOnce = true;
        const remote: Issue = {
          ...current,
          assignee: "ServerEve",
          version: current.version + 1,
        };
        this.server.set(op.issueId, remote);
        onSettled({
          ok: false,
          issueId: op.issueId,
          error: "Conflict",
          conflictServerIssue: { ...remote },
        });
        return;
      }

      const updated: Issue = {
        ...current,
        ...op.patch,
        version: current.version + 1,
      };
      this.server.set(op.issueId, updated);
      onSettled({ ok: true, issueId: op.issueId, issue: { ...updated } });
    });
  }

  /** Toggle offline mode. Reconnecting flushes all queued mutations and delivers a remote delta on LIN-5. */
  setOffline(nextOffline: boolean): void {
    if (this.offline === nextOffline) return;
    this.offline = nextOffline;
    if (!nextOffline) {
      const pending = this.queue.splice(0);
      this.emitQueue();
      for (const op of pending) {
        const cb = this.queuedCallbacks.get(op.opId);
        this.queuedCallbacks.delete(op.opId);
        this.dispatchMutation(op, (res) => cb?.(res));
      }
      // Deliver a simulated remote teammate edit on LIN-5 after reconnect
      this.schedule(0.25, () => {
        const lin5 = this.server.get("LIN-5");
        if (lin5) {
          const remote5: Issue = {
            ...lin5,
            assignee: "RemoteBob",
            priority: "urgent",
            version: lin5.version + 1,
          };
          this.server.set("LIN-5", remote5);
          for (const fn of this.deltaListeners) fn([{ ...remote5 }]);
        }
      });
    }
  }
}
`;

export const LINEAR_THEME_TS = `// Windows 98 Classic visual tokens for Pocket Linear (pure static PocketJS Tailwind classes,
// zero PocketUI runtime overhead). Never combine bevel-* with rounded* or use border-b/border-t.

export const WIN98 = {
  root: "w-full h-full bg-[#c0c0c0] overflow-hidden",
  panel: "absolute bg-[#c0c0c0] bevel-[#ffffff,#808080]",
  panelRaised: "absolute bg-[#c0c0c0] bevel-[#ffffff,#000000,#dfdfdf,#808080]",
  panelSunken: "absolute bg-[#ffffff] bevel-[#808080,#ffffff,#000000,#dfdfdf]",
  statusBar: "absolute bg-[#c0c0c0] bevel-[#808080,#ffffff]",
  statusWell: "absolute bg-[#dfdfdf] bevel-[#808080,#ffffff] flex-row items-center px-2",
  statusWellWarn: "absolute bg-[#ffffe1] bevel-[#808080,#ffffff] flex-row items-center px-2",
  titleBar: "absolute bg-gradient-to-r from-[#000080] to-[#1084d0] bevel-[#ffffff,#808080] flex-row items-center px-2",
  titleBarRow: "absolute bg-gradient-to-r from-[#000080] to-[#1084d0] flex-row items-center justify-between px-2",
  btn: "absolute bg-[#c0c0c0] bevel-[#ffffff,#000000,#dfdfdf,#808080] items-center justify-center",
  btnLeft: "absolute bg-[#c0c0c0] bevel-[#ffffff,#000000,#dfdfdf,#808080] flex-row items-center px-2",
  btnActive: "absolute bg-[#000080] bevel-[#808080,#ffffff,#000000,#dfdfdf] items-center justify-center",
  btnActiveLeft: "absolute bg-[#000080] bevel-[#808080,#ffffff,#000000,#dfdfdf] flex-row items-center px-2",
  btnDisabled: "absolute bg-[#c0c0c0] bevel-[#ffffff,#808080] items-center justify-center",
  btnDanger: "absolute bg-[#a00000] bevel-[#ffffff,#000000,#dfdfdf,#808080] items-center justify-center",
  btnWarnActive: "absolute bg-[#7a5c00] bevel-[#808080,#ffffff,#000000,#dfdfdf] items-center justify-center",
  rowEven: "absolute bg-[#ffffff] flex-col justify-center px-2 overflow-hidden",
  rowOdd: "absolute bg-[#f0f0e8] flex-col justify-center px-2 overflow-hidden",
  rowSelected: "absolute bg-[#000080] flex-col justify-center px-2 overflow-hidden",
  rowChecked: "absolute bg-[#1084d0] flex-col justify-center px-2 overflow-hidden",
  detailTitleWell: "absolute bg-[#ffffff] bevel-[#808080,#ffffff] flex-row items-center px-1.5 overflow-hidden",
  detailMetaRow: "absolute flex-row items-center px-1",
  errorBanner: "absolute bg-[#ffffe1] bevel-[#808080,#ffffff] flex-row items-center px-2 overflow-hidden",
  modalBackdrop: "absolute bg-[#000000]",
  modalWindow: "absolute bg-[#c0c0c0] bevel-[#ffffff,#000000,#dfdfdf,#808080]",
  modalItem: "absolute bg-[#c0c0c0] bevel-[#ffffff,#000000,#dfdfdf,#808080] flex-row items-center px-3",
  textPrimary: "text-xs font-bold text-[#000000]",
  textAccent: "text-xs font-bold text-[#000080]",
  textOnAccent: "text-xs font-bold text-white",
  textBody: "text-xs text-[#000000]",
  textMuted: "text-xs text-[#404040]",
  textDisabled: "text-xs text-[#808080]",
  textGood: "text-xs font-bold text-[#006400]",
  textWarn: "text-xs font-bold text-[#7a5c00]",
  textBad: "text-xs font-bold text-[#a00000]",
  textTitleHint: "text-[10px] font-bold text-[#ffffe1]",
  textTitleSynced: "text-[10px] font-bold text-[#ccffcc]",
  textTitleFailed: "text-[10px] font-bold text-[#ffcccc]",
  rowId: "text-[10px] font-bold text-[#000080]",
  rowIdSelected: "text-[10px] font-bold text-[#ffffe1]",
  rowTitle: "text-[10px] text-[#000000]",
  rowTitleSelected: "text-[10px] text-white",
} as const;
`;
