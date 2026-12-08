// MoonBit ports of the Pocket Linear shared domain modules:
// exact 480x272 geometry (metrics.mbt), deterministic virtual-clock mock sync
// engine (sync.mbt: 60 seeded issues, LIN-2 503 failure + retry, LIN-4 same-field
// conflict, LIN-6 non-overlapping conflict, LIN-3 blockedBy LIN-1, out-of-order
// fetch_view latencies, offline queue + reconnect flush + LIN-5 remote delta),
// and Windows 98 Classic UI style helpers (theme.mbt).

export const LINEAR_MBT_DOMAIN_PKG = `import {
  "ax333/app/ui",
}

warnings = "-15"
`;

export const LINEAR_MBT_METRICS = `// Fixed 480x272 geometry constants for Pocket Linear (native PSP landscape).

pub const SCREEN_W : Int = 480
pub const SCREEN_H : Int = 272
pub const SIDEBAR_W : Int = 108
pub const TOPBAR_H : Int = 32
pub const LIST_W : Int = 204
pub const DETAIL_X : Int = 312
pub const DETAIL_W : Int = 168
pub const ROW_H : Int = 26
pub const VISIBLE_ROWS : Int = 8

pub let view_btn_inbox : @ui.Rect = { x: 6, y: 32, w: 96, h: 28 }
pub let view_btn_active : @ui.Rect = { x: 6, y: 64, w: 96, h: 28 }
pub let view_btn_backlog : @ui.Rect = { x: 6, y: 96, w: 96, h: 28 }

pub let prio_filter_rect : @ui.Rect = { x: 6, y: 134, w: 96, h: 28 }
pub let sort_btn_rect : @ui.Rect = { x: 6, y: 168, w: 96, h: 28 }
pub let offline_btn_rect : @ui.Rect = { x: 6, y: 204, w: 96, h: 28 }
pub let palette_btn_rect : @ui.Rect = { x: 6, y: 236, w: 96, h: 28 }

pub let blocker_jump_rect : @ui.Rect = { x: 114, y: 204, w: 120, h: 28 }
pub let blocker_force_rect : @ui.Rect = { x: 246, y: 204, w: 120, h: 28 }

pub let filter_rect_all : @ui.Rect = { x: 114, y: 4, w: 48, h: 24 }
pub let filter_rect_auth : @ui.Rect = { x: 166, y: 4, w: 54, h: 24 }
pub let filter_rect_perf : @ui.Rect = { x: 224, y: 4, w: 54, h: 24 }

pub let undo_btn_rect : @ui.Rect = { x: 282, y: 4, w: 58, h: 24 }
pub let select_btn_rect : @ui.Rect = { x: 344, y: 4, w: 62, h: 24 }
pub let redo_btn_rect : @ui.Rect = { x: 410, y: 4, w: 62, h: 24 }

pub let detail_next_status_rect : @ui.Rect = { x: 320, y: 150, w: 152, h: 26 }
pub let detail_cycle_prio_rect : @ui.Rect = { x: 320, y: 182, w: 152, h: 26 }
pub let detail_assign_rect : @ui.Rect = { x: 320, y: 214, w: 152, h: 26 }

pub let retry_btn_rect : @ui.Rect = { x: 404, y: 244, w: 68, h: 24 }
pub let bulk_done_rect : @ui.Rect = { x: 114, y: 244, w: 116, h: 24 }
pub let bulk_urgent_rect : @ui.Rect = { x: 236, y: 244, w: 124, h: 24 }

pub let conflict_keep_mine_rect : @ui.Rect = { x: 104, y: 166, w: 126, h: 28 }
pub let conflict_use_server_rect : @ui.Rect = { x: 250, y: 166, w: 126, h: 28 }

pub fn palette_item_rect(index : Int) -> @ui.Rect {
  { x: 100, y: 72 + index * 32, w: 280, h: 28 }
}

pub fn list_row_rect(visible_index : Int) -> @ui.Rect {
  { x: SIDEBAR_W, y: TOPBAR_H + visible_index * ROW_H, w: LIST_W, h: ROW_H }
}
`;

