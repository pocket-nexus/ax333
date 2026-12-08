// hd-lang ports of the Pocket Linear shared domain modules:
// exact 480x272 geometry (metrics.hd), deterministic virtual-clock mock sync
// engine (sync.hd: 60 seeded issues, LIN-2 503 failure + retry, LIN-4 same-field
// conflict, LIN-6 non-overlapping conflict, LIN-3 blockedBy LIN-1, out-of-order
// fetch_view latencies, offline queue + reconnect flush + LIN-5 remote delta),
// and Windows 98 Classic UI style helpers (theme.hd).

export const LINEAR_HD_DOMAIN_MOD = `pub use pkg.domain.{metrics, sync, theme}
`;

export const LINEAR_HD_METRICS = `# Fixed 480x272 geometry constants for Pocket Linear (native PSP landscape).
use pkg.ui.{Rect}

pub let SCREEN_W: i32 = 480
pub let SCREEN_H: i32 = 272
pub let SIDEBAR_W: i32 = 108
pub let TOPBAR_H: i32 = 32
pub let LIST_W: i32 = 204
pub let DETAIL_X: i32 = 312
pub let DETAIL_W: i32 = 168
pub let ROW_H: i32 = 26
pub let VISIBLE_ROWS: i32 = 8

pub let VIEW_BTN_INBOX: Rect = Rect { x: 6, y: 32, w: 96, h: 28 }
pub let VIEW_BTN_ACTIVE: Rect = Rect { x: 6, y: 64, w: 96, h: 28 }
pub let VIEW_BTN_BACKLOG: Rect = Rect { x: 6, y: 96, w: 96, h: 28 }

pub let PRIO_FILTER_RECT: Rect = Rect { x: 6, y: 134, w: 96, h: 28 }
pub let SORT_BTN_RECT: Rect = Rect { x: 6, y: 168, w: 96, h: 28 }
pub let OFFLINE_BTN_RECT: Rect = Rect { x: 6, y: 204, w: 96, h: 28 }
pub let PALETTE_BTN_RECT: Rect = Rect { x: 6, y: 236, w: 96, h: 28 }

pub let BLOCKER_JUMP_RECT: Rect = Rect { x: 114, y: 204, w: 120, h: 28 }
pub let BLOCKER_FORCE_RECT: Rect = Rect { x: 246, y: 204, w: 120, h: 28 }

pub let FILTER_RECT_ALL: Rect = Rect { x: 114, y: 4, w: 48, h: 24 }
pub let FILTER_RECT_AUTH: Rect = Rect { x: 166, y: 4, w: 54, h: 24 }
pub let FILTER_RECT_PERF: Rect = Rect { x: 224, y: 4, w: 54, h: 24 }

pub let UNDO_BTN_RECT: Rect = Rect { x: 282, y: 4, w: 58, h: 24 }
pub let SELECT_BTN_RECT: Rect = Rect { x: 344, y: 4, w: 62, h: 24 }
pub let REDO_BTN_RECT: Rect = Rect { x: 410, y: 4, w: 62, h: 24 }

pub let DETAIL_NEXT_STATUS_RECT: Rect = Rect { x: 320, y: 150, w: 152, h: 26 }
pub let DETAIL_CYCLE_PRIO_RECT: Rect = Rect { x: 320, y: 182, w: 152, h: 26 }
pub let DETAIL_ASSIGN_RECT: Rect = Rect { x: 320, y: 214, w: 152, h: 26 }

pub let RETRY_BTN_RECT: Rect = Rect { x: 404, y: 244, w: 68, h: 24 }
pub let BULK_DONE_RECT: Rect = Rect { x: 114, y: 244, w: 116, h: 24 }
pub let BULK_URGENT_RECT: Rect = Rect { x: 236, y: 244, w: 124, h: 24 }

pub let CONFLICT_KEEP_MINE_RECT: Rect = Rect { x: 104, y: 166, w: 126, h: 28 }
pub let CONFLICT_USE_SERVER_RECT: Rect = Rect { x: 250, y: 166, w: 126, h: 28 }

pub fn palette_item_rect(index: i32) -> Rect:
    Rect { x: 100, y: 72 + index * 32, w: 280, h: 28 }

pub fn list_row_rect(visible_index: i32) -> Rect:
    Rect { x: SIDEBAR_W, y: TOPBAR_H + visible_index * ROW_H, w: LIST_W, h: ROW_H }
`;

