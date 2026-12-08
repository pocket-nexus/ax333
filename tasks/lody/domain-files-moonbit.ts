// MoonBit v1.0 ports of the Pocket Lody shared domain modules:
// the same 480x272 geometry, the same deterministic session transport (seed
// data, 6-chunk virtual-clock streaming, approvals, queue, archive, sub-tabs,
// visible-row builder) and the Mac OS X Aqua style helpers over `@ui.*`.

export const LODY_DOMAIN_PKG_MBT = `import {
  "ax333/app/ui",
}

options(
  warnings: "-15",
)
`;

export const LODY_METRICS_MBT = `// Fixed 480x272 layout constants for Pocket Lody (native PSP landscape).

pub const SCREEN_W : Int = 480
pub const SCREEN_H : Int = 272
pub const SIDEBAR_W : Int = 148
pub const HEADER_H : Int = 28
pub const COMPOSER_H : Int = 34
pub const RIGHT_PANEL_W : Int = 132
pub const SESSION_ROW_H : Int = 24
pub const SESSION_TREE_TOGGLE_X : Int = 16

pub let organize_btn_rect : @ui.Rect = { x: 4, y: 4, w: 68, h: 20 }
pub let machine_filter_rect : @ui.Rect = { x: 76, y: 4, w: 68, h: 20 }
pub let approve_all_rect : @ui.Rect = { x: 4, y: 246, w: 140, h: 22 }

pub let pin_split_btn_rect : @ui.Rect = { x: 262, y: 4, w: 46, h: 20 }
pub let new_tab_btn_rect : @ui.Rect = { x: 312, y: 4, w: 52, h: 20 }
pub let diff_tab_btn_rect : @ui.Rect = { x: 368, y: 4, w: 50, h: 20 }
pub let archive_btn_rect : @ui.Rect = { x: 422, y: 4, w: 54, h: 20 }

pub let tool_toggle_rect : @ui.Rect = { x: 156, y: 92, w: 184, h: 22 }
pub let approve_btn_rect : @ui.Rect = { x: 156, y: 158, w: 84, h: 24 }
pub let deny_btn_rect : @ui.Rect = { x: 246, y: 158, w: 84, h: 24 }
pub let withdraw_btn_rect : @ui.Rect = { x: 266, y: 210, w: 72, h: 22 }

pub let send_turn_rect : @ui.Rect = { x: 156, y: 240, w: 88, h: 26 }
pub let queue_turn_rect : @ui.Rect = { x: 250, y: 240, w: 92, h: 26 }
pub let undo_archive_rect : @ui.Rect = { x: 348, y: 240, w: 124, h: 26 }

pub fn diff_accept_rect(index : Int) -> @ui.Rect {
  { x: 356, y: 74 + index * 46, w: 54, h: 20 }
}

pub fn diff_reject_rect(index : Int) -> @ui.Rect {
  { x: 416, y: 74 + index * 46, w: 54, h: 20 }
}

pub fn session_row_rect(visible_index : Int) -> @ui.Rect {
  { x: 4, y: 54 + visible_index * SESSION_ROW_H, w: SIDEBAR_W - 8, h: SESSION_ROW_H }
}
`;

