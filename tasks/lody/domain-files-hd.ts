// hd-lang v0.0.11 ports of the Pocket Lody shared domain modules:
// the same 480x272 geometry, the same deterministic session transport (seed
// data, 6-chunk virtual-clock streaming, approvals, queue, archive, sub-tabs,
// visible-row builder) and the Mac OS X Aqua style helpers over `@host trait Ui`.

export const LODY_DOMAIN_MOD_HD = `pub use pkg.domain.{metrics, transport, theme}
`;

export const LODY_METRICS_HD = `# Fixed 480x272 layout constants for Pocket Lody (native PSP landscape).

use pkg.ui.{Rect}

pub let SCREEN_W: i32 = 480
pub let SCREEN_H: i32 = 272
pub let SIDEBAR_W: i32 = 148
pub let HEADER_H: i32 = 28
pub let COMPOSER_H: i32 = 34
pub let RIGHT_PANEL_W: i32 = 132
pub let SESSION_ROW_H: i32 = 24
pub let SESSION_TREE_TOGGLE_X: i32 = 16

pub let ORGANIZE_BTN_RECT: Rect = Rect { x: 4, y: 4, w: 68, h: 20 }
pub let MACHINE_FILTER_RECT: Rect = Rect { x: 76, y: 4, w: 68, h: 20 }
pub let APPROVE_ALL_RECT: Rect = Rect { x: 4, y: 246, w: 140, h: 22 }

pub let PIN_SPLIT_BTN_RECT: Rect = Rect { x: 262, y: 4, w: 46, h: 20 }
pub let NEW_TAB_BTN_RECT: Rect = Rect { x: 312, y: 4, w: 52, h: 20 }
pub let DIFF_TAB_BTN_RECT: Rect = Rect { x: 368, y: 4, w: 50, h: 20 }
pub let ARCHIVE_BTN_RECT: Rect = Rect { x: 422, y: 4, w: 54, h: 20 }

pub let TOOL_TOGGLE_RECT: Rect = Rect { x: 156, y: 92, w: 184, h: 22 }
pub let APPROVE_BTN_RECT: Rect = Rect { x: 156, y: 158, w: 84, h: 24 }
pub let DENY_BTN_RECT: Rect = Rect { x: 246, y: 158, w: 84, h: 24 }
pub let WITHDRAW_BTN_RECT: Rect = Rect { x: 266, y: 210, w: 72, h: 22 }

pub let SEND_TURN_RECT: Rect = Rect { x: 156, y: 240, w: 88, h: 26 }
pub let QUEUE_TURN_RECT: Rect = Rect { x: 250, y: 240, w: 92, h: 26 }
pub let UNDO_ARCHIVE_RECT: Rect = Rect { x: 348, y: 240, w: 124, h: 26 }

pub fn diff_accept_rect(index: i32) -> Rect:
    Rect { x: 356, y: 74 + index * 46, w: 54, h: 20 }

pub fn diff_reject_rect(index: i32) -> Rect:
    Rect { x: 416, y: 74 + index * 46, w: 54, h: 20 }

pub fn session_row_rect(visible_index: i32) -> Rect:
    Rect {
        x: 4,
        y: 54 + visible_index * SESSION_ROW_H,
        w: SIDEBAR_W - 8,
        h: SESSION_ROW_H,
    }
`;