export const LINEAR_HD_SYNC = `# Deterministic mock Linear sync engine driven by virtual clock \`now_ms: i32\`
# (from \`ui.tick_ms()\`, zero wall-clock timers).
#
# Built-in deterministic test hooks:
#   - \`LIN-2\`: first mutation fails with "503 Unavailable"; subsequent retry succeeds.
#   - \`LIN-4\`: first non-forced mutation triggers same-field server conflict (priority=Urgent, assignee="Carol", version+1).
#   - \`LIN-6\`: first non-forced mutation triggers non-overlapping server conflict (assignee="ServerEve", version+1) for 3-way auto-merge.
#   - \`LIN-3\`: seeded with \`blocked_by: ["LIN-1"]\` for dependency guard.
#   - \`fetch_view(view, filter, now_ms)\`: Auth=600ms, Perf=150ms, All=100ms (tests stale response cancellation).
#   - Offline mode queues mutations locally; reconnecting flushes queue (350ms settle) AND emits a remote delta updating LIN-5 at +250ms.

@derive(Eq)
pub enum IssueStatus:
    Backlog
    Todo
    InProgress
    Done

@derive(Eq)
pub enum IssuePriority:
    Low
    Medium
    High
    Urgent

@derive(Eq)
pub enum ViewTab:
    Inbox
    Active
    Backlog

@derive(Eq)
pub enum FilterTag:
    All
    Auth
    Perf

@derive(Eq)
pub enum IssueTag:
    Auth
    Perf
    Ui

pub struct Issue:
    pub id: string
    pub title: string
    pub status: IssueStatus
    pub priority: IssuePriority
    pub assignee: string
    pub tag: IssueTag
    pub version: i32
    pub blocked_by: List[string]

pub struct IssuePatch:
    pub status: IssueStatus?
    pub priority: IssuePriority?
    pub assignee: string?

pub struct MutationResult:
    pub op_id: i32
    pub ok: bool
    pub issue_id: string
    pub issue: Issue?
    pub error: string
    pub conflict_server_issue: Issue?

pub struct FetchResult:
    pub token: i32
    pub view: ViewTab
    pub filter: FilterTag
    pub ids: List[string]

pub struct ViewCounts:
    pub inbox: i32
    pub active: i32
    pub backlog: i32

pub struct PollEvents:
    pub mutations: List[MutationResult]
    pub fetches: List[FetchResult]
    pub remote_deltas: List[Issue]
    pub has_events: bool

struct QueuedMutation:
    op_id: i32
    issue_id: string
    patch: IssuePatch
    force_overwrite: bool

struct PendingMutation:
    due_ms: i32
    op: QueuedMutation

struct PendingFetch:
    token: i32
    due_ms: i32
    view: ViewTab
    filter: FilterTag

struct PendingDelta:
    due_ms: i32

pub let MUTATION_DELAY_MS: i32 = 350
pub let FETCH_AUTH_DELAY_MS: i32 = 600
pub let FETCH_PERF_DELAY_MS: i32 = 150
pub let FETCH_ALL_DELAY_MS: i32 = 100
pub let REMOTE_DELTA_DELAY_MS: i32 = 250

pub fn empty_patch() -> IssuePatch:
    IssuePatch { status: .None, priority: .None, assignee: .None }

pub fn patch_status(s: IssueStatus) -> IssuePatch:
    IssuePatch { status: .Some(s), priority: .None, assignee: .None }

pub fn patch_priority(p: IssuePriority) -> IssuePatch:
    IssuePatch { status: .None, priority: .Some(p), assignee: .None }

pub fn patch_assignee(a: string) -> IssuePatch:
    IssuePatch { status: .None, priority: .None, assignee: .Some(a) }

pub fn next_status(s: IssueStatus) -> IssueStatus:
    match s:
        .Backlog => .Todo
        .Todo => .InProgress
        .InProgress => .Done
        .Done => .Backlog

pub fn next_priority(p: IssuePriority) -> IssuePriority:
    match p:
        .Low => .Medium
        .Medium => .High
        .High => .Urgent
        .Urgent => .Low

pub fn status_code(s: IssueStatus) -> string:
    match s:
        .Todo => "[T]"
        .InProgress => "[P]"
        .Done => "[D]"
        .Backlog => "[B]"

pub fn status_name(s: IssueStatus) -> string:
    match s:
        .Todo => "todo"
        .InProgress => "in_progress"
        .Done => "done"
        .Backlog => "backlog"

pub fn priority_code(p: IssuePriority) -> string:
    match p:
        .Urgent => "P0"
        .High => "P1"
        .Medium => "P2"
        .Low => "P3"

pub fn priority_name(p: IssuePriority) -> string:
    match p:
        .Urgent => "urgent"
        .High => "high"
        .Medium => "medium"
        .Low => "low"

pub fn priority_rank(p: IssuePriority) -> i32:
    match p:
        .Urgent => 0
        .High => 1
        .Medium => 2
        .Low => 3

pub fn matches_view(issue: &Issue, view: ViewTab) -> bool:
    match view:
        .Inbox => issue.status == .Todo
        .Active => issue.status == .InProgress
        .Backlog => issue.status == .Backlog || issue.status == .Done

pub fn matches_filter(issue: &Issue, filter: FilterTag) -> bool:
    match filter:
        .All => true
        .Auth => issue.tag == .Auth
        .Perf => issue.tag == .Perf

pub fn count_by_view(issues: &List[Issue]) -> ViewCounts:
    let inbox: i32 = 0
    let active: i32 = 0
    let backlog: i32 = 0
    for it in issues:
        if it.status == .Todo:
            inbox = inbox + 1
        else if it.status == .InProgress:
            active = active + 1
        else:
            backlog = backlog + 1
    ViewCounts { inbox: inbox, active: active, backlog: backlog }

fn seed_title(idx: i32) -> string:
    if idx == 0: "Fix SSO token refresh"
    else if idx == 1: "Zero-copy glyph cache"
    else if idx == 2: "OAuth PKCE redirect race"
    else if idx == 3: "Reduce QuickJS GC pause"
    else if idx == 4: "Session cookie rotation"
    else if idx == 5: "Windowed list overscan"
    else if idx == 6: "Passkey fallback modal"
    else if idx == 7: "Batch HostOps flush"
    else if idx == 8: "Compact detail divider"
    else: "Audit RBAC scopes"

fn seed_tag(idx: i32) -> IssueTag:
    if idx == 0 || idx == 2 || idx == 4 || idx == 6 || idx == 9: .Auth
    else if idx == 8: .Ui
    else: .Perf

fn seed_base_status(idx: i32) -> IssueStatus:
    if idx < 5: .Todo
    else if idx < 8: .InProgress
    else: .Backlog

fn seed_priority(idx: i32) -> IssuePriority:
    if idx == 0 || idx == 7: .Urgent
    else if idx == 1 || idx == 2 || idx == 5: .High
    else if idx == 8: .Low
    else: .Medium

fn seed_assignee(idx: i32) -> string:
    if idx == 0 || idx == 4 || idx == 7: "Alice"
    else if idx == 1 || idx == 5 || idx == 9: "Bob"
    else if idx == 3 || idx == 6: "Carol"
    else: "Unassigned"

pub fn seed_issues() -> List[Issue]:
    let mut out: List[Issue] = []
    let i: i32 = 0
    while i < 60:
        base_idx := i % 10
        base_title := seed_title(base_idx)
        title := if i < 10: base_title else: "\${base_title} #\${(i / 10) + 1}"
        status := if i < 16:
            if i < 5: IssueStatus.Todo else if i < 10: seed_base_status(base_idx) else: IssueStatus.Todo
        else if i < 32:
            IssueStatus.InProgress
        else:
            IssueStatus.Backlog
        let mut blockers: List[string] = []
        if i == 2:
            blockers.push("LIN-1")
        out.push(Issue {
            id: "LIN-\${i + 1}",
            title: title,
            status: status,
            priority: seed_priority(base_idx),
            assignee: seed_assignee(base_idx),
            tag: seed_tag(base_idx),
            version: 1,
            blocked_by: blockers,
        })
        i = i + 1
    out

pub struct LinearSyncClient:
    server: List[Issue]
    lin2_failed_once: bool
    lin4_conflicted_once: bool
    lin6_conflicted_once: bool
    offline: bool
    queue: List[QueuedMutation]
    in_flight_muts: List[PendingMutation]
    in_flight_fetches: List[PendingFetch]
    pending_deltas: List[PendingDelta]
    next_op_id: i32
    next_fetch_token: i32

pub fn create_sync_client() -> LinearSyncClient:
    LinearSyncClient {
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

impl LinearSyncClient:
    pub fn get_initial_snapshot(&self) -> List[Issue]:
        let mut out: List[Issue] = []
        for it in self.server:
            out.push(it)
        out

    pub fn is_offline(&self) -> bool:
        self.offline

    pub fn pending_queue_count(&self) -> i32:
        i32(self.queue.len())

    pub fn has_pending_timers(&self) -> bool:
        !self.in_flight_muts.is_empty() || !self.in_flight_fetches.is_empty() || !self.pending_deltas.is_empty()

    # Async view query with deliberate out-of-order latencies:
    #   Auth -> 600ms, Perf -> 150ms, All -> 100ms.
    # Returns a monotonic request token for cancel_fetch() / stale-response guarding.
    pub fn fetch_view(&mut self, view: ViewTab, filter: FilterTag, now_ms: i32) -> i32:
        token := self.next_fetch_token
        self.next_fetch_token = self.next_fetch_token + 1
        delay := match filter:
            .Auth => FETCH_AUTH_DELAY_MS
            .Perf => FETCH_PERF_DELAY_MS
            .All => FETCH_ALL_DELAY_MS
        self.in_flight_fetches.push(PendingFetch {
            token: token,
            due_ms: now_ms + delay,
            view: view,
            filter: filter,
        })
        token

    pub fn cancel_fetch(&mut self, token: i32) -> void:
        if token <= 0:
            return
        let mut kept: List[PendingFetch] = []
        for f in self.in_flight_fetches:
            if f.token != token:
                kept.push(f)
        self.in_flight_fetches = kept

    # Queue when offline, or dispatch with 350ms virtual latency when online.
    pub fn mutate_issue(&mut self, issue_id: string, patch: IssuePatch, force_overwrite: bool, now_ms: i32) -> i32:
        op_id := self.next_op_id
        self.next_op_id = self.next_op_id + 1
        op := QueuedMutation {
            op_id: op_id,
            issue_id: issue_id,
            patch: patch,
            force_overwrite: force_overwrite,
        }
        if self.offline:
            self.queue.push(op)
        else:
            self.in_flight_muts.push(PendingMutation {
                due_ms: now_ms + MUTATION_DELAY_MS,
                op: op,
            })
        op_id

    # Toggle offline mode. Reconnecting flushes queued mutations (+350ms) and schedules LIN-5 remote delta (+250ms).
    pub fn set_offline(&mut self, next_offline: bool, now_ms: i32) -> void:
        if self.offline == next_offline:
            return
        self.offline = next_offline
        if !next_offline:
            for op in self.queue:
                self.in_flight_muts.push(PendingMutation {
                    due_ms: now_ms + MUTATION_DELAY_MS,
                    op: op,
                })
            self.queue.clear()
            self.pending_deltas.push(PendingDelta {
                due_ms: now_ms + REMOTE_DELTA_DELAY_MS,
            })

    # Advance virtual clock to now_ms and return any completed fetches, mutations, and remote deltas.
    # On idle frames with no due timers, returns immediately with has_events == false (0 UI ops).
    pub fn poll(&mut self, now_ms: i32) -> PollEvents:
        let mut mutations: List[MutationResult] = []
        let mut fetches: List[FetchResult] = []
        let mut remote_deltas: List[Issue] = []

        if !self.has_pending_timers():
            return PollEvents {
                mutations: mutations,
                fetches: fetches,
                remote_deltas: remote_deltas,
                has_events: false,
            }

        # 1. Fire due remote deltas (LIN-5 RemoteBob / Urgent)
        if !self.pending_deltas.is_empty():
            let mut kept_deltas: List[PendingDelta] = []
            let due_delta_count: i32 = 0
            for d in self.pending_deltas:
                if d.due_ms <= now_ms:
                    due_delta_count = due_delta_count + 1
                else:
                    kept_deltas.push(d)
            self.pending_deltas = kept_deltas
            let di: i32 = 0
            while di < due_delta_count:
                idx := self.find_server_idx("LIN-5")
                if idx >= 0:
                    u := usize(idx)
                    let mut cur = self.server[u]
                    cur.assignee = "RemoteBob"
                    cur.priority = .Urgent
                    cur.version = cur.version + 1
                    self.server[u] = cur
                    remote_deltas.push(cur)
                di = di + 1

        # 2. Fire due mutations
        if !self.in_flight_muts.is_empty():
            let mut due_muts: List[QueuedMutation] = []
            let mut kept_muts: List[PendingMutation] = []
            for pm in self.in_flight_muts:
                if pm.due_ms <= now_ms:
                    due_muts.push(pm.op)
                else:
                    kept_muts.push(pm)
            self.in_flight_muts = kept_muts
            for op in due_muts:
                res := self.apply_mutation(op)
                mutations.push(res)

        # 3. Fire due fetches
        if !self.in_flight_fetches.is_empty():
            let mut due_fetches: List[PendingFetch] = []
            let mut kept_fetches: List[PendingFetch] = []
            for pf in self.in_flight_fetches:
                if pf.due_ms <= now_ms:
                    due_fetches.push(pf)
                else:
                    kept_fetches.push(pf)
            self.in_flight_fetches = kept_fetches
            for pf in due_fetches:
                let mut ids: List[string] = []
                for issue in self.server:
                    if matches_view(&issue, pf.view) && matches_filter(&issue, pf.filter):
                        ids.push(issue.id)
                fetches.push(FetchResult {
                    token: pf.token,
                    view: pf.view,
                    filter: pf.filter,
                    ids: ids,
                })

        has_ev := !mutations.is_empty() || !fetches.is_empty() || !remote_deltas.is_empty()
        PollEvents {
            mutations: mutations,
            fetches: fetches,
            remote_deltas: remote_deltas,
            has_events: has_ev,
        }

    fn find_server_idx(&self, issue_id: string) -> i32:
        n := self.server.len()
        for i in 0..n:
            if self.server[i].id == issue_id:
                return i32(i)
        -1

    fn apply_mutation(&mut self, op: QueuedMutation) -> MutationResult:
        idx := self.find_server_idx(op.issue_id)
        if idx < 0:
            return MutationResult {
                op_id: op.op_id,
                ok: false,
                issue_id: op.issue_id,
                issue: .None,
                error: "Not found",
                conflict_server_issue: .None,
            }

        u := usize(idx)

        # Deterministic failure injection on LIN-2 (first attempt fails, retry succeeds)
        if op.issue_id == "LIN-2" && !self.lin2_failed_once:
            self.lin2_failed_once = true
            return MutationResult {
                op_id: op.op_id,
                ok: false,
                issue_id: op.issue_id,
                issue: .None,
                error: "503 Unavailable",
                conflict_server_issue: .None,
            }

        # Deterministic same-field conflict injection on LIN-4 (first non-forced attempt)
        if op.issue_id == "LIN-4" && !self.lin4_conflicted_once && !op.force_overwrite:
            self.lin4_conflicted_once = true
            let mut remote = self.server[u]
            remote.priority = .Urgent
            remote.assignee = "Carol"
            remote.version = remote.version + 1
            self.server[u] = remote
            return MutationResult {
                op_id: op.op_id,
                ok: false,
                issue_id: op.issue_id,
                issue: .None,
                error: "Conflict",
                conflict_server_issue: .Some(remote),
            }

        # Deterministic non-overlapping field conflict on LIN-6 (server changes assignee only -> 3-way auto-merge)
        if op.issue_id == "LIN-6" && !self.lin6_conflicted_once && !op.force_overwrite:
            self.lin6_conflicted_once = true
            let mut remote = self.server[u]
            remote.assignee = "ServerEve"
            remote.version = remote.version + 1
            self.server[u] = remote
            return MutationResult {
                op_id: op.op_id,
                ok: false,
                issue_id: op.issue_id,
                issue: .None,
                error: "Conflict",
                conflict_server_issue: .Some(remote),
            }

        let mut updated = self.server[u]
        match op.patch.status:
            .Some(s) => updated.status = s
            .None => pass
        match op.patch.priority:
            .Some(p) => updated.priority = p
            .None => pass
        match op.patch.assignee:
            .Some(a) => updated.assignee = a
            .None => pass
        updated.version = updated.version + 1
        self.server[u] = updated
        MutationResult {
            op_id: op.op_id,
            ok: true,
            issue_id: op.issue_id,
            issue: .Some(updated),
            error: "",
            conflict_server_issue: .None,
        }
`;