export const LODY_TRANSPORT_MBT = `// Deterministic lightweight Lody session transport driven by virtual clock \`now_ms\`.
// Call \`transport.poll(@ui.tick_ms())\` each frame: it returns an empty array when idle
// so idle frames perform 0 UI ops.

pub const MAX_MESSAGES : Int = 48
pub const STREAM_CHUNK_INTERVAL_MS : Int = 80
pub const STREAM_CHUNK_COUNT : Int = 6

#derive(Eq)
pub(all) enum ExecutionState {
  Idle
  Busy
  Approval
  Failed
}

#derive(Eq)
pub(all) enum SidebarOrganizeMode {
  Workspace
  Status
}

#derive(Eq)
pub(all) enum MachineOsFilter {
  All
  Darwin
  Linux
}

#derive(Eq)
pub(all) enum MachineOs {
  Darwin
  Linux
}

#derive(Eq)
pub(all) enum MessageRole {
  User
  Assistant
}

#derive(Eq)
pub(all) enum PendingPhase {
  Queued
  Sending
}

#derive(Eq)
pub(all) enum TransportEventKind {
  StreamChunk
  StreamDone
}

pub(all) struct LodyMachine {
  id : String
  name : String
  os : MachineOs
  online : Bool
}

pub(all) struct LodyMessage {
  id : String
  role : MessageRole
  mut text : String
  mut streaming : Bool
}

pub(all) struct LodyToolCall {
  name : String
  running : Bool
  output : String
}

pub(all) struct LodyApproval {
  id : String
  action : String
  target : String
}

pub(all) struct LodyDiffFile {
  path : String
  added : Int
  removed : Int
}

pub(all) struct PendingSend {
  id : String
  session_id : String
  text : String
  phase : PendingPhase
}

pub(all) struct LodySession {
  id : String
  title : String
  machine_id : String
  mut execution_state : ExecutionState
  opened_by_row_session_id : String
  mut archived : Bool
  messages : Array[LodyMessage]
  tool_call : LodyToolCall?
  mut pending_approval : LodyApproval?
  diff_files : Array[LodyDiffFile]
}

pub(all) struct VisibleRow {
  session_index : Int
  session_id : String
  depth : Int
  has_children : Bool
  collapsed : Bool
}

pub(all) struct TransportEvent {
  kind : TransportEventKind
  session_id : String
  message_id : String
  chunk : String
}

pub struct ScheduledChunk {
  due_ms : Int
  session_id : String
  message_id : String
  chunk_idx : Int
}

pub(all) struct LodyTransport {
  machines : Array[LodyMachine]
  sessions : Array[LodySession]
  pending_sends : Map[String, Array[PendingSend]]
  mut scheduled : Array[ScheduledChunk]
  mut next_id : Int
}

pub fn status_badge(status : ExecutionState) -> String {
  match status {
    Busy => "[RUN]"
    Approval => "[ASK]"
    Failed => "[ERR]"
    Idle => "[IDL]"
  }
}

fn status_rank(status : ExecutionState) -> Int {
  match status {
    Approval => 0
    Busy => 1
    Failed => 2
    Idle => 3
  }
}

fn stream_chunk_text(idx : Int) -> String {
  if idx == 0 {
    "Analyzing "
  } else if idx == 1 {
    "failing "
  } else if idx == 2 {
    "assertions "
  } else if idx == 3 {
    "in "
  } else if idx == 4 {
    "auth.ts "
  } else {
    "— Done!"
  }
}

fn find_machine_os(machines : Array[LodyMachine], machine_id : String) -> MachineOs? {
  for i = 0; i < machines.length(); i = i + 1 {
    if machines[i].id == machine_id {
      return Some(machines[i].os)
    }
  }
  None
}

pub fn build_visible_session_rows(
  sessions : Array[LodySession],
  machines : Array[LodyMachine],
  organize_mode : SidebarOrganizeMode,
  machine_filter : MachineOsFilter,
  collapsed_by_opener : Map[String, Bool],
) -> Array[VisibleRow] {
  let filtered_indices : Array[Int] = []
  for i = 0; i < sessions.length(); i = i + 1 {
    let s = sessions[i]
    if s.archived {
      continue
    }
    let mut keep = true
    if machine_filter != All {
      match find_machine_os(machines, s.machine_id) {
        Some(os) => {
          if machine_filter == Darwin && os != Darwin {
            keep = false
          }
          if machine_filter == Linux && os != Linux {
            keep = false
          }
        }
        None => keep = false
      }
    }
    if keep {
      filtered_indices.push(i)
    }
  }

  let rows : Array[VisibleRow] = []
  if organize_mode == Status {
    for rank = 0; rank < 4; rank = rank + 1 {
      for fi = 0; fi < filtered_indices.length(); fi = fi + 1 {
        let s_idx = filtered_indices[fi]
        let s = sessions[s_idx]
        if status_rank(s.execution_state) == rank {
          rows.push({
            session_index: s_idx,
            session_id: s.id,
            depth: 0,
            has_children: false,
            collapsed: false,
          })
        }
      }
    }
    return rows
  }

  for fi = 0; fi < filtered_indices.length(); fi = fi + 1 {
    let root_idx = filtered_indices[fi]
    let root = sessions[root_idx]
    let mut is_child = false
    if root.opened_by_row_session_id != "" {
      for fj = 0; fj < filtered_indices.length(); fj = fj + 1 {
        if sessions[filtered_indices[fj]].id == root.opened_by_row_session_id {
          is_child = true
          break
        }
      }
    }
    if is_child {
      continue
    }

    let mut kids = 0
    for fj = 0; fj < filtered_indices.length(); fj = fj + 1 {
      if sessions[filtered_indices[fj]].opened_by_row_session_id == root.id {
        kids = kids + 1
      }
    }

    let collapsed = match collapsed_by_opener.get(root.id) {
      Some(v) => v
      None => false
    }
    rows.push({
      session_index: root_idx,
      session_id: root.id,
      depth: 0,
      has_children: kids > 0,
      collapsed,
    })
    if !collapsed {
      for fj = 0; fj < filtered_indices.length(); fj = fj + 1 {
        let child_idx = filtered_indices[fj]
        let child = sessions[child_idx]
        if child.opened_by_row_session_id == root.id {
          rows.push({
            session_index: child_idx,
            session_id: child.id,
            depth: 1,
            has_children: false,
            collapsed: false,
          })
        }
      }
    }
  }
  rows
}

fn push_message_capped(msgs : Array[LodyMessage], msg : LodyMessage) -> Unit {
  if msgs.length() >= MAX_MESSAGES {
    ignore(msgs.remove(0))
  }
  msgs.push(msg)
}

pub fn create_lody_transport() -> LodyTransport {
  let machines : Array[LodyMachine] = [
    { id: "mac-studio", name: "Mac Studio", os: Darwin, online: true },
    { id: "linux-gpu", name: "Linux GPU", os: Linux, online: false },
  ]
  let sessions : Array[LodySession] = [
    {
      id: "sess-1",
      title: "Refactor auth",
      machine_id: "mac-studio",
      execution_state: Approval,
      opened_by_row_session_id: "",
      archived: false,
      messages: [
        { id: "m1", role: User, text: "Migrate token refresh middleware", streaming: false },
        { id: "m2", role: Assistant, text: "Updated auth middleware and ran unit tests.", streaming: false },
      ],
      tool_call: Some({
        name: "run_tests",
        running: false,
        output: "18/18 auth tests passed in 140ms",
      }),
      pending_approval: Some({
        id: "apr-1",
        action: "deploy_staging",
        target: "auth-service",
      }),
      diff_files: [
        { path: "src/auth.ts", added: 42, removed: 11 },
        { path: "src/token.ts", added: 19, removed: 4 },
      ],
    },
    {
      id: "sess-1a",
      title: "Auth sub-tab",
      machine_id: "mac-studio",
      execution_state: Busy,
      opened_by_row_session_id: "sess-1",
      archived: false,
      messages: [
        { id: "m3", role: User, text: "Inspect OAuth redirect logs", streaming: false },
        { id: "m4", role: Assistant, text: "Scanning redirect traces...", streaming: false },
      ],
      tool_call: None,
      pending_approval: None,
      diff_files: [
        { path: "src/oauth.ts", added: 7, removed: 2 },
      ],
    },
    {
      id: "sess-2",
      title: "Fix GPU OOM",
      machine_id: "linux-gpu",
      execution_state: Approval,
      opened_by_row_session_id: "",
      archived: false,
      messages: [
        { id: "m5", role: User, text: "Lower batch size on worker 2", streaming: false },
        { id: "m6", role: Assistant, text: "Ready to restart worker pool.", streaming: false },
      ],
      tool_call: None,
      pending_approval: Some({
        id: "apr-2",
        action: "restart_gpu_pool",
        target: "linux-gpu",
      }),
      diff_files: [
        { path: "worker/pool.py", added: 12, removed: 3 },
      ],
    },
    {
      id: "sess-3",
      title: "Eval harness",
      machine_id: "mac-studio",
      execution_state: Idle,
      opened_by_row_session_id: "",
      archived: false,
      messages: [
        { id: "m7", role: User, text: "Add PSP 333MHz gate", streaming: false },
        { id: "m8", role: Assistant, text: "PSP bench gate wired cleanly.", streaming: false },
      ],
      tool_call: None,
      pending_approval: None,
      diff_files: [
        { path: "eval/psp-gate.ts", added: 88, removed: 0 },
      ],
    },
    {
      id: "sess-4",
      title: "Lint CI job",
      machine_id: "linux-gpu",
      execution_state: Failed,
      opened_by_row_session_id: "",
      archived: false,
      messages: [
        { id: "m9", role: User, text: "Check ESLint rules", streaming: false },
        { id: "m10", role: Assistant, text: "Failed: remote host offline.", streaming: false },
      ],
      tool_call: None,
      pending_approval: None,
      diff_files: [],
    },
  ]
  {
    machines,
    sessions,
    pending_sends: {},
    scheduled: [],
    next_id: 100,
  }
}

pub fn LodyTransport::has_pending_chunks(self : LodyTransport) -> Bool {
  self.scheduled.length() > 0
}

pub fn LodyTransport::find_session_index(self : LodyTransport, session_id : String) -> Int {
  for i = 0; i < self.sessions.length(); i = i + 1 {
    if self.sessions[i].id == session_id {
      return i
    }
  }
  -1
}

pub fn LodyTransport::pending_sends_for(
  self : LodyTransport,
  session_id : String,
) -> Array[PendingSend] {
  match self.pending_sends.get(session_id) {
    Some(list) => list
    None => []
  }
}

pub fn LodyTransport::pending_approval_count(self : LodyTransport) -> Int {
  let mut count = 0
  for i = 0; i < self.sessions.length(); i = i + 1 {
    let s = self.sessions[i]
    if !s.archived {
      match s.pending_approval {
        Some(_) => count = count + 1
        None => ()
      }
    }
  }
  count
}

pub fn LodyTransport::visible_rows(
  self : LodyTransport,
  organize_mode : SidebarOrganizeMode,
  machine_filter : MachineOsFilter,
  collapsed_by_opener : Map[String, Bool],
) -> Array[VisibleRow] {
  build_visible_session_rows(
    self.sessions,
    self.machines,
    organize_mode,
    machine_filter,
    collapsed_by_opener,
  )
}

/// Advance scheduled streaming chunks up to \`now_ms\`. Returns an empty array
/// immediately when idle so callers emit 0 UI ops on idle frames.
pub fn LodyTransport::poll(
  self : LodyTransport,
  now_ms : Int,
) -> Array[TransportEvent] {
  if self.scheduled.length() == 0 {
    return []
  }
  let events : Array[TransportEvent] = []
  let remaining : Array[ScheduledChunk] = []
  for i = 0; i < self.scheduled.length(); i = i + 1 {
    let item = self.scheduled[i]
    if item.due_ms <= now_ms {
      let s_idx = self.find_session_index(item.session_id)
      if s_idx >= 0 {
        let sess = self.sessions[s_idx]
        let mut found_msg = false
        let chunk = stream_chunk_text(item.chunk_idx)
        for m_idx = 0; m_idx < sess.messages.length(); m_idx = m_idx + 1 {
          let msg = sess.messages[m_idx]
          if msg.id == item.message_id {
            msg.text = msg.text + chunk
            if item.chunk_idx == STREAM_CHUNK_COUNT - 1 {
              msg.streaming = false
            }
            found_msg = true
            break
          }
        }
        if found_msg {
          let kind = if item.chunk_idx == STREAM_CHUNK_COUNT - 1 {
            sess.execution_state = match sess.pending_approval {
              Some(_) => Approval
              None => Idle
            }
            StreamDone
          } else {
            StreamChunk
          }
          events.push({
            kind,
            session_id: item.session_id,
            message_id: item.message_id,
            chunk,
          })
        }
      }
    } else {
      remaining.push(item)
    }
  }
  self.scheduled = remaining
  events
}

pub fn LodyTransport::send_turn(
  self : LodyTransport,
  session_id : String,
  text : String,
  now_ms : Int,
) -> Bool {
  let s_idx = self.find_session_index(session_id)
  if s_idx < 0 {
    return false
  }
  let user_id = "m-" + self.next_id.to_string()
  self.next_id = self.next_id + 1
  let asst_id = "m-" + self.next_id.to_string()
  self.next_id = self.next_id + 1

  let sess = self.sessions[s_idx]
  sess.execution_state = Busy
  push_message_capped(sess.messages, {
    id: user_id,
    role: User,
    text,
    streaming: false,
  })
  push_message_capped(sess.messages, {
    id: asst_id,
    role: Assistant,
    text: "",
    streaming: true,
  })

  for idx = 0; idx < STREAM_CHUNK_COUNT; idx = idx + 1 {
    self.scheduled.push({
      due_ms: now_ms + STREAM_CHUNK_INTERVAL_MS * (idx + 1),
      session_id,
      message_id: asst_id,
      chunk_idx: idx,
    })
  }
  true
}

pub fn LodyTransport::queue_turn(
  self : LodyTransport,
  session_id : String,
  text : String,
) -> String {
  let list = match self.pending_sends.get(session_id) {
    Some(existing) => existing
    None => {
      let fresh : Array[PendingSend] = []
      self.pending_sends[session_id] = fresh
      fresh
    }
  }
  let qid = "q-" + self.next_id.to_string()
  self.next_id = self.next_id + 1
  list.push({ id: qid, session_id, text, phase: Queued })
  qid
}

pub fn LodyTransport::withdraw_queued(
  self : LodyTransport,
  session_id : String,
  send_id : String,
) -> Bool {
  let existing = match self.pending_sends.get(session_id) {
    Some(list) => list
    None => return false
  }
  let kept : Array[PendingSend] = []
  let mut removed = false
  for i = 0; i < existing.length(); i = i + 1 {
    let item = existing[i]
    if item.id == send_id {
      removed = true
    } else {
      kept.push(item)
    }
  }
  self.pending_sends[session_id] = kept
  removed
}

pub fn LodyTransport::resolve_approval(
  self : LodyTransport,
  session_id : String,
  approved : Bool,
) -> Bool {
  let s_idx = self.find_session_index(session_id)
  if s_idx < 0 {
    return false
  }
  let sess = self.sessions[s_idx]
  let action = match sess.pending_approval {
    Some(apr) => apr.action
    None => return false
  }
  sess.pending_approval = None
  sess.execution_state = Idle
  let msg_id = "m-" + self.next_id.to_string()
  self.next_id = self.next_id + 1
  let msg_text = if approved { "Approved: " + action } else { "Denied: " + action }
  push_message_capped(sess.messages, {
    id: msg_id,
    role: Assistant,
    text: msg_text,
    streaming: false,
  })
  true
}

pub fn LodyTransport::approve_all_pending(self : LodyTransport) -> Int {
  let mut count = 0
  for i = 0; i < self.sessions.length(); i = i + 1 {
    let sess = self.sessions[i]
    if sess.archived {
      continue
    }
    match sess.pending_approval {
      Some(apr) => {
        sess.pending_approval = None
        sess.execution_state = Idle
        let msg_id = "m-" + self.next_id.to_string()
        self.next_id = self.next_id + 1
        push_message_capped(sess.messages, {
          id: msg_id,
          role: Assistant,
          text: "Approved: " + apr.action,
          streaming: false,
        })
        count = count + 1
      }
      None => ()
    }
  }
  count
}

pub fn LodyTransport::set_archived(
  self : LodyTransport,
  session_id : String,
  archived : Bool,
) -> Bool {
  let s_idx = self.find_session_index(session_id)
  if s_idx < 0 {
    return false
  }
  self.sessions[s_idx].archived = archived
  true
}

pub fn LodyTransport::spawn_child_session(
  self : LodyTransport,
  parent_session_id : String,
) -> String {
  let p_idx = self.find_session_index(parent_session_id)
  if p_idx < 0 {
    return ""
  }
  let parent = self.sessions[p_idx]
  let root_id = if parent.opened_by_row_session_id != "" {
    parent.opened_by_row_session_id
  } else {
    parent.id
  }
  let machine_id = parent.machine_id

  let mut child_num = 1
  for i = 0; i < self.sessions.length(); i = i + 1 {
    let x = self.sessions[i]
    if x.opened_by_row_session_id == root_id && x.title.has_prefix("Sub-tab") {
      child_num = child_num + 1
    }
  }

  let child_id = "sess-sub-" + self.next_id.to_string()
  self.next_id = self.next_id + 1
  let title = "Sub-tab " + child_num.to_string()
  let msg_id = "m-" + self.next_id.to_string()
  self.next_id = self.next_id + 1
  let msg_text = "Spawned Sub-tab " + child_num.to_string()

  self.sessions.push({
    id: child_id,
    title,
    machine_id,
    execution_state: Idle,
    opened_by_row_session_id: root_id,
    archived: false,
    messages: [{ id: msg_id, role: Assistant, text: msg_text, streaming: false }],
    tool_call: None,
    pending_approval: None,
    diff_files: [],
  })
  child_id
}
`;