export const LODY_TRANSPORT_HD = `# Deterministic lightweight Lody session transport driven by virtual clock \`now_ms\`.
# Call \`transport.poll(ui.tick_ms())\` each frame: it returns an empty list when idle
# so idle frames perform 0 UI ops.

pub let MAX_MESSAGES: usize = 48
pub let STREAM_CHUNK_INTERVAL_MS: i32 = 80
pub let STREAM_CHUNK_COUNT: i32 = 6

@derive(Eq)
pub enum ExecutionState:
    Idle
    Busy
    Approval
    Failed

@derive(Eq)
pub enum SidebarOrganizeMode:
    Workspace
    Status

@derive(Eq)
pub enum MachineOsFilter:
    All
    Darwin
    Linux

@derive(Eq)
pub enum MachineOs:
    Darwin
    Linux

@derive(Eq)
pub enum MessageRole:
    User
    Assistant

@derive(Eq)
pub enum PendingPhase:
    Queued
    Sending

@derive(Eq)
pub enum TransportEventKind:
    StreamChunk
    StreamDone

pub struct LodyMachine:
    pub id: string
    pub name: string
    pub os: MachineOs
    pub online: bool

pub struct LodyMessage:
    pub id: string
    pub role: MessageRole
    pub text: string
    pub streaming: bool

pub struct LodyToolCall:
    pub name: string
    pub running: bool
    pub output: string

pub struct LodyApproval:
    pub id: string
    pub action: string
    pub target: string

pub struct LodyDiffFile:
    pub path: string
    pub added: i32
    pub removed: i32

pub struct PendingSend:
    pub id: string
    pub session_id: string
    pub text: string
    pub phase: PendingPhase

pub struct LodySession:
    pub id: string
    pub title: string
    pub machine_id: string
    pub execution_state: ExecutionState
    pub opened_by_row_session_id: string
    pub archived: bool
    pub messages: List[LodyMessage]
    pub tool_call: LodyToolCall?
    pub pending_approval: LodyApproval?
    pub diff_files: List[LodyDiffFile]

pub struct VisibleRow:
    pub session_index: i32
    pub session_id: string
    pub depth: i32
    pub has_children: bool
    pub collapsed: bool

pub struct TransportEvent:
    pub kind: TransportEventKind
    pub session_id: string
    pub message_id: string
    pub chunk: string

struct ScheduledChunk:
    due_ms: i32
    session_id: string
    message_id: string
    chunk_idx: i32

pub struct LodyTransport:
    pub machines: List[LodyMachine]
    pub sessions: List[LodySession]
    pub pending_sends: List[PendingSend]
    scheduled: List[ScheduledChunk]
    next_id: i32

pub fn is_id_in(ids: &List[string], id: string) -> bool:
    for i in 0..ids.len():
        if ids[i] == id:
            return true
    false

pub fn toggle_id(ids: &mut List[string], id: string) -> bool:
    for i in 0..ids.len():
        if ids[i] == id:
            _ := ids.remove(i)
            return false
    ids.push(id)
    true

pub fn status_badge(status: ExecutionState) -> string:
    match status:
        .Busy => "[RUN]"
        .Approval => "[ASK]"
        .Failed => "[ERR]"
        .Idle => "[IDL]"

fn status_rank(status: ExecutionState) -> i32:
    match status:
        .Approval => 0
        .Busy => 1
        .Failed => 2
        .Idle => 3

fn stream_chunk_text(idx: i32) -> string:
    if idx == 0:
        return "Analyzing "
    if idx == 1:
        return "failing "
    if idx == 2:
        return "assertions "
    if idx == 3:
        return "in "
    if idx == 4:
        return "auth.ts "
    "— Done!"

fn find_machine_os(machines: &List[LodyMachine], machine_id: string) -> MachineOs?:
    for i in 0..machines.len():
        if machines[i].id == machine_id:
            return .Some(machines[i].os)
    .None

pub fn build_visible_session_rows(
    sessions: &List[LodySession],
    machines: &List[LodyMachine],
    organize_mode: SidebarOrganizeMode,
    machine_filter: MachineOsFilter,
    collapsed_openers: &List[string],
) -> List[VisibleRow]:
    let mut filtered_indices: List[usize] = []
    for i in 0..sessions.len():
        s := &sessions[i]
        if s.archived:
            continue
        let mut keep: bool = true
        if machine_filter != .All:
            match find_machine_os(machines, s.machine_id):
                .Some(os) =>
                    if machine_filter == .Darwin && os != .Darwin:
                        keep = false
                    if machine_filter == .Linux && os != .Linux:
                        keep = false
                .None =>
                    keep = false
        if keep:
            filtered_indices.push(i)

    let mut rows: List[VisibleRow] = []
    if organize_mode == .Status:
        for rank_u in 0..4:
            rank := i32(rank_u)
            for fi in 0..filtered_indices.len():
                s_idx := filtered_indices[fi]
                s := &sessions[s_idx]
                if status_rank(s.execution_state) == rank:
                    rows.push(VisibleRow {
                        session_index: i32(s_idx),
                        session_id: s.id,
                        depth: 0,
                        has_children: false,
                        collapsed: false,
                    })
        return rows

    for fi in 0..filtered_indices.len():
        root_idx := filtered_indices[fi]
        root := &sessions[root_idx]
        let mut is_child: bool = false
        if root.opened_by_row_session_id != "":
            for fj in 0..filtered_indices.len():
                if sessions[filtered_indices[fj]].id == root.opened_by_row_session_id:
                    is_child = true
                    break
        if is_child:
            continue

        let mut kids: i32 = 0
        for fj in 0..filtered_indices.len():
            if sessions[filtered_indices[fj]].opened_by_row_session_id == root.id:
                kids = kids + 1

        collapsed := is_id_in(collapsed_openers, root.id)
        rows.push(VisibleRow {
            session_index: i32(root_idx),
            session_id: root.id,
            depth: 0,
            has_children: kids > 0,
            collapsed: collapsed,
        })
        if !collapsed:
            for fj in 0..filtered_indices.len():
                child_idx := filtered_indices[fj]
                child := &sessions[child_idx]
                if child.opened_by_row_session_id == root.id:
                    rows.push(VisibleRow {
                        session_index: i32(child_idx),
                        session_id: child.id,
                        depth: 1,
                        has_children: false,
                        collapsed: false,
                    })
    rows

fn push_message_capped(msgs: &mut List[LodyMessage], msg: LodyMessage) -> void:
    if msgs.len() >= MAX_MESSAGES:
        _ := msgs.remove(0)
    msgs.push(msg)

pub fn create_lody_transport() -> LodyTransport:
    let machines: List[LodyMachine] = [
        LodyMachine { id: "mac-studio", name: "Mac Studio", os: .Darwin, online: true },
        LodyMachine { id: "linux-gpu", name: "Linux GPU", os: .Linux, online: false },
    ]
    let sessions: List[LodySession] = [
        LodySession {
            id: "sess-1",
            title: "Refactor auth",
            machine_id: "mac-studio",
            execution_state: .Approval,
            opened_by_row_session_id: "",
            archived: false,
            messages: [
                LodyMessage { id: "m1", role: .User, text: "Migrate token refresh middleware", streaming: false },
                LodyMessage { id: "m2", role: .Assistant, text: "Updated auth middleware and ran unit tests.", streaming: false },
            ],
            tool_call: .Some(LodyToolCall {
                name: "run_tests",
                running: false,
                output: "18/18 auth tests passed in 140ms",
            }),
            pending_approval: .Some(LodyApproval {
                id: "apr-1",
                action: "deploy_staging",
                target: "auth-service",
            }),
            diff_files: [
                LodyDiffFile { path: "src/auth.ts", added: 42, removed: 11 },
                LodyDiffFile { path: "src/token.ts", added: 19, removed: 4 },
            ],
        },
        LodySession {
            id: "sess-1a",
            title: "Auth sub-tab",
            machine_id: "mac-studio",
            execution_state: .Busy,
            opened_by_row_session_id: "sess-1",
            archived: false,
            messages: [
                LodyMessage { id: "m3", role: .User, text: "Inspect OAuth redirect logs", streaming: false },
                LodyMessage { id: "m4", role: .Assistant, text: "Scanning redirect traces...", streaming: false },
            ],
            tool_call: .None,
            pending_approval: .None,
            diff_files: [
                LodyDiffFile { path: "src/oauth.ts", added: 7, removed: 2 },
            ],
        },
        LodySession {
            id: "sess-2",
            title: "Fix GPU OOM",
            machine_id: "linux-gpu",
            execution_state: .Approval,
            opened_by_row_session_id: "",
            archived: false,
            messages: [
                LodyMessage { id: "m5", role: .User, text: "Lower batch size on worker 2", streaming: false },
                LodyMessage { id: "m6", role: .Assistant, text: "Ready to restart worker pool.", streaming: false },
            ],
            tool_call: .None,
            pending_approval: .Some(LodyApproval {
                id: "apr-2",
                action: "restart_gpu_pool",
                target: "linux-gpu",
            }),
            diff_files: [
                LodyDiffFile { path: "worker/pool.py", added: 12, removed: 3 },
            ],
        },
        LodySession {
            id: "sess-3",
            title: "Eval harness",
            machine_id: "mac-studio",
            execution_state: .Idle,
            opened_by_row_session_id: "",
            archived: false,
            messages: [
                LodyMessage { id: "m7", role: .User, text: "Add PSP 333MHz gate", streaming: false },
                LodyMessage { id: "m8", role: .Assistant, text: "PSP bench gate wired cleanly.", streaming: false },
            ],
            tool_call: .None,
            pending_approval: .None,
            diff_files: [
                LodyDiffFile { path: "eval/psp-gate.ts", added: 88, removed: 0 },
            ],
        },
        LodySession {
            id: "sess-4",
            title: "Lint CI job",
            machine_id: "linux-gpu",
            execution_state: .Failed,
            opened_by_row_session_id: "",
            archived: false,
            messages: [
                LodyMessage { id: "m9", role: .User, text: "Check ESLint rules", streaming: false },
                LodyMessage { id: "m10", role: .Assistant, text: "Failed: remote host offline.", streaming: false },
            ],
            tool_call: .None,
            pending_approval: .None,
            diff_files: [],
        },
    ]
    LodyTransport {
        machines: machines,
        sessions: sessions,
        pending_sends: [],
        scheduled: [],
        next_id: 100,
    }

impl LodyTransport:
    pub fn has_pending_chunks(&self) -> bool:
        !self.scheduled.is_empty()

    pub fn find_session_index(&self, session_id: string) -> i32:
        for i in 0..self.sessions.len():
            if self.sessions[i].id == session_id:
                return i32(i)
        -1

    pub fn pending_sends_for(&self, session_id: string) -> List[PendingSend]:
        let mut out: List[PendingSend] = []
        for i in 0..self.pending_sends.len():
            if self.pending_sends[i].session_id == session_id:
                out.push(self.pending_sends[i])
        out

    pub fn pending_approval_count(&self) -> i32:
        let mut count: i32 = 0
        for i in 0..self.sessions.len():
            s := &self.sessions[i]
            if !s.archived:
                match s.pending_approval:
                    .Some(_) =>
                        count = count + 1
                    .None =>
                        pass
        count

    pub fn visible_rows(
        &self,
        organize_mode: SidebarOrganizeMode,
        machine_filter: MachineOsFilter,
        collapsed_openers: &List[string],
    ) -> List[VisibleRow]:
        build_visible_session_rows(
            &self.sessions,
            &self.machines,
            organize_mode,
            machine_filter,
            collapsed_openers,
        )

    # Advance scheduled streaming chunks up to \`now_ms\`. Returns an empty list
    # immediately when idle so callers emit 0 UI ops on idle frames.
    pub fn poll(&mut self, now_ms: i32) -> List[TransportEvent]:
        if self.scheduled.is_empty():
            return []

        let mut events: List[TransportEvent] = []
        let mut remaining: List[ScheduledChunk] = []
        for i in 0..self.scheduled.len():
            item := self.scheduled[i]
            if item.due_ms <= now_ms:
                s_idx := self.find_session_index(item.session_id)
                if s_idx >= 0:
                    su := usize(s_idx)
                    let mut sess = self.sessions[su]
                    let mut found_msg: bool = false
                    chunk := stream_chunk_text(item.chunk_idx)
                    for m_idx in 0..sess.messages.len():
                        if sess.messages[m_idx].id == item.message_id:
                            let mut msg = sess.messages[m_idx]
                            msg.text = msg.text + chunk
                            if item.chunk_idx == STREAM_CHUNK_COUNT - 1:
                                msg.streaming = false
                            sess.messages[m_idx] = msg
                            found_msg = true
                            break
                    if found_msg:
                        let kind: TransportEventKind = if item.chunk_idx == STREAM_CHUNK_COUNT - 1:
                            match sess.pending_approval:
                                .Some(_) =>
                                    sess.execution_state = .Approval
                                .None =>
                                    sess.execution_state = .Idle
                            .StreamDone
                        else:
                            .StreamChunk
                        self.sessions[su] = sess
                        events.push(TransportEvent {
                            kind: kind,
                            session_id: item.session_id,
                            message_id: item.message_id,
                            chunk: chunk,
                        })
            else:
                remaining.push(item)

        self.scheduled = remaining
        events

    pub fn send_turn(&mut self, session_id: string, text: string, now_ms: i32) -> bool:
        s_idx := self.find_session_index(session_id)
        if s_idx < 0:
            return false
        su := usize(s_idx)
        user_id := "m-\${self.next_id}"
        self.next_id = self.next_id + 1
        asst_id := "m-\${self.next_id}"
        self.next_id = self.next_id + 1

        let mut sess = self.sessions[su]
        sess.execution_state = .Busy
        push_message_capped(
            &mut sess.messages,
            LodyMessage { id: user_id, role: .User, text: text, streaming: false },
        )
        push_message_capped(
            &mut sess.messages,
            LodyMessage { id: asst_id, role: .Assistant, text: "", streaming: true },
        )
        self.sessions[su] = sess

        for idx_u in 0..usize(STREAM_CHUNK_COUNT):
            idx := i32(idx_u)
            self.scheduled.push(ScheduledChunk {
                due_ms: now_ms + STREAM_CHUNK_INTERVAL_MS * (idx + 1),
                session_id: session_id,
                message_id: asst_id,
                chunk_idx: idx,
            })
        true

    pub fn queue_turn(&mut self, session_id: string, text: string) -> string:
        qid := "q-\${self.next_id}"
        self.next_id = self.next_id + 1
        self.pending_sends.push(PendingSend {
            id: qid,
            session_id: session_id,
            text: text,
            phase: .Queued,
        })
        qid

    pub fn withdraw_queued(&mut self, session_id: string, send_id: string) -> bool:
        let mut kept: List[PendingSend] = []
        let mut removed: bool = false
        for i in 0..self.pending_sends.len():
            item := self.pending_sends[i]
            if item.session_id == session_id && item.id == send_id:
                removed = true
            else:
                kept.push(item)
        self.pending_sends = kept
        removed

    pub fn resolve_approval(&mut self, session_id: string, approved: bool) -> bool:
        s_idx := self.find_session_index(session_id)
        if s_idx < 0:
            return false
        su := usize(s_idx)
        let mut sess = self.sessions[su]
        let action: string = match sess.pending_approval:
            .Some(apr) => apr.action
            .None => return false
        sess.pending_approval = .None
        sess.execution_state = .Idle
        msg_id := "m-\${self.next_id}"
        self.next_id = self.next_id + 1
        msg_text := if approved: "Approved: " + action else: "Denied: " + action
        push_message_capped(
            &mut sess.messages,
            LodyMessage { id: msg_id, role: .Assistant, text: msg_text, streaming: false },
        )
        self.sessions[su] = sess
        true

    pub fn approve_all_pending(&mut self) -> i32:
        let mut count: i32 = 0
        for i in 0..self.sessions.len():
            let mut sess = self.sessions[i]
            if sess.archived:
                continue
            match sess.pending_approval:
                .Some(apr) =>
                    sess.pending_approval = .None
                    sess.execution_state = .Idle
                    msg_id := "m-\${self.next_id}"
                    self.next_id = self.next_id + 1
                    push_message_capped(
                        &mut sess.messages,
                        LodyMessage {
                            id: msg_id,
                            role: .Assistant,
                            text: "Approved: " + apr.action,
                            streaming: false,
                        },
                    )
                    self.sessions[i] = sess
                    count = count + 1
                .None =>
                    pass
        count

    pub fn set_archived(&mut self, session_id: string, archived: bool) -> bool:
        s_idx := self.find_session_index(session_id)
        if s_idx < 0:
            return false
        su := usize(s_idx)
        let mut sess = self.sessions[su]
        sess.archived = archived
        self.sessions[su] = sess
        true

    pub fn spawn_child_session(&mut self, parent_session_id: string) -> string:
        p_idx := self.find_session_index(parent_session_id)
        if p_idx < 0:
            return ""
        parent := &self.sessions[usize(p_idx)]
        root_id := if parent.opened_by_row_session_id != "":
            parent.opened_by_row_session_id
        else:
            parent.id
        machine_id := parent.machine_id

        let mut child_num: i32 = 1
        for i in 0..self.sessions.len():
            x := &self.sessions[i]
            if x.opened_by_row_session_id == root_id && x.title.starts_with("Sub-tab"):
                child_num = child_num + 1

        child_id := "sess-sub-\${self.next_id}"
        self.next_id = self.next_id + 1
        title := "Sub-tab \${child_num}"
        msg_id := "m-\${self.next_id}"
        self.next_id = self.next_id + 1
        msg_text := "Spawned Sub-tab \${child_num}"

        self.sessions.push(LodySession {
            id: child_id,
            title: title,
            machine_id: machine_id,
            execution_state: .Idle,
            opened_by_row_session_id: root_id,
            archived: false,
            messages: [
                LodyMessage { id: msg_id, role: .Assistant, text: msg_text, streaming: false },
            ],
            tool_call: .None,
            pending_approval: .None,
            diff_files: [],
        })
        child_id
`;