export const LINEAR_HD_THEME = `# Windows 98 Classic visual tokens for Pocket Linear (hd-lang + LVGL 9.6).
# Beveled surfaces use square corners (radius = 0) + 2-layer 3D bevels (set_bevel),
# and titlebars use horizontal navy-to-sky gradients (GRAD_HOR).
use pkg.ui.{Ui, GRAD_HOR, FLEX_ROW, FLEX_COLUMN, FLEX_START, FLEX_CENTER, FLEX_SPACE_BETWEEN}

pub let WIN98_CHROME: i32 = 0xc0c0c0
pub let WIN98_WHITE: i32 = 0xffffff
pub let WIN98_BLACK: i32 = 0x000000
pub let WIN98_SHADOW: i32 = 0x808080
pub let WIN98_LIGHT: i32 = 0xdfdfdf
pub let WIN98_NAVY: i32 = 0x000080
pub let WIN98_SKY: i32 = 0x1084d0
pub let WIN98_CREAM: i32 = 0xffffe1
pub let WIN98_ROW_ALT: i32 = 0xf0f0e8
pub let WIN98_DANGER: i32 = 0xa00000
pub let WIN98_WARN: i32 = 0x7a5c00
pub let WIN98_GOOD: i32 = 0x006400
pub let WIN98_MUTED: i32 = 0x404040

pub fn style_root(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_CHROME, 255)
    ui.set_clip_corner(obj, 1)

pub fn style_panel(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_CHROME, 255)
    ui.set_bevel(obj, WIN98_WHITE, WIN98_SHADOW)

pub fn style_panel_raised(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_CHROME, 255)
    ui.set_bevel(obj, WIN98_WHITE, WIN98_BLACK)

pub fn style_panel_sunken(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_WHITE, 255)
    ui.set_bevel(obj, WIN98_SHADOW, WIN98_LIGHT)

pub fn style_status_bar(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_CHROME, 255)
    ui.set_bevel(obj, WIN98_SHADOW, WIN98_WHITE)

pub fn style_status_well(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_LIGHT, 255)
    ui.set_bevel(obj, WIN98_SHADOW, WIN98_WHITE)
    ui.set_pad(obj, 8, 8, 0, 0)
    ui.set_flex(obj, FLEX_ROW, FLEX_START, FLEX_CENTER)

pub fn style_status_well_warn(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_CREAM, 255)
    ui.set_bevel(obj, WIN98_SHADOW, WIN98_WHITE)
    ui.set_pad(obj, 8, 8, 0, 0)
    ui.set_flex(obj, FLEX_ROW, FLEX_START, FLEX_CENTER)

pub fn style_title_bar(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_grad(obj, WIN98_NAVY, WIN98_SKY, GRAD_HOR)
    ui.set_bevel(obj, WIN98_WHITE, WIN98_SHADOW)
    ui.set_pad(obj, 8, 8, 0, 0)
    ui.set_flex(obj, FLEX_ROW, FLEX_START, FLEX_CENTER)

pub fn style_title_bar_row(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_grad(obj, WIN98_NAVY, WIN98_SKY, GRAD_HOR)
    ui.set_pad(obj, 8, 8, 0, 0)
    ui.set_flex(obj, FLEX_ROW, FLEX_SPACE_BETWEEN, FLEX_CENTER)

pub fn style_btn(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_CHROME, 255)
    ui.set_bevel(obj, WIN98_WHITE, WIN98_BLACK)
    ui.set_flex(obj, FLEX_ROW, FLEX_CENTER, FLEX_CENTER)

pub fn style_btn_left(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_CHROME, 255)
    ui.set_bevel(obj, WIN98_WHITE, WIN98_BLACK)
    ui.set_pad(obj, 8, 8, 0, 0)
    ui.set_flex(obj, FLEX_ROW, FLEX_START, FLEX_CENTER)

pub fn style_btn_active(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_NAVY, 255)
    ui.set_bevel(obj, WIN98_SHADOW, WIN98_WHITE)
    ui.set_flex(obj, FLEX_ROW, FLEX_CENTER, FLEX_CENTER)

pub fn style_btn_active_left(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_NAVY, 255)
    ui.set_bevel(obj, WIN98_SHADOW, WIN98_WHITE)
    ui.set_pad(obj, 8, 8, 0, 0)
    ui.set_flex(obj, FLEX_ROW, FLEX_START, FLEX_CENTER)

pub fn style_btn_disabled(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_CHROME, 255)
    ui.set_bevel(obj, WIN98_WHITE, WIN98_SHADOW)
    ui.set_flex(obj, FLEX_ROW, FLEX_CENTER, FLEX_CENTER)

pub fn style_btn_danger(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_DANGER, 255)
    ui.set_bevel(obj, WIN98_WHITE, WIN98_BLACK)
    ui.set_flex(obj, FLEX_ROW, FLEX_CENTER, FLEX_CENTER)

pub fn style_btn_warn_active(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_WARN, 255)
    ui.set_bevel(obj, WIN98_SHADOW, WIN98_WHITE)
    ui.set_flex(obj, FLEX_ROW, FLEX_CENTER, FLEX_CENTER)

pub fn style_row_even(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_border(obj, 0, WIN98_CHROME)
    ui.set_bg_color(obj, WIN98_WHITE, 255)
    ui.set_pad(obj, 8, 8, 0, 0)
    ui.set_flex(obj, FLEX_COLUMN, FLEX_CENTER, FLEX_START)
    ui.set_clip_corner(obj, 1)

pub fn style_row_odd(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_border(obj, 0, WIN98_CHROME)
    ui.set_bg_color(obj, WIN98_ROW_ALT, 255)
    ui.set_pad(obj, 8, 8, 0, 0)
    ui.set_flex(obj, FLEX_COLUMN, FLEX_CENTER, FLEX_START)
    ui.set_clip_corner(obj, 1)

pub fn style_row_selected(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_border(obj, 0, WIN98_NAVY)
    ui.set_bg_color(obj, WIN98_NAVY, 255)
    ui.set_pad(obj, 8, 8, 0, 0)
    ui.set_flex(obj, FLEX_COLUMN, FLEX_CENTER, FLEX_START)
    ui.set_clip_corner(obj, 1)

pub fn style_row_checked(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_border(obj, 0, WIN98_SKY)
    ui.set_bg_color(obj, WIN98_SKY, 255)
    ui.set_pad(obj, 8, 8, 0, 0)
    ui.set_flex(obj, FLEX_COLUMN, FLEX_CENTER, FLEX_START)
    ui.set_clip_corner(obj, 1)

pub fn style_detail_title_well(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_WHITE, 255)
    ui.set_bevel(obj, WIN98_SHADOW, WIN98_WHITE)
    ui.set_pad(obj, 6, 6, 0, 0)
    ui.set_flex(obj, FLEX_ROW, FLEX_START, FLEX_CENTER)
    ui.set_clip_corner(obj, 1)

pub fn style_detail_meta_row(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_pad(obj, 4, 4, 0, 0)
    ui.set_flex(obj, FLEX_ROW, FLEX_START, FLEX_CENTER)

pub fn style_error_banner(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_CREAM, 255)
    ui.set_bevel(obj, WIN98_SHADOW, WIN98_WHITE)
    ui.set_pad(obj, 8, 8, 0, 0)
    ui.set_flex(obj, FLEX_ROW, FLEX_START, FLEX_CENTER)
    ui.set_clip_corner(obj, 1)

pub fn style_modal_backdrop(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_BLACK, 160)

pub fn style_modal_window(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_CHROME, 255)
    ui.set_bevel(obj, WIN98_WHITE, WIN98_BLACK)

pub fn style_modal_item(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_radius(obj, 0)
    ui.set_bg_color(obj, WIN98_CHROME, 255)
    ui.set_bevel(obj, WIN98_WHITE, WIN98_BLACK)
    ui.set_pad(obj, 12, 12, 0, 0)
    ui.set_flex(obj, FLEX_ROW, FLEX_START, FLEX_CENTER)

pub fn style_text_primary(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(obj, WIN98_BLACK, 12, 0)

pub fn style_text_accent(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(obj, WIN98_NAVY, 12, 0)

pub fn style_text_on_accent(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(obj, WIN98_WHITE, 12, 0)

pub fn style_text_body(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(obj, WIN98_BLACK, 12, 0)

pub fn style_text_muted(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(obj, WIN98_MUTED, 12, 0)

pub fn style_text_disabled(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(obj, WIN98_SHADOW, 12, 0)

pub fn style_text_good(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(obj, WIN98_GOOD, 12, 0)

pub fn style_text_warn(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(obj, WIN98_WARN, 12, 0)

pub fn style_text_bad(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(obj, WIN98_DANGER, 12, 0)

pub fn style_text_title_hint(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(obj, WIN98_CREAM, 10, 0)

pub fn style_text_title_synced(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(obj, 0xccffcc, 10, 0)

pub fn style_text_title_failed(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(obj, 0xffcccc, 10, 0)

pub fn style_row_id(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(obj, WIN98_NAVY, 10, 0)

pub fn style_row_id_selected(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(obj, WIN98_CREAM, 10, 0)

pub fn style_row_title(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(obj, WIN98_BLACK, 10, 0)

pub fn style_row_title_selected(obj: i32) -> void $ Ui:
    ui := $.use(Ui)
    ui.set_text_style(obj, WIN98_WHITE, 10, 0)
`;