export const LODY_THEME_MBT = `// Mac OS X Aqua visual tokens for Pocket Lody over \`@ui.*\`.
// Apply these style helpers to LVGL objects created via \`@ui.create_box\` / \`@ui.create_label\`.

// Core Aqua palette constants
pub const COLOR_ROOT : Int = 0xececec
pub const COLOR_SIDEBAR : Int = 0xe6edf5
pub const COLOR_SIDEBAR_DIVIDER : Int = 0xa8b4c4
pub const COLOR_MACHINE_STRIP : Int = 0xdce6f2
pub const COLOR_WORKSPACE : Int = 0xffffff
pub const COLOR_DIFF_PANEL : Int = 0xf4f6f9
pub const COLOR_TEXT_DARK : Int = 0x141414
pub const COLOR_TEXT_MUTED : Int = 0x334155
pub const COLOR_TEXT_DISCLOSURE : Int = 0x5a6b82
pub const COLOR_TEXT_ON_BLUE : Int = 0xffffff
pub const COLOR_TEXT_USER_BUBBLE : Int = 0x0f294a
pub const COLOR_TEXT_ACCENT : Int = 0x1e5cb3
pub const COLOR_TEXT_GOOD : Int = 0x1f7a1f
pub const COLOR_TEXT_WARN : Int = 0x9a6300
pub const COLOR_TEXT_APPROVAL : Int = 0x7c4a00
pub const COLOR_TEXT_BAD : Int = 0xc8281c

// Surface style helpers (mirroring LODY_THEME_TS / LODY_THEME_C token by token)

pub fn aqua_root(obj : Int) -> Unit {
  @ui.set_bg_color(obj, 0xececec, 255)
  @ui.set_clip_corner(obj, true)
}

pub fn aqua_sidebar(obj : Int) -> Unit {
  @ui.set_bg_color(obj, 0xe6edf5, 255)
}

pub fn aqua_sidebar_divider(obj : Int) -> Unit {
  @ui.set_bg_color(obj, 0xa8b4c4, 255)
}

pub fn aqua_machine_strip(obj : Int) -> Unit {
  @ui.set_bg_color(obj, 0xdce6f2, 255)
  @ui.set_border(obj, 1, 0xb8c4d4)
}

pub fn aqua_chrome_bar(obj : Int) -> Unit {
  @ui.set_bg_grad3(obj, 0xf0f0f0, 0xdadada, 0xbcbcbc, @ui.GRAD_VER)
}

pub fn aqua_footer_bar(obj : Int) -> Unit {
  @ui.set_bg_grad3(obj, 0xeaeaea, 0xd8d8d8, 0xc2c2c2, @ui.GRAD_VER)
  @ui.set_border(obj, 1, 0xa8a8a8)
}

pub fn aqua_workspace(obj : Int) -> Unit {
  @ui.set_bg_color(obj, 0xffffff, 255)
}

pub fn aqua_diff_panel(obj : Int) -> Unit {
  @ui.set_bg_color(obj, 0xf4f6f9, 255)
  @ui.set_border(obj, 1, 0xb8b8b8)
}

pub fn aqua_diff_header(obj : Int) -> Unit {
  @ui.set_bg_grad(obj, 0xececec, 0xd2d2d2, @ui.GRAD_VER)
  @ui.set_pad(obj, 8, 8, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_START, @ui.FLEX_CENTER)
}

pub fn aqua_diff_row(obj : Int) -> Unit {
  @ui.set_bg_color(obj, 0xffffff, 255)
  @ui.set_border(obj, 1, 0xcfd9e6)
  @ui.set_radius(obj, 4)
  @ui.set_pad(obj, 6, 6, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_START, @ui.FLEX_CENTER)
  @ui.set_clip_corner(obj, true)
}

pub fn aqua_pill_glass(obj : Int) -> Unit {
  @ui.set_bg_grad3(obj, 0xfbfbfb, 0xdcdcdc, 0xececec, @ui.GRAD_VER)
  @ui.set_border(obj, 1, 0x8c8c8c)
  @ui.set_radius(obj, 10)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_CENTER, @ui.FLEX_CENTER)
}

pub fn aqua_pill_glass_shadow(obj : Int) -> Unit {
  aqua_pill_glass(obj)
  @ui.set_shadow(obj, 4, 1, 51)
}

pub fn aqua_pill_blue(obj : Int) -> Unit {
  @ui.set_bg_grad3(obj, 0x9ccdf8, 0x3b8ce6, 0x58a8f0, @ui.GRAD_VER)
  @ui.set_border(obj, 1, 0x2b58a4)
  @ui.set_radius(obj, 10)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_CENTER, @ui.FLEX_CENTER)
}

pub fn aqua_pill_blue_shadow(obj : Int) -> Unit {
  aqua_pill_blue(obj)
  @ui.set_shadow(obj, 4, 1, 51)
}

pub fn aqua_pill_warn_shadow(obj : Int) -> Unit {
  @ui.set_bg_grad3(obj, 0xfde68a, 0xf59e0b, 0xd97706, @ui.GRAD_VER)
  @ui.set_border(obj, 1, 0xb4690e)
  @ui.set_radius(obj, 10)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_CENTER, @ui.FLEX_CENTER)
  @ui.set_shadow(obj, 4, 1, 51)
}

pub fn aqua_session_row(obj : Int) -> Unit {
  @ui.set_bg_color(obj, 0xf5f8fc, 255)
  @ui.set_border(obj, 1, 0xcfd9e6)
  @ui.set_radius(obj, 5)
  @ui.set_clip_corner(obj, true)
}

pub fn aqua_session_row_active(obj : Int) -> Unit {
  @ui.set_bg_grad3(obj, 0x5b92e5, 0x3974cf, 0x2860b8, @ui.GRAD_VER)
  @ui.set_border(obj, 1, 0x2453a0)
  @ui.set_radius(obj, 5)
  @ui.set_clip_corner(obj, true)
}

pub fn aqua_bubble_user(obj : Int) -> Unit {
  @ui.set_bg_grad3(obj, 0xdceeff, 0xc7e1ff, 0xb5d6ff, @ui.GRAD_VER)
  @ui.set_border(obj, 1, 0x7eb0e8)
  @ui.set_radius(obj, 8)
  @ui.set_pad(obj, 8, 8, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_START, @ui.FLEX_CENTER)
  @ui.set_clip_corner(obj, true)
}

pub fn aqua_bubble_assistant(obj : Int) -> Unit {
  @ui.set_bg_grad3(obj, 0xffffff, 0xf5f5f5, 0xeaeaea, @ui.GRAD_VER)
  @ui.set_border(obj, 1, 0xc8c8c8)
  @ui.set_radius(obj, 8)
  @ui.set_pad(obj, 8, 8, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_START, @ui.FLEX_CENTER)
  @ui.set_clip_corner(obj, true)
}

pub fn aqua_tool_bar(obj : Int) -> Unit {
  @ui.set_bg_grad(obj, 0xf4f7fb, 0xe1e8f2, @ui.GRAD_VER)
  @ui.set_border(obj, 1, 0xb0bccb)
  @ui.set_radius(obj, 6)
  @ui.set_pad(obj, 8, 8, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_START, @ui.FLEX_CENTER)
  @ui.set_clip_corner(obj, true)
}

pub fn aqua_tool_output(obj : Int) -> Unit {
  @ui.set_bg_color(obj, 0xf8fafc, 255)
  @ui.set_border(obj, 1, 0xc4d0df)
  @ui.set_radius(obj, 5)
  @ui.set_pad(obj, 8, 8, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_START, @ui.FLEX_CENTER)
  @ui.set_clip_corner(obj, true)
}

pub fn aqua_approval_card(obj : Int) -> Unit {
  @ui.set_bg_grad(obj, 0xfffbe8, 0xfdf1c4, @ui.GRAD_VER)
  @ui.set_border(obj, 1, 0xd4a24c)
  @ui.set_radius(obj, 8)
  @ui.set_shadow(obj, 4, 1, 51)
}

pub fn aqua_queued_card(obj : Int) -> Unit {
  @ui.set_bg_grad(obj, 0xedf5ff, 0xdcebff, @ui.GRAD_VER)
  @ui.set_border(obj, 1, 0x82b0e8)
  @ui.set_radius(obj, 8)
}

// Text style helpers

pub fn aqua_text_title(lbl : Int) -> Unit {
  @ui.set_text_style(lbl, 0x141414, 12, false)
}

pub fn aqua_text_body(lbl : Int) -> Unit {
  @ui.set_text_style(lbl, 0x141414, 10, false)
}

pub fn aqua_text_bold(lbl : Int) -> Unit {
  @ui.set_text_style(lbl, 0x141414, 10, false)
}

pub fn aqua_text_muted(lbl : Int) -> Unit {
  @ui.set_text_style(lbl, 0x334155, 10, false)
}

pub fn aqua_text_disclosure(lbl : Int) -> Unit {
  @ui.set_text_style(lbl, 0x5a6b82, 10, false)
}

pub fn aqua_text_on_blue(lbl : Int) -> Unit {
  @ui.set_text_style(lbl, 0xffffff, 10, false)
}

pub fn aqua_text_user_bubble(lbl : Int) -> Unit {
  @ui.set_text_style(lbl, 0x0f294a, 10, false)
}

pub fn aqua_text_accent(lbl : Int) -> Unit {
  @ui.set_text_style(lbl, 0x1e5cb3, 10, false)
}

pub fn aqua_text_good(lbl : Int) -> Unit {
  @ui.set_text_style(lbl, 0x1f7a1f, 10, false)
}

pub fn aqua_text_warn(lbl : Int) -> Unit {
  @ui.set_text_style(lbl, 0x9a6300, 10, false)
}

pub fn aqua_text_approval(lbl : Int) -> Unit {
  @ui.set_text_style(lbl, 0x7c4a00, 10, false)
}

pub fn aqua_text_bad(lbl : Int) -> Unit {
  @ui.set_text_style(lbl, 0xc8281c, 10, false)
}
`;
