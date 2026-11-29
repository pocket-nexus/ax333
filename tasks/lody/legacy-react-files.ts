// Authentic distilled legacy React + Jotai + StyleX source slice from
// `https://github.com/lodyai/lody` (`packages/components/src/`) provided
// read-only in `legacy-react/` as the identical brownfield migration input
// across all 8 target frameworks.

export const LEGACY_REACT_FILES: Record<string, string> = {
  "legacy-react/atoms/sidebar-state.ts": `// Legacy Jotai atoms from LodyAI/Lody packages/components/src/atoms/sidebar-state.ts
import { atom } from "jotai";

export type SidebarOrganizeMode = "workspace" | "status";
export type MachineOsFilter = "all" | "darwin" | "linux";
export type RightPanelMode = "none" | "diff";

export const sidebarOrganizeModeAtom = atom<SidebarOrganizeMode>("workspace");
export const sidebarMachineFilterAtom = atom<MachineOsFilter>("all");
export const collapsedOpenedBySessionsAtom = atom<Record<string, boolean>>({});
export const activeSessionIdAtom = atom<string>("sess-1");
export const rightPanelModeAtom = atom<RightPanelMode>("none");
`,

  "legacy-react/atoms/session-send-status.ts": `// Legacy Jotai atoms from LodyAI/Lody packages/components/src/atoms/session-send-status.ts
import { atom } from "jotai";

export type SessionSendPhase = "idle" | "sending" | "queued" | "failed";

export interface PendingSessionSend {
  id: string;
  sessionId: string;
  text: string;
  phase: "queued" | "sending" | "failed";
}

export const sessionSendStatusesAtom = atom<Record<string, SessionSendPhase>>({});
export const pendingSessionSendsAtom = atom<Record<string, PendingSessionSend[]>>({});

export function isQueueBoundSend(phase: SessionSendPhase): boolean {
  return phase === "sending" || phase === "queued";
}
`,

  "legacy-react/components/sidebar-machine-card.tsx": `// Legacy React + StyleX component distilled from LodyAI/Lody sidebar-machine-card.tsx
import React from "react";
import type { LodyMachine } from "../../src/domain/lody-transport.ts";

const OS_LABELS: Record<string, string> = {
  darwin: "macOS",
  linux: "Linux",
  win32: "Windows",
};

export function SidebarMachineCard({ machine }: { machine: LodyMachine }) {
  return (
    <div className="lody-machine-card">
      <span className="lody-machine-name">{machine.name}</span>
      <span className="lody-machine-os">{OS_LABELS[machine.os] ?? machine.os}</span>
      <span className={machine.online ? "status-online" : "status-offline"}>
        {machine.online ? "Online" : "Offline"}
      </span>
    </div>
  );
}
`,

  "legacy-react/components/session-list.tsx": `// Legacy React + Jotai component distilled from LodyAI/Lody session-list.tsx & sidebar-navigation-model.ts
import React from "react";
import { useAtom } from "jotai";
import {
  activeSessionIdAtom,
  collapsedOpenedBySessionsAtom,
  sidebarOrganizeModeAtom,
} from "../atoms/sidebar-state.ts";
import type { LodySession } from "../../src/domain/lody-transport.ts";

export function statusBadge(status: LodySession["executionState"]): string {
  if (status === "busy") return "[RUN]";
  if (status === "approval") return "[ASK]";
  if (status === "failed") return "[ERR]";
  return "[IDL]";
}

export function buildVisibleSessionRows(
  sessions: readonly LodySession[],
  organizeMode: "workspace" | "status",
  collapsedByOpener: Record<string, boolean>,
): Array<{ session: LodySession; depth: number; hasChildren: boolean; collapsed: boolean }> {
  const active = sessions.filter((s) => !s.archived);
  if (organizeMode === "status") {
    const rank = { approval: 0, busy: 1, failed: 2, idle: 3 };
    return [...active]
      .sort((a, b) => rank[a.executionState] - rank[b.executionState])
      .map((session) => ({ session, depth: 0, hasChildren: false, collapsed: false }));
  }
  const byParent = new Map<string, LodySession[]>();
  const roots: LodySession[] = [];
  for (const s of active) {
    if (s.openedByRowSessionId) {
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

export function SessionList({ sessions }: { sessions: readonly LodySession[] }) {
  const [organizeMode, setOrganizeMode] = useAtom(sidebarOrganizeModeAtom);
  const [collapsed, setCollapsed] = useAtom(collapsedOpenedBySessionsAtom);
  const [activeId, setActiveId] = useAtom(activeSessionIdAtom);
  const rows = buildVisibleSessionRows(sessions, organizeMode, collapsed);

  return (
    <aside>
      <button onClick={() => setOrganizeMode(organizeMode === "workspace" ? "status" : "workspace")}>
        {organizeMode === "workspace" ? "By Space" : "By Status"}
      </button>
      {rows.map(({ session, depth, hasChildren, collapsed: isCol }) => (
        <div key={session.id} data-active={session.id === activeId} style={{ paddingLeft: depth * 12 }}>
          {hasChildren && (
            <button onClick={() => setCollapsed({ ...collapsed, [session.id]: !isCol })}>
              {isCol ? ">" : "v"}
            </button>
          )}
          <span onClick={() => setActiveId(session.id)}>
            {statusBadge(session.executionState)} {session.title}
          </span>
        </div>
      ))}
    </aside>
  );
}
`,

  "legacy-react/components/chat/chat-workspace.tsx": `// Legacy React + Jotai chat workspace distilled from LodyAI/Lody chat-composer & session-pending-messages
import React, { useState } from "react";
import { useAtom } from "jotai";
import { activeSessionIdAtom, rightPanelModeAtom } from "../../atoms/sidebar-state.ts";
import { pendingSessionSendsAtom } from "../../atoms/session-send-status.ts";
import type { LodySession, LodyTransport } from "../../../src/domain/lody-transport.ts";

export function ChatWorkspace({
  sessions,
  transport,
}: {
  sessions: readonly LodySession[];
  transport: LodyTransport;
}) {
  const [activeId] = useAtom(activeSessionIdAtom);
  const [rightPanel, setRightPanel] = useAtom(rightPanelModeAtom);
  const [pendingMap] = useAtom(pendingSessionSendsAtom);
  const [toolExpanded, setToolExpanded] = useState(false);

  const session = sessions.find((s) => s.id === activeId) ?? sessions[0];
  if (!session) return null;
  const queued = pendingMap[session.id] ?? [];

  return (
    <main>
      <header>
        <h2>{session.title}</h2>
        <button onClick={() => setRightPanel(rightPanel === "diff" ? "none" : "diff")}>Diff</button>
      </header>
      <section className="transcript">
        {session.messages.map((m) => (
          <div key={m.id}>{m.role}: {m.text}</div>
        ))}
        {session.toolCall && (
          <div className="tool-card">
            <button onClick={() => setToolExpanded(!toolExpanded)}>
              {toolExpanded ? "v" : ">"} Tool: {session.toolCall.name} ({session.toolCall.status})
            </button>
            {toolExpanded && <pre>{session.toolCall.output}</pre>}
          </div>
        )}
        {session.pendingApproval && (
          <div className="approval-card">
            <span>Approval: {session.pendingApproval.action}</span>
            <button onClick={() => transport.resolveApproval(session.id, true)}>Approve</button>
            <button onClick={() => transport.resolveApproval(session.id, false)}>Deny</button>
          </div>
        )}
        {queued.length > 0 && (
          <div className="pending-queue">
            <span>Queued ({queued.length}): {queued[0]!.text}</span>
            <button onClick={() => transport.withdrawQueued(session.id, queued[0]!.id)}>Withdraw</button>
          </div>
        )}
      </section>
      <footer>
        <button onClick={() => transport.sendTurn(session.id, "Check failing test")}>Send Turn</button>
        <button onClick={() => transport.queueTurn(session.id, "Follow-up lint")}>Queue Turn</button>
      </footer>
      {rightPanel === "diff" && (
        <aside className="diff-panel">
          <h3>Diff ({session.diffFiles.length})</h3>
          {session.diffFiles.map((f) => (
            <div key={f.path}>{f.path} +{f.added} -{f.removed}</div>
          ))}
        </aside>
      )}
    </main>
  );
}
`,
};