export const LINEAR_MBT_SYNC = `// Deterministic mock Linear sync engine driven by virtual clock \`now_ms : Int\`
// (from \`@ui.tick_ms()\`, zero wall-clock timers).
//
// Built-in deterministic test hooks:
//   - \`LIN-2\`: first mutation fails with "503 Unavailable"; subsequent retry succeeds.
//   - \`LIN-4\`: first non-forced mutation triggers same-field server conflict (priority=Urgent, assignee="Carol", version+1).
//   - \`LIN-6\`: first non-forced mutation triggers non-overlapping server conflict (assignee="ServerEve", version+1) for 3-way auto-merge.
//   - \`LIN-3\`: seeded with \`blocked_by: ["LIN-1"]\` for dependency guard.
//   - \`fetch_view(view, filter, now_ms)\`: Auth=600ms, Perf=150ms, All=100ms (tests stale response cancellation).
//   - Offline mode queues mutations locally; reconnecting flushes queue (350ms settle) AND emits a remote delta updating LIN-5 at +250ms.

#derive(Eq)
pub(all) enum IssueStatus {
  Backlog
  Todo
  InProgress
  Done
}

#derive(Eq)
pub(all) enum IssuePriority {
  Low
  Medium
  High
  Urgent
}

#derive(Eq)
pub(all) enum ViewTab {
  Inbox
  Active
  Backlog
}

#derive(Eq)
pub(all) enum FilterTag {
  All
  Auth
  Perf
}

#derive(Eq)
pub(all) enum IssueTag {
  Auth
  Perf
  Ui
}

pub(all) struct Issue {
  id : String
  title : String
  mut status : IssueStatus
  mut priority : IssuePriority
  mut assignee : String
  tag : IssueTag
  mut version : Int
  blocked_by : Array[String]
}

pub(all) struct IssuePatch {
  status : IssueStatus?
  priority : IssuePriority?
  assignee : String?
}

pub(all) struct MutationResult {
  op_id : Int
  ok : Bool
  issue_id : String
  issue : Issue?
  error : String
  conflict_server_issue : Issue?
}

pub(all) struct FetchResult {
  token : Int
  view : ViewTab
  filter : FilterTag
  ids : Array[String]
}

pub(all) struct ViewCounts {
  inbox : Int
  active : Int
  backlog : Int
}

pub(all) struct PollEvents {
  mutations : Array[MutationResult]
  fetches : Array[FetchResult]
  remote_deltas : Array[Issue]
  has_events : Bool
}

pub struct QueuedMutation {
  op_id : Int
  issue_id : String
  patch : IssuePatch
  force_overwrite : Bool
}

pub struct PendingMutation {
  due_ms : Int
  op : QueuedMutation
}

pub struct PendingFetch {
  token : Int
  due_ms : Int
  view : ViewTab
  filter : FilterTag
}

pub struct PendingDelta {
  due_ms : Int
}

pub const MUTATION_DELAY_MS : Int = 350
pub const FETCH_AUTH_DELAY_MS : Int = 600
pub const FETCH_PERF_DELAY_MS : Int = 150
pub const FETCH_ALL_DELAY_MS : Int = 100
pub const REMOTE_DELTA_DELAY_MS : Int = 250

pub fn clone_issue(it : Issue) -> Issue {
  let blockers : Array[String] = []
  for b in it.blocked_by {
    blockers.push(b)
  }
  {
    id: it.id,
    title: it.title,
    status: it.status,
    priority: it.priority,
    assignee: it.assignee,
    tag: it.tag,
    version: it.version,
    blocked_by: blockers,
  }
}

pub fn empty_patch() -> IssuePatch {
  { status: None, priority: None, assignee: None }
}

pub fn patch_status(s : IssueStatus) -> IssuePatch {
  { status: Some(s), priority: None, assignee: None }
}

pub fn patch_priority(p : IssuePriority) -> IssuePatch {
  { status: None, priority: Some(p), assignee: None }
}

pub fn patch_assignee(a : String) -> IssuePatch {
  { status: None, priority: None, assignee: Some(a) }
}

pub fn next_status(s : IssueStatus) -> IssueStatus {
  match s {
    Backlog => Todo
    Todo => InProgress
    InProgress => Done
    Done => Backlog
  }
}

pub fn next_priority(p : IssuePriority) -> IssuePriority {
  match p {
    Low => Medium
    Medium => High
    High => Urgent
    Urgent => Low
  }
}

pub fn status_code(s : IssueStatus) -> String {
  match s {
    Todo => "[T]"
    InProgress => "[P]"
    Done => "[D]"
    Backlog => "[B]"
  }
}

pub fn status_name(s : IssueStatus) -> String {
  match s {
    Todo => "todo"
    InProgress => "in_progress"
    Done => "done"
    Backlog => "backlog"
  }
}

pub fn priority_code(p : IssuePriority) -> String {
  match p {
    Urgent => "P0"
    High => "P1"
    Medium => "P2"
    Low => "P3"
  }
}

pub fn priority_name(p : IssuePriority) -> String {
  match p {
    Urgent => "urgent"
    High => "high"
    Medium => "medium"
    Low => "low"
  }
}

pub fn priority_rank(p : IssuePriority) -> Int {
  match p {
    Urgent => 0
    High => 1
    Medium => 2
    Low => 3
  }
}

pub fn matches_view(issue : Issue, view : ViewTab) -> Bool {
  match view {
    Inbox => issue.status == Todo
    Active => issue.status == InProgress
    Backlog => issue.status == Backlog || issue.status == Done
  }
}

pub fn matches_filter(issue : Issue, filter : FilterTag) -> Bool {
  match filter {
    All => true
    Auth => issue.tag == Auth
    Perf => issue.tag == Perf
  }
}

pub fn count_by_view(issues : Array[Issue]) -> ViewCounts {
  let mut inbox = 0
  let mut active = 0
  let mut backlog = 0
  for it in issues {
    if it.status == Todo {
      inbox = inbox + 1
    } else if it.status == InProgress {
      active = active + 1
    } else {
      backlog = backlog + 1
    }
  }
  { inbox, active, backlog }
}

fn seed_title(idx : Int) -> String {
  if idx == 0 {
    "Fix SSO token refresh"
  } else if idx == 1 {
    "Zero-copy glyph cache"
  } else if idx == 2 {
    "OAuth PKCE redirect race"
  } else if idx == 3 {
    "Reduce QuickJS GC pause"
  } else if idx == 4 {
    "Session cookie rotation"
  } else if idx == 5 {
    "Windowed list overscan"
  } else if idx == 6 {
    "Passkey fallback modal"
  } else if idx == 7 {
    "Batch HostOps flush"
  } else if idx == 8 {
    "Compact detail divider"
  } else {
    "Audit RBAC scopes"
  }
}

fn seed_tag(idx : Int) -> IssueTag {
  if idx == 0 || idx == 2 || idx == 4 || idx == 6 || idx == 9 {
    Auth
  } else if idx == 8 {
    Ui
  } else {
    Perf
  }
}

fn seed_base_status(idx : Int) -> IssueStatus {
  if idx < 5 {
    Todo
  } else if idx < 8 {
    InProgress
  } else {
    Backlog
  }
}

fn seed_priority(idx : Int) -> IssuePriority {
  if idx == 0 || idx == 7 {
    Urgent
  } else if idx == 1 || idx == 2 || idx == 5 {
    High
  } else if idx == 8 {
    Low
  } else {
    Medium
  }
}

fn seed_assignee(idx : Int) -> String {
  if idx == 0 || idx == 4 || idx == 7 {
    "Alice"
  } else if idx == 1 || idx == 5 || idx == 9 {
    "Bob"
  } else if idx == 3 || idx == 6 {
    "Carol"
  } else {
    "Unassigned"
  }
}

pub fn seed_issues() -> Array[Issue] {
  let out : Array[Issue] = []
  for i = 0; i < 60; i = i + 1 {
    let base_idx = i % 10
    let base_title = seed_title(base_idx)
    let title = if i < 10 {
      base_title
    } else {
      "\\{base_title} #\\{(i / 10) + 1}"
    }
    let status = if i < 16 {
      if i < 5 {
        Todo
      } else if i < 10 {
        seed_base_status(base_idx)
      } else {
        Todo
      }
    } else if i < 32 {
      InProgress
    } else {
      Backlog
    }
    let blockers : Array[String] = []
    if i == 2 {
      blockers.push("LIN-1")
    }
    out.push({
      id: "LIN-\\{i + 1}",
      title,
      status,
      priority: seed_priority(base_idx),
      assignee: seed_assignee(base_idx),
      tag: seed_tag(base_idx),
      version: 1,
      blocked_by: blockers,
    })
  }
  out
}

pub struct LinearSyncClient {
  server : Array[Issue]
  mut lin2_failed_once : Bool
  mut lin4_conflicted_once : Bool
  mut lin6_conflicted_once : Bool
  mut offline : Bool
  queue : Array[QueuedMutation]
  mut in_flight_muts : Array[PendingMutation]
  mut in_flight_fetches : Array[PendingFetch]
  mut pending_deltas : Array[PendingDelta]
  mut next_op_id : Int
  mut next_fetch_token : Int
}

pub fn LinearSyncClient::new() -> LinearSyncClient {
  {
    server: seed_issues(),
    lin2_failed_once: false,
    lin4_conflicted_once: false,
    lin6_conflicted_once: false,
    offline: false,
    queue: [],
    in_flight_muts: [],
    in_flight_fetches: [],
    pending_deltas: [],
    next_op_id: 1,
    next_fetch_token: 1,
  }
}

pub fn create_sync_client() -> LinearSyncClient {
  LinearSyncClient::new()
}

pub fn LinearSyncClient::get_initial_snapshot(self : LinearSyncClient) -> Array[Issue] {
  let out : Array[Issue] = []
  for it in self.server {
    out.push(clone_issue(it))
  }
  out
}

pub fn LinearSyncClient::is_offline(self : LinearSyncClient) -> Bool {
  self.offline
}

pub fn LinearSyncClient::pending_queue_count(self : LinearSyncClient) -> Int {
  self.queue.length()
}

pub fn LinearSyncClient::has_pending_timers(self : LinearSyncClient) -> Bool {
  self.in_flight_muts.length() > 0 ||
  self.in_flight_fetches.length() > 0 ||
  self.pending_deltas.length() > 0
}

// Async view query with deliberate out-of-order latencies:
//   Auth -> 600ms, Perf -> 150ms, All -> 100ms.
// Returns a monotonic request token for cancel_fetch() / stale-response guarding.
pub fn LinearSyncClient::fetch_view(
  self : LinearSyncClient,
  view : ViewTab,
  filter : FilterTag,
  now_ms : Int,
) -> Int {
  let token = self.next_fetch_token
  self.next_fetch_token = self.next_fetch_token + 1
  let delay = match filter {
    Auth => FETCH_AUTH_DELAY_MS
    Perf => FETCH_PERF_DELAY_MS
    All => FETCH_ALL_DELAY_MS
  }
  self.in_flight_fetches.push({ token, due_ms: now_ms + delay, view, filter })
  token
}

pub fn LinearSyncClient::cancel_fetch(self : LinearSyncClient, token : Int) -> Unit {
  if token <= 0 {
    return
  }
  let kept : Array[PendingFetch] = []
  for f in self.in_flight_fetches {
    if f.token != token {
      kept.push(f)
    }
  }
  self.in_flight_fetches = kept
}

// Queue when offline, or dispatch with 350ms virtual latency when online.
pub fn LinearSyncClient::mutate_issue(
  self : LinearSyncClient,
  issue_id : String,
  patch : IssuePatch,
  force_overwrite : Bool,
  now_ms : Int,
) -> Int {
  let op_id = self.next_op_id
  self.next_op_id = self.next_op_id + 1
  let op : QueuedMutation = { op_id, issue_id, patch, force_overwrite }
  if self.offline {
    self.queue.push(op)
  } else {
    self.in_flight_muts.push({ due_ms: now_ms + MUTATION_DELAY_MS, op })
  }
  op_id
}

// Toggle offline mode. Reconnecting flushes queued mutations (+350ms) and schedules LIN-5 remote delta (+250ms).
pub fn LinearSyncClient::set_offline(
  self : LinearSyncClient,
  next_offline : Bool,
  now_ms : Int,
) -> Unit {
  if self.offline == next_offline {
    return
  }
  self.offline = next_offline
  if !next_offline {
    for op in self.queue {
      self.in_flight_muts.push({ due_ms: now_ms + MUTATION_DELAY_MS, op })
    }
    self.queue.clear()
    self.pending_deltas.push({ due_ms: now_ms + REMOTE_DELTA_DELAY_MS })
  }
}

fn LinearSyncClient::find_server_idx(self : LinearSyncClient, issue_id : String) -> Int {
  for i = 0; i < self.server.length(); i = i + 1 {
    if self.server[i].id == issue_id {
      return i
    }
  }
  -1
}

fn LinearSyncClient::apply_mutation(self : LinearSyncClient, op : QueuedMutation) -> MutationResult {
  let idx = self.find_server_idx(op.issue_id)
  if idx < 0 {
    return {
      op_id: op.op_id,
      ok: false,
      issue_id: op.issue_id,
      issue: None,
      error: "Not found",
      conflict_server_issue: None,
    }
  }

  let cur = self.server[idx]

  // Deterministic failure injection on LIN-2 (first attempt fails, retry succeeds)
  if op.issue_id == "LIN-2" && !self.lin2_failed_once {
    self.lin2_failed_once = true
    return {
      op_id: op.op_id,
      ok: false,
      issue_id: op.issue_id,
      issue: None,
      error: "503 Unavailable",
      conflict_server_issue: None,
    }
  }

  // Deterministic same-field conflict injection on LIN-4 (first non-forced attempt)
  if op.issue_id == "LIN-4" && !self.lin4_conflicted_once && !op.force_overwrite {
    self.lin4_conflicted_once = true
    cur.priority = Urgent
    cur.assignee = "Carol"
    cur.version = cur.version + 1
    return {
      op_id: op.op_id,
      ok: false,
      issue_id: op.issue_id,
      issue: None,
      error: "Conflict",
      conflict_server_issue: Some(clone_issue(cur)),
    }
  }

  // Deterministic non-overlapping field conflict on LIN-6 (server changes assignee only -> 3-way auto-merge)
  if op.issue_id == "LIN-6" && !self.lin6_conflicted_once && !op.force_overwrite {
    self.lin6_conflicted_once = true
    cur.assignee = "ServerEve"
    cur.version = cur.version + 1
    return {
      op_id: op.op_id,
      ok: false,
      issue_id: op.issue_id,
      issue: None,
      error: "Conflict",
      conflict_server_issue: Some(clone_issue(cur)),
    }
  }

  match op.patch.status {
    Some(s) => cur.status = s
    None => ()
  }
  match op.patch.priority {
    Some(p) => cur.priority = p
    None => ()
  }
  match op.patch.assignee {
    Some(a) => cur.assignee = a
    None => ()
  }
  cur.version = cur.version + 1
  {
    op_id: op.op_id,
    ok: true,
    issue_id: op.issue_id,
    issue: Some(clone_issue(cur)),
    error: "",
    conflict_server_issue: None,
  }
}

// Advance virtual clock to now_ms and return any completed fetches, mutations, and remote deltas.
// On idle frames with no due timers, returns immediately with has_events == false (0 UI ops).
pub fn LinearSyncClient::poll(self : LinearSyncClient, now_ms : Int) -> PollEvents {
  let mutations : Array[MutationResult] = []
  let fetches : Array[FetchResult] = []
  let remote_deltas : Array[Issue] = []

  if !self.has_pending_timers() {
    return { mutations, fetches, remote_deltas, has_events: false }
  }

  // 1. Fire due remote deltas (LIN-5 RemoteBob / Urgent)
  if self.pending_deltas.length() > 0 {
    let kept_deltas : Array[PendingDelta] = []
    let mut due_delta_count = 0
    for d in self.pending_deltas {
      if d.due_ms <= now_ms {
        due_delta_count = due_delta_count + 1
      } else {
        kept_deltas.push(d)
      }
    }
    self.pending_deltas = kept_deltas
    for di = 0; di < due_delta_count; di = di + 1 {
      let idx = self.find_server_idx("LIN-5")
      if idx >= 0 {
        let cur = self.server[idx]
        cur.assignee = "RemoteBob"
        cur.priority = Urgent
        cur.version = cur.version + 1
        remote_deltas.push(clone_issue(cur))
      }
    }
  }

  // 2. Fire due mutations
  if self.in_flight_muts.length() > 0 {
    let due_muts : Array[QueuedMutation] = []
    let kept_muts : Array[PendingMutation] = []
    for pm in self.in_flight_muts {
      if pm.due_ms <= now_ms {
        due_muts.push(pm.op)
      } else {
        kept_muts.push(pm)
      }
    }
    self.in_flight_muts = kept_muts
    for op in due_muts {
      mutations.push(self.apply_mutation(op))
    }
  }

  // 3. Fire due fetches
  if self.in_flight_fetches.length() > 0 {
    let due_fetches : Array[PendingFetch] = []
    let kept_fetches : Array[PendingFetch] = []
    for pf in self.in_flight_fetches {
      if pf.due_ms <= now_ms {
        due_fetches.push(pf)
      } else {
        kept_fetches.push(pf)
      }
    }
    self.in_flight_fetches = kept_fetches
    for pf in due_fetches {
      let ids : Array[String] = []
      for issue in self.server {
        if matches_view(issue, pf.view) && matches_filter(issue, pf.filter) {
          ids.push(issue.id)
        }
      }
      fetches.push({ token: pf.token, view: pf.view, filter: pf.filter, ids })
    }
  }

  let has_events = mutations.length() > 0 || fetches.length() > 0 || remote_deltas.length() > 0
  { mutations, fetches, remote_deltas, has_events }
}
`;