export const LODY_THEME_HD = `# Mac OS X Aqua visual tokens for Pocket Lody over \`@host trait Ui\`.
# Apply these style helpers to LVGL objects created via \`ui.create_box\` / \`ui.create_label\`.

use pkg.ui.{
    Ui,
    GRAD_VER,
    FLEX_ROW,
    FLEX_START,
    FLEX_CENTER,
}

# Core Aqua palette constants
pub let COLOR_ROOT: i32 = 0xececec
pub let COLOR_SIDEBAR: i32 = 0xe6edf5
pub let COLOR_SIDEBAR_DIVIDER: i32 = 0xa8b4c4
pub let COLOR_MACHINE_STRIP: i32 = 0xdce6f2
pub let COLOR_WORKSPACE: i32 = 0xffffff
pub let COLOR_DIFF_PANEL: i32 = 0xf4f6f9
pub let COLOR_TEXT_DARK: i32 = 0x141414
pub let COLOR_TEXT_MUTED: i32 = 0x334155
pub let COLOR_TEXT_DISCLOSURE: i32 = 0x5a6b82
pub let COLOR_TEXT_ON_BLUE: i32 = 0xffffff
pub let COLOR_TEXT_USER_BUBBLE: i32 = 0x0f294a
pub let COLOR_TEXT_ACCENT: i32 = 0x1e5cb3
pub let COLOR_TEXT_GOOD: i32 = 0x1f7a1f
pub let COLOR_TEXT_WARN: i32 = 0x9a6300
pub let COLOR_TEXT_APPROVAL: i32 = 0x7c4a00
pub let COLOR_TEXT_BAD: i32 = 0xc8281c

# Surface style helpers (mirroring LODY_THEME_TS / LODY_THEME_C token by token)

pub fn aqua_root(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_color(obj, 0xececec, 255)
    ui.set_clip_corner(obj, 1)

pub fn aqua_sidebar(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_color(obj, 0xe6edf5, 255)

pub fn aqua_sidebar_divider(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_color(obj, 0xa8b4c4, 255)

pub fn aqua_machine_strip(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_color(obj, 0xdce6f2, 255)
    ui.set_border(obj, 1, 0xb8c4d4)

pub fn aqua_chrome_bar(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_grad3(obj, 0xf0f0f0, 0xdadada, 0xbcbcbc, GRAD_VER)

pub fn aqua_footer_bar(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_grad3(obj, 0xeaeaea, 0xd8d8d8, 0xc2c2c2, GRAD_VER)
    ui.set_border(obj, 1, 0xa8a8a8)

pub fn aqua_workspace(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_color(obj, 0xffffff, 255)

pub fn aqua_diff_panel(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_color(obj, 0xf4f6f9, 255)
    ui.set_border(obj, 1, 0xb8b8b8)

pub fn aqua_diff_header(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_grad(obj, 0xececec, 0xd2d2d2, GRAD_VER)
    ui.set_pad(obj, 8, 8, 0, 0)
    ui.set_flex(obj, FLEX_ROW, FLEX_START, FLEX_CENTER)

pub fn aqua_diff_row(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_color(obj, 0xffffff, 255)
    ui.set_border(obj, 1, 0xcfd9e6)
    ui.set_radius(obj, 4)
    ui.set_pad(obj, 6, 6, 0, 0)
    ui.set_flex(obj, FLEX_ROW, FLEX_START, FLEX_CENTER)
    ui.set_clip_corner(obj, 1)

pub fn aqua_pill_glass(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_grad3(obj, 0xfbfbfb, 0xdcdcdc, 0xececec, GRAD_VER)
    ui.set_border(obj, 1, 0x8c8c8c)
    ui.set_radius(obj, 10)
    ui.set_flex(obj, FLEX_ROW, FLEX_CENTER, FLEX_CENTER)

pub fn aqua_pill_glass_shadow(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    aqua_pill_glass(obj)
    ui.set_shadow(obj, 4, 1, 51)

pub fn aqua_pill_blue(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_grad3(obj, 0x9ccdf8, 0x3b8ce6, 0x58a8f0, GRAD_VER)
    ui.set_border(obj, 1, 0x2b58a4)
    ui.set_radius(obj, 10)
    ui.set_flex(obj, FLEX_ROW, FLEX_CENTER, FLEX_CENTER)

pub fn aqua_pill_blue_shadow(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    aqua_pill_blue(obj)
    ui.set_shadow(obj, 4, 1, 51)

pub fn aqua_pill_warn_shadow(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_grad3(obj, 0xfde68a, 0xf59e0b, 0xd97706, GRAD_VER)
    ui.set_border(obj, 1, 0xb4690e)
    ui.set_radius(obj, 10)
    ui.set_flex(obj, FLEX_ROW, FLEX_CENTER, FLEX_CENTER)
    ui.set_shadow(obj, 4, 1, 51)

pub fn aqua_session_row(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_color(obj, 0xf5f8fc, 255)
    ui.set_border(obj, 1, 0xcfd9e6)
    ui.set_radius(obj, 5)
    ui.set_clip_corner(obj, 1)

pub fn aqua_session_row_active(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_grad3(obj, 0x5b92e5, 0x3974cf, 0x2860b8, GRAD_VER)
    ui.set_border(obj, 1, 0x2453a0)
    ui.set_radius(obj, 5)
    ui.set_clip_corner(obj, 1)

pub fn aqua_bubble_user(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_grad3(obj, 0xdceeff, 0xc7e1ff, 0xb5d6ff, GRAD_VER)
    ui.set_border(obj, 1, 0x7eb0e8)
    ui.set_radius(obj, 8)
    ui.set_pad(obj, 8, 8, 0, 0)
    ui.set_flex(obj, FLEX_ROW, FLEX_START, FLEX_CENTER)
    ui.set_clip_corner(obj, 1)

pub fn aqua_bubble_assistant(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_grad3(obj, 0xffffff, 0xf5f5f5, 0xeaeaea, GRAD_VER)
    ui.set_border(obj, 1, 0xc8c8c8)
    ui.set_radius(obj, 8)
    ui.set_pad(obj, 8, 8, 0, 0)
    ui.set_flex(obj, FLEX_ROW, FLEX_START, FLEX_CENTER)
    ui.set_clip_corner(obj, 1)

pub fn aqua_tool_bar(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_grad(obj, 0xf4f7fb, 0xe1e8f2, GRAD_VER)
    ui.set_border(obj, 1, 0xb0bccb)
    ui.set_radius(obj, 6)
    ui.set_pad(obj, 8, 8, 0, 0)
    ui.set_flex(obj, FLEX_ROW, FLEX_START, FLEX_CENTER)
    ui.set_clip_corner(obj, 1)

pub fn aqua_tool_output(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_color(obj, 0xf8fafc, 255)
    ui.set_border(obj, 1, 0xc4d0df)
    ui.set_radius(obj, 5)
    ui.set_pad(obj, 8, 8, 0, 0)
    ui.set_flex(obj, FLEX_ROW, FLEX_START, FLEX_CENTER)
    ui.set_clip_corner(obj, 1)

pub fn aqua_approval_card(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_grad(obj, 0xfffbe8, 0xfdf1c4, GRAD_VER)
    ui.set_border(obj, 1, 0xd4a24c)
    ui.set_radius(obj, 8)
    ui.set_shadow(obj, 4, 1, 51)

pub fn aqua_queued_card(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_bg_grad(obj, 0xedf5ff, 0xdcebff, GRAD_VER)
    ui.set_border(obj, 1, 0x82b0e8)
    ui.set_radius(obj, 8)

# Text style helpers

pub fn aqua_text_title(lbl: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(lbl, 0x141414, 12, 0)

pub fn aqua_text_body(lbl: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(lbl, 0x141414, 10, 0)

pub fn aqua_text_bold(lbl: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(lbl, 0x141414, 10, 0)

pub fn aqua_text_muted(lbl: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(lbl, 0x334155, 10, 0)

pub fn aqua_text_disclosure(lbl: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(lbl, 0x5a6b82, 10, 0)

pub fn aqua_text_on_blue(lbl: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(lbl, 0xffffff, 10, 0)

pub fn aqua_text_user_bubble(lbl: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(lbl, 0x0f294a, 10, 0)

pub fn aqua_text_accent(lbl: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(lbl, 0x1e5cb3, 10, 0)

pub fn aqua_text_good(lbl: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(lbl, 0x1f7a1f, 10, 0)

pub fn aqua_text_warn(lbl: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(lbl, 0x9a6300, 10, 0)

pub fn aqua_text_approval(lbl: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(lbl, 0x7c4a00, 10, 0)

pub fn aqua_text_bad(lbl: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(lbl, 0xc8281c, 10, 0)
`;