export const LINEAR_MBT_THEME = `// Windows 98 Classic visual tokens for Pocket Linear (MoonBit + LVGL 9.6).
// Beveled surfaces use square corners (radius = 0) + 2-layer 3D bevels (@ui.set_bevel),
// and titlebars use horizontal navy-to-sky gradients (@ui.GRAD_HOR).

pub const WIN98_CHROME : Int = 0xc0c0c0
pub const WIN98_WHITE : Int = 0xffffff
pub const WIN98_BLACK : Int = 0x000000
pub const WIN98_SHADOW : Int = 0x808080
pub const WIN98_LIGHT : Int = 0xdfdfdf
pub const WIN98_NAVY : Int = 0x000080
pub const WIN98_SKY : Int = 0x1084d0
pub const WIN98_CREAM : Int = 0xffffe1
pub const WIN98_ROW_ALT : Int = 0xf0f0e8
pub const WIN98_DANGER : Int = 0xa00000
pub const WIN98_WARN : Int = 0x7a5c00
pub const WIN98_GOOD : Int = 0x006400
pub const WIN98_MUTED : Int = 0x404040

pub fn style_root(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_CHROME, 255)
  @ui.set_clip_corner(obj, true)
}

pub fn style_panel(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_CHROME, 255)
  @ui.set_bevel(obj, WIN98_WHITE, WIN98_SHADOW)
}

pub fn style_panel_raised(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_CHROME, 255)
  @ui.set_bevel(obj, WIN98_WHITE, WIN98_BLACK)
}

pub fn style_panel_sunken(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_WHITE, 255)
  @ui.set_bevel(obj, WIN98_SHADOW, WIN98_LIGHT)
}

pub fn style_status_bar(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_CHROME, 255)
  @ui.set_bevel(obj, WIN98_SHADOW, WIN98_WHITE)
}

pub fn style_status_well(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_LIGHT, 255)
  @ui.set_bevel(obj, WIN98_SHADOW, WIN98_WHITE)
  @ui.set_pad(obj, 8, 8, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_START, @ui.FLEX_CENTER)
}

pub fn style_status_well_warn(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_CREAM, 255)
  @ui.set_bevel(obj, WIN98_SHADOW, WIN98_WHITE)
  @ui.set_pad(obj, 8, 8, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_START, @ui.FLEX_CENTER)
}

pub fn style_title_bar(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_grad(obj, WIN98_NAVY, WIN98_SKY, @ui.GRAD_HOR)
  @ui.set_bevel(obj, WIN98_WHITE, WIN98_SHADOW)
  @ui.set_pad(obj, 8, 8, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_START, @ui.FLEX_CENTER)
}

pub fn style_title_bar_row(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_grad(obj, WIN98_NAVY, WIN98_SKY, @ui.GRAD_HOR)
  @ui.set_pad(obj, 8, 8, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_SPACE_BETWEEN, @ui.FLEX_CENTER)
}

pub fn style_btn(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_CHROME, 255)
  @ui.set_bevel(obj, WIN98_WHITE, WIN98_BLACK)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_CENTER, @ui.FLEX_CENTER)
}

pub fn style_btn_left(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_CHROME, 255)
  @ui.set_bevel(obj, WIN98_WHITE, WIN98_BLACK)
  @ui.set_pad(obj, 8, 8, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_START, @ui.FLEX_CENTER)
}

pub fn style_btn_active(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_NAVY, 255)
  @ui.set_bevel(obj, WIN98_SHADOW, WIN98_WHITE)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_CENTER, @ui.FLEX_CENTER)
}

pub fn style_btn_active_left(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_NAVY, 255)
  @ui.set_bevel(obj, WIN98_SHADOW, WIN98_WHITE)
  @ui.set_pad(obj, 8, 8, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_START, @ui.FLEX_CENTER)
}

pub fn style_btn_disabled(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_CHROME, 255)
  @ui.set_bevel(obj, WIN98_WHITE, WIN98_SHADOW)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_CENTER, @ui.FLEX_CENTER)
}

pub fn style_btn_danger(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_DANGER, 255)
  @ui.set_bevel(obj, WIN98_WHITE, WIN98_BLACK)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_CENTER, @ui.FLEX_CENTER)
}

pub fn style_btn_warn_active(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_WARN, 255)
  @ui.set_bevel(obj, WIN98_SHADOW, WIN98_WHITE)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_CENTER, @ui.FLEX_CENTER)
}

pub fn style_row_even(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_border(obj, 0, WIN98_CHROME)
  @ui.set_bg_color(obj, WIN98_WHITE, 255)
  @ui.set_pad(obj, 8, 8, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_COLUMN, @ui.FLEX_CENTER, @ui.FLEX_START)
  @ui.set_clip_corner(obj, true)
}

pub fn style_row_odd(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_border(obj, 0, WIN98_CHROME)
  @ui.set_bg_color(obj, WIN98_ROW_ALT, 255)
  @ui.set_pad(obj, 8, 8, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_COLUMN, @ui.FLEX_CENTER, @ui.FLEX_START)
  @ui.set_clip_corner(obj, true)
}

pub fn style_row_selected(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_border(obj, 0, WIN98_NAVY)
  @ui.set_bg_color(obj, WIN98_NAVY, 255)
  @ui.set_pad(obj, 8, 8, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_COLUMN, @ui.FLEX_CENTER, @ui.FLEX_START)
  @ui.set_clip_corner(obj, true)
}

pub fn style_row_checked(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_border(obj, 0, WIN98_SKY)
  @ui.set_bg_color(obj, WIN98_SKY, 255)
  @ui.set_pad(obj, 8, 8, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_COLUMN, @ui.FLEX_CENTER, @ui.FLEX_START)
  @ui.set_clip_corner(obj, true)
}

pub fn style_detail_title_well(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_WHITE, 255)
  @ui.set_bevel(obj, WIN98_SHADOW, WIN98_WHITE)
  @ui.set_pad(obj, 6, 6, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_START, @ui.FLEX_CENTER)
  @ui.set_clip_corner(obj, true)
}

pub fn style_detail_meta_row(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_pad(obj, 4, 4, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_START, @ui.FLEX_CENTER)
}

pub fn style_error_banner(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_CREAM, 255)
  @ui.set_bevel(obj, WIN98_SHADOW, WIN98_WHITE)
  @ui.set_pad(obj, 8, 8, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_START, @ui.FLEX_CENTER)
  @ui.set_clip_corner(obj, true)
}

pub fn style_modal_backdrop(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_BLACK, 160)
}

pub fn style_modal_window(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_CHROME, 255)
  @ui.set_bevel(obj, WIN98_WHITE, WIN98_BLACK)
}

pub fn style_modal_item(obj : Int) -> Unit {
  @ui.set_radius(obj, 0)
  @ui.set_bg_color(obj, WIN98_CHROME, 255)
  @ui.set_bevel(obj, WIN98_WHITE, WIN98_BLACK)
  @ui.set_pad(obj, 12, 12, 0, 0)
  @ui.set_flex(obj, @ui.FLEX_ROW, @ui.FLEX_START, @ui.FLEX_CENTER)
}

pub fn style_text_primary(obj : Int) -> Unit {
  @ui.set_text_style(obj, WIN98_BLACK, 12, false)
}

pub fn style_text_accent(obj : Int) -> Unit {
  @ui.set_text_style(obj, WIN98_NAVY, 12, false)
}

pub fn style_text_on_accent(obj : Int) -> Unit {
  @ui.set_text_style(obj, WIN98_WHITE, 12, false)
}

pub fn style_text_body(obj : Int) -> Unit {
  @ui.set_text_style(obj, WIN98_BLACK, 12, false)
}

pub fn style_text_muted(obj : Int) -> Unit {
  @ui.set_text_style(obj, WIN98_MUTED, 12, false)
}

pub fn style_text_disabled(obj : Int) -> Unit {
  @ui.set_text_style(obj, WIN98_SHADOW, 12, false)
}

pub fn style_text_good(obj : Int) -> Unit {
  @ui.set_text_style(obj, WIN98_GOOD, 12, false)
}

pub fn style_text_warn(obj : Int) -> Unit {
  @ui.set_text_style(obj, WIN98_WARN, 12, false)
}

pub fn style_text_bad(obj : Int) -> Unit {
  @ui.set_text_style(obj, WIN98_DANGER, 12, false)
}

pub fn style_text_title_hint(obj : Int) -> Unit {
  @ui.set_text_style(obj, WIN98_CREAM, 10, false)
}

pub fn style_text_title_synced(obj : Int) -> Unit {
  @ui.set_text_style(obj, 0xccffcc, 10, false)
}

pub fn style_text_title_failed(obj : Int) -> Unit {
  @ui.set_text_style(obj, 0xffcccc, 10, false)
}

pub fn style_row_id(obj : Int) -> Unit {
  @ui.set_text_style(obj, WIN98_NAVY, 10, false)
}

pub fn style_row_id_selected(obj : Int) -> Unit {
  @ui.set_text_style(obj, WIN98_CREAM, 10, false)
}

pub fn style_row_title(obj : Int) -> Unit {
  @ui.set_text_style(obj, WIN98_BLACK, 10, false)
}

pub fn style_row_title_selected(obj : Int) -> Unit {
  @ui.set_text_style(obj, WIN98_WHITE, 10, false)
}
`;
