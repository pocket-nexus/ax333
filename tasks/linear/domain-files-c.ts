// C ports of the Pocket Linear shared domain modules for the C + LVGL track:
// exact 480x272 geometry, deterministic mock sync engine (60 seeded issues,
// LIN-2 failure, LIN-4/LIN-6 conflicts, LIN-3 blockedBy LIN-1, out-of-order
// fetchView latencies, offline queue + LIN-5 remote delta), virtual-clock
// cancellable timer adapter, and Windows 98 Classic shared lv_style_t tokens.

export const LINEAR_METRICS_H = `/* Fixed 480x272 geometry constants for Pocket Linear (native PSP landscape). */
#ifndef LINEAR_METRICS_H
#define LINEAR_METRICS_H

#define SCREEN_W 480
#define SCREEN_H 272
#define SIDEBAR_W 108
#define TOPBAR_H 32
#define LIST_W 204
#define DETAIL_X (SIDEBAR_W + LIST_W) /* 312 */
#define DETAIL_W (SCREEN_W - DETAIL_X) /* 168 */
#define ROW_H 26
#define VISIBLE_ROWS 8

typedef struct {
    int x;
    int y;
    int w;
    int h;
} rect_t;

static const rect_t VIEW_BTN_INBOX = {6, 32, 96, 28};
static const rect_t VIEW_BTN_ACTIVE = {6, 64, 96, 28};
static const rect_t VIEW_BTN_BACKLOG = {6, 96, 96, 28};

static const rect_t PRIO_FILTER_RECT = {6, 134, 96, 28};
static const rect_t SORT_BTN_RECT = {6, 168, 96, 28};
static const rect_t OFFLINE_BTN_RECT = {6, 204, 96, 28};
static const rect_t PALETTE_BTN_RECT = {6, 236, 96, 28};

static const rect_t BLOCKER_JUMP_RECT = {114, 204, 120, 28};
static const rect_t BLOCKER_FORCE_RECT = {246, 204, 120, 28};

static const rect_t FILTER_RECT_ALL = {114, 4, 48, 24};
static const rect_t FILTER_RECT_AUTH = {166, 4, 54, 24};
static const rect_t FILTER_RECT_PERF = {224, 4, 54, 24};

static const rect_t UNDO_BTN_RECT = {282, 4, 58, 24};
static const rect_t SELECT_BTN_RECT = {344, 4, 62, 24};
static const rect_t REDO_BTN_RECT = {410, 4, 62, 24};

static const rect_t DETAIL_NEXT_STATUS_RECT = {320, 150, 152, 26};
static const rect_t DETAIL_CYCLE_PRIO_RECT = {320, 182, 152, 26};
static const rect_t DETAIL_ASSIGN_RECT = {320, 214, 152, 26};

static const rect_t RETRY_BTN_RECT = {404, 244, 68, 24};
static const rect_t BULK_DONE_RECT = {114, 244, 116, 24};
static const rect_t BULK_URGENT_RECT = {236, 244, 124, 24};

static const rect_t CONFLICT_KEEP_MINE_RECT = {104, 166, 126, 28};
static const rect_t CONFLICT_USE_SERVER_RECT = {250, 166, 126, 28};

static inline rect_t PALETTE_ITEM_RECT(int index)
{
    rect_t r = {100, 72 + index * 32, 280, 28};
    return r;
}

static inline rect_t LIST_ROW_RECT(int visible_index)
{
    rect_t r = {SIDEBAR_W, TOPBAR_H + visible_index * ROW_H, LIST_W, ROW_H};
    return r;
}

#endif /* LINEAR_METRICS_H */
`;

export const LINEAR_SYNC_H = `/* Deterministic mock sync engine for Pocket Linear driven by a virtual-clock
 * cancellable scheduler (see linear_schedule_lvgl.h). */
#ifndef LINEAR_SYNC_H
#define LINEAR_SYNC_H

#include <stdbool.h>
#include <stdint.h>

#define LINEAR_ID_MAX 16
#define LINEAR_TEXT_MAX 64
#define LINEAR_MAX_ISSUES 64
#define LINEAR_MAX_BLOCKERS 4
#define LINEAR_MAX_QUEUE 64

typedef enum { STATUS_BACKLOG = 0, STATUS_TODO, STATUS_IN_PROGRESS, STATUS_DONE } issue_status_t;
typedef enum { PRIO_LOW = 0, PRIO_MEDIUM, PRIO_HIGH, PRIO_URGENT } issue_priority_t;
typedef enum { VIEW_INBOX = 0, VIEW_ACTIVE, VIEW_BACKLOG } view_tab_t;
typedef enum { FILTER_ALL = 0, FILTER_AUTH, FILTER_PERF } filter_tag_t;
typedef enum { TAG_AUTH = 0, TAG_PERF, TAG_UI } issue_tag_t;

typedef struct {
    char id[LINEAR_ID_MAX];
    char title[LINEAR_TEXT_MAX];
    issue_status_t status;
    issue_priority_t priority;
    char assignee[LINEAR_TEXT_MAX];
    issue_tag_t tag;
    int version;
    char blocked_by[LINEAR_MAX_BLOCKERS][LINEAR_ID_MAX];
    int blocked_by_count;
} linear_issue_t;

typedef struct {
    bool has_status;
    issue_status_t status;
    bool has_priority;
    issue_priority_t priority;
    bool has_assignee;
    char assignee[LINEAR_TEXT_MAX];
} issue_patch_t;

typedef struct {
    bool ok;
    char issue_id[LINEAR_ID_MAX];
    bool has_issue;
    linear_issue_t issue;
    char error[LINEAR_TEXT_MAX];
    bool has_conflict_server_issue;
    linear_issue_t conflict_server_issue;
} mutation_result_t;

typedef struct {
    int inbox;
    int active;
    int backlog;
} view_counts_t;

issue_status_t linear_next_status(issue_status_t s);
issue_priority_t linear_next_priority(issue_priority_t p);
const char * linear_status_code(issue_status_t s);   /* "[B]", "[T]", "[P]", "[D]" */
const char * linear_status_name(issue_status_t s);   /* "backlog", "todo", "in_progress", "done" */
const char * linear_priority_code(issue_priority_t p); /* "P3", "P2", "P1", "P0" */
const char * linear_priority_name(issue_priority_t p); /* "low", "medium", "high", "urgent" */
bool linear_matches_view(const linear_issue_t * issue, view_tab_t view);
bool linear_matches_filter(const linear_issue_t * issue, filter_tag_t filter);
view_counts_t linear_count_by_view(const linear_issue_t * issues, int count);
int linear_seed_issues(linear_issue_t * out, int cap);

/** Cancellable virtual-clock scheduler handle (0 = invalid / already fired). */
typedef uint32_t linear_timer_id_t;
typedef linear_timer_id_t (*linear_schedule_fn)(float seconds, void (*cb)(void * arg), void * arg, void * user);
typedef void (*linear_cancel_fn)(linear_timer_id_t id, void * user);

typedef struct linear_sync_client linear_sync_client_t;
typedef void (*linear_delta_fn)(const linear_issue_t * issues, int count, void * user);
typedef void (*linear_queue_fn)(int count, void * user);
typedef void (*linear_fetch_cb_t)(const char (*ids)[LINEAR_ID_MAX], int count, void * user);
typedef void (*linear_mutate_cb_t)(const mutation_result_t * res, void * user);

linear_sync_client_t * linear_sync_create(linear_schedule_fn schedule, linear_cancel_fn cancel, void * sched_user);
int linear_sync_get_initial_snapshot(linear_sync_client_t * c, linear_issue_t * out, int cap);
bool linear_sync_is_offline(const linear_sync_client_t * c);
int linear_sync_pending_queue_count(const linear_sync_client_t * c);
int linear_sync_on_remote_delta(linear_sync_client_t * c, linear_delta_fn fn, void * user);
void linear_sync_off_remote_delta(linear_sync_client_t * c, int token);
int linear_sync_on_queue_change(linear_sync_client_t * c, linear_queue_fn fn, void * user);
void linear_sync_off_queue_change(linear_sync_client_t * c, int token);

/** Async view query: auth=0.60s, perf=0.15s, all=0.10s. Returns timer id for linear_sync_cancel_fetch(). */
linear_timer_id_t linear_sync_fetch_view(linear_sync_client_t * c, view_tab_t view, filter_tag_t filter,
                                         linear_fetch_cb_t cb, void * user);
void linear_sync_cancel_fetch(linear_sync_client_t * c, linear_timer_id_t timer_id);

/** Optimistic mutation (0.35s latency, or queued when offline). Returns op_id. */
int linear_sync_mutate_issue(linear_sync_client_t * c, const char * issue_id, const issue_patch_t * patch,
                             bool force_overwrite, linear_mutate_cb_t on_settled, void * user);

void linear_sync_set_offline(linear_sync_client_t * c, bool next_offline);

#endif /* LINEAR_SYNC_H */
`;

export const LINEAR_SYNC_C = `#include "linear_sync.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define LINEAR_MAX_LISTENERS 8

typedef struct {
    int op_id;
    char issue_id[LINEAR_ID_MAX];
    issue_patch_t patch;
    bool force_overwrite;
    linear_mutate_cb_t cb;
    void * cb_user;
} queued_mut_t;

struct linear_sync_client {
    linear_issue_t server[LINEAR_MAX_ISSUES];
    int server_count;
    bool lin2_failed_once;
    bool lin4_conflicted_once;
    bool lin6_conflicted_once;
    bool offline;
    queued_mut_t queue[LINEAR_MAX_QUEUE];
    int queue_count;
    int next_op_id;
    linear_schedule_fn schedule;
    linear_cancel_fn cancel;
    void * sched_user;
    linear_delta_fn delta_fns[LINEAR_MAX_LISTENERS];
    void * delta_users[LINEAR_MAX_LISTENERS];
    linear_queue_fn queue_fns[LINEAR_MAX_LISTENERS];
    void * queue_users[LINEAR_MAX_LISTENERS];
};

static void copy_str(char * dst, size_t cap, const char * src)
{
    size_t n = strlen(src);
    if(n >= cap) n = cap - 1;
    memcpy(dst, src, n);
    dst[n] = 0;
}

issue_status_t linear_next_status(issue_status_t s)
{
    return (issue_status_t)(((int)s + 1) % 4);
}

issue_priority_t linear_next_priority(issue_priority_t p)
{
    return (issue_priority_t)(((int)p + 1) % 4);
}

const char * linear_status_code(issue_status_t s)
{
    if(s == STATUS_TODO) return "[T]";
    if(s == STATUS_IN_PROGRESS) return "[P]";
    if(s == STATUS_DONE) return "[D]";
    return "[B]";
}

const char * linear_status_name(issue_status_t s)
{
    if(s == STATUS_TODO) return "todo";
    if(s == STATUS_IN_PROGRESS) return "in_progress";
    if(s == STATUS_DONE) return "done";
    return "backlog";
}

const char * linear_priority_code(issue_priority_t p)
{
    if(p == PRIO_URGENT) return "P0";
    if(p == PRIO_HIGH) return "P1";
    if(p == PRIO_MEDIUM) return "P2";
    return "P3";
}

const char * linear_priority_name(issue_priority_t p)
{
    if(p == PRIO_URGENT) return "urgent";
    if(p == PRIO_HIGH) return "high";
    if(p == PRIO_MEDIUM) return "medium";
    return "low";
}

bool linear_matches_view(const linear_issue_t * issue, view_tab_t view)
{
    if(view == VIEW_INBOX) return issue->status == STATUS_TODO;
    if(view == VIEW_ACTIVE) return issue->status == STATUS_IN_PROGRESS;
    return issue->status == STATUS_BACKLOG || issue->status == STATUS_DONE;
}

bool linear_matches_filter(const linear_issue_t * issue, filter_tag_t filter)
{
    if(filter == FILTER_ALL) return true;
    if(filter == FILTER_AUTH) return issue->tag == TAG_AUTH;
    return issue->tag == TAG_PERF;
}

view_counts_t linear_count_by_view(const linear_issue_t * issues, int count)
{
    view_counts_t vc = {0, 0, 0};
    for(int i = 0; i < count; i++) {
        if(issues[i].status == STATUS_TODO) vc.inbox++;
        else if(issues[i].status == STATUS_IN_PROGRESS) vc.active++;
        else vc.backlog++;
    }
    return vc;
}

typedef struct {
    const char * title;
    issue_tag_t tag;
    issue_status_t status;
    issue_priority_t priority;
    const char * assignee;
} seed_row_t;

static const seed_row_t SEED_TITLES[10] = {
    {"Fix SSO token refresh", TAG_AUTH, STATUS_TODO, PRIO_URGENT, "Alice"},
    {"Zero-copy glyph cache", TAG_PERF, STATUS_TODO, PRIO_HIGH, "Bob"},
    {"OAuth PKCE redirect race", TAG_AUTH, STATUS_TODO, PRIO_HIGH, "Unassigned"},
    {"Reduce QuickJS GC pause", TAG_PERF, STATUS_TODO, PRIO_MEDIUM, "Carol"},
    {"Session cookie rotation", TAG_AUTH, STATUS_TODO, PRIO_MEDIUM, "Alice"},
    {"Windowed list overscan", TAG_PERF, STATUS_IN_PROGRESS, PRIO_HIGH, "Bob"},
    {"Passkey fallback modal", TAG_AUTH, STATUS_IN_PROGRESS, PRIO_MEDIUM, "Carol"},
    {"Batch HostOps flush", TAG_PERF, STATUS_IN_PROGRESS, PRIO_URGENT, "Alice"},
    {"Compact detail divider", TAG_UI, STATUS_BACKLOG, PRIO_LOW, "Unassigned"},
    {"Audit RBAC scopes", TAG_AUTH, STATUS_BACKLOG, PRIO_MEDIUM, "Bob"},
};

int linear_seed_issues(linear_issue_t * out, int cap)
{
    int n = cap < 60 ? cap : 60;
    for(int i = 0; i < n; i++) {
        const seed_row_t * base = &SEED_TITLES[i % 10];
        linear_issue_t * it = &out[i];
        memset(it, 0, sizeof *it);
        snprintf(it->id, sizeof it->id, "LIN-%d", i + 1);
        if(i < 10) {
            copy_str(it->title, sizeof it->title, base->title);
        }
        else {
            snprintf(it->title, sizeof it->title, "%s #%d", base->title, (i / 10) + 1);
        }
        if(i < 16) {
            it->status = i < 5 ? STATUS_TODO : (i < 10 ? base->status : STATUS_TODO);
        }
        else if(i < 32) {
            it->status = STATUS_IN_PROGRESS;
        }
        else {
            it->status = STATUS_BACKLOG;
        }
        it->priority = base->priority;
        copy_str(it->assignee, sizeof it->assignee, base->assignee);
        it->tag = base->tag;
        it->version = 1;
        if(i == 2) {
            copy_str(it->blocked_by[0], sizeof it->blocked_by[0], "LIN-1");
            it->blocked_by_count = 1;
        }
    }
    return n;
}

static linear_issue_t * find_server(linear_sync_client_t * c, const char * id)
{
    for(int i = 0; i < c->server_count; i++) {
        if(strcmp(c->server[i].id, id) == 0) return &c->server[i];
    }
    return NULL;
}

static void emit_queue(linear_sync_client_t * c)
{
    for(int i = 0; i < LINEAR_MAX_LISTENERS; i++) {
        if(c->queue_fns[i]) c->queue_fns[i](c->queue_count, c->queue_users[i]);
    }
}

linear_sync_client_t * linear_sync_create(linear_schedule_fn schedule, linear_cancel_fn cancel, void * sched_user)
{
    linear_sync_client_t * c = (linear_sync_client_t *)calloc(1, sizeof(linear_sync_client_t));
    if(!c) return NULL;
    c->schedule = schedule;
    c->cancel = cancel;
    c->sched_user = sched_user;
    c->next_op_id = 1;
    c->server_count = linear_seed_issues(c->server, LINEAR_MAX_ISSUES);
    return c;
}

int linear_sync_get_initial_snapshot(linear_sync_client_t * c, linear_issue_t * out, int cap)
{
    int n = c->server_count < cap ? c->server_count : cap;
    memcpy(out, c->server, (size_t)n * sizeof(linear_issue_t));
    return n;
}

bool linear_sync_is_offline(const linear_sync_client_t * c) { return c->offline; }
int linear_sync_pending_queue_count(const linear_sync_client_t * c) { return c->queue_count; }

int linear_sync_on_remote_delta(linear_sync_client_t * c, linear_delta_fn fn, void * user)
{
    for(int i = 0; i < LINEAR_MAX_LISTENERS; i++) {
        if(!c->delta_fns[i]) {
            c->delta_fns[i] = fn;
            c->delta_users[i] = user;
            return i;
        }
    }
    return -1;
}

void linear_sync_off_remote_delta(linear_sync_client_t * c, int token)
{
    if(token < 0 || token >= LINEAR_MAX_LISTENERS) return;
    c->delta_fns[token] = NULL;
    c->delta_users[token] = NULL;
}

int linear_sync_on_queue_change(linear_sync_client_t * c, linear_queue_fn fn, void * user)
{
    for(int i = 0; i < LINEAR_MAX_LISTENERS; i++) {
        if(!c->queue_fns[i]) {
            c->queue_fns[i] = fn;
            c->queue_users[i] = user;
            return i;
        }
    }
    return -1;
}

void linear_sync_off_queue_change(linear_sync_client_t * c, int token)
{
    if(token < 0 || token >= LINEAR_MAX_LISTENERS) return;
    c->queue_fns[token] = NULL;
    c->queue_users[token] = NULL;
}

typedef struct {
    linear_sync_client_t * c;
    view_tab_t view;
    filter_tag_t filter;
    linear_fetch_cb_t cb;
    void * user;
} fetch_ctx_t;

static void on_fetch_timer(void * arg)
{
    fetch_ctx_t * fx = (fetch_ctx_t *)arg;
    char ids[LINEAR_MAX_ISSUES][LINEAR_ID_MAX];
    int n = 0;
    for(int i = 0; i < fx->c->server_count; i++) {
        const linear_issue_t * it = &fx->c->server[i];
        if(linear_matches_view(it, fx->view) && linear_matches_filter(it, fx->filter)) {
            copy_str(ids[n], LINEAR_ID_MAX, it->id);
            n++;
        }
    }
    linear_fetch_cb_t cb = fx->cb;
    void * user = fx->user;
    free(fx);
    if(cb) cb((const char (*)[LINEAR_ID_MAX])ids, n, user);
}

linear_timer_id_t linear_sync_fetch_view(linear_sync_client_t * c, view_tab_t view, filter_tag_t filter,
                                         linear_fetch_cb_t cb, void * user)
{
    fetch_ctx_t * fx = (fetch_ctx_t *)calloc(1, sizeof(fetch_ctx_t));
    if(!fx) return 0;
    fx->c = c;
    fx->view = view;
    fx->filter = filter;
    fx->cb = cb;
    fx->user = user;
    float delay = filter == FILTER_AUTH ? 0.60f : (filter == FILTER_PERF ? 0.15f : 0.10f);
    return c->schedule(delay, on_fetch_timer, fx, c->sched_user);
}

void linear_sync_cancel_fetch(linear_sync_client_t * c, linear_timer_id_t timer_id)
{
    if(timer_id && c->cancel) c->cancel(timer_id, c->sched_user);
}

typedef struct {
    linear_sync_client_t * c;
    queued_mut_t op;
} mut_ctx_t;

static void on_mut_timer(void * arg)
{
    mut_ctx_t * mx = (mut_ctx_t *)arg;
    linear_sync_client_t * c = mx->c;
    queued_mut_t op = mx->op;
    free(mx);

    mutation_result_t res;
    memset(&res, 0, sizeof res);
    copy_str(res.issue_id, sizeof res.issue_id, op.issue_id);

    linear_issue_t * cur = find_server(c, op.issue_id);
    if(!cur) {
        copy_str(res.error, sizeof res.error, "Not found");
        if(op.cb) op.cb(&res, op.cb_user);
        return;
    }

    if(strcmp(op.issue_id, "LIN-2") == 0 && !c->lin2_failed_once) {
        c->lin2_failed_once = true;
        copy_str(res.error, sizeof res.error, "503 Unavailable");
        if(op.cb) op.cb(&res, op.cb_user);
        return;
    }

    if(strcmp(op.issue_id, "LIN-4") == 0 && !c->lin4_conflicted_once && !op.force_overwrite) {
        c->lin4_conflicted_once = true;
        cur->priority = PRIO_URGENT;
        copy_str(cur->assignee, sizeof cur->assignee, "Carol");
        cur->version++;
        copy_str(res.error, sizeof res.error, "Conflict");
        res.has_conflict_server_issue = true;
        res.conflict_server_issue = *cur;
        if(op.cb) op.cb(&res, op.cb_user);
        return;
    }

    if(strcmp(op.issue_id, "LIN-6") == 0 && !c->lin6_conflicted_once && !op.force_overwrite) {
        c->lin6_conflicted_once = true;
        copy_str(cur->assignee, sizeof cur->assignee, "ServerEve");
        cur->version++;
        copy_str(res.error, sizeof res.error, "Conflict");
        res.has_conflict_server_issue = true;
        res.conflict_server_issue = *cur;
        if(op.cb) op.cb(&res, op.cb_user);
        return;
    }

    if(op.patch.has_status) cur->status = op.patch.status;
    if(op.patch.has_priority) cur->priority = op.patch.priority;
    if(op.patch.has_assignee) copy_str(cur->assignee, sizeof cur->assignee, op.patch.assignee);
    cur->version++;
    res.ok = true;
    res.has_issue = true;
    res.issue = *cur;
    if(op.cb) op.cb(&res, op.cb_user);
}

static void dispatch_mutation(linear_sync_client_t * c, const queued_mut_t * op)
{
    mut_ctx_t * mx = (mut_ctx_t *)calloc(1, sizeof(mut_ctx_t));
    if(!mx) return;
    mx->c = c;
    mx->op = *op;
    c->schedule(0.35f, on_mut_timer, mx, c->sched_user);
}

int linear_sync_mutate_issue(linear_sync_client_t * c, const char * issue_id, const issue_patch_t * patch,
                             bool force_overwrite, linear_mutate_cb_t on_settled, void * user)
{
    int op_id = c->next_op_id++;
    queued_mut_t op;
    memset(&op, 0, sizeof op);
    op.op_id = op_id;
    copy_str(op.issue_id, sizeof op.issue_id, issue_id);
    if(patch) op.patch = *patch;
    op.force_overwrite = force_overwrite;
    op.cb = on_settled;
    op.cb_user = user;

    if(c->offline) {
        if(c->queue_count < LINEAR_MAX_QUEUE) {
            c->queue[c->queue_count++] = op;
            emit_queue(c);
        }
        return op_id;
    }
    dispatch_mutation(c, &op);
    return op_id;
}

static void on_remote_delta_timer(void * arg)
{
    linear_sync_client_t * c = (linear_sync_client_t *)arg;
    linear_issue_t * lin5 = find_server(c, "LIN-5");
    if(!lin5) return;
    copy_str(lin5->assignee, sizeof lin5->assignee, "RemoteBob");
    lin5->priority = PRIO_URGENT;
    lin5->version++;
    linear_issue_t copy = *lin5;
    for(int i = 0; i < LINEAR_MAX_LISTENERS; i++) {
        if(c->delta_fns[i]) c->delta_fns[i](&copy, 1, c->delta_users[i]);
    }
}

void linear_sync_set_offline(linear_sync_client_t * c, bool next_offline)
{
    if(c->offline == next_offline) return;
    c->offline = next_offline;
    if(!next_offline) {
        queued_mut_t pending[LINEAR_MAX_QUEUE];
        int n = c->queue_count;
        memcpy(pending, c->queue, (size_t)n * sizeof(queued_mut_t));
        c->queue_count = 0;
        emit_queue(c);
        for(int i = 0; i < n; i++) {
            dispatch_mutation(c, &pending[i]);
        }
        c->schedule(0.25f, on_remote_delta_timer, c, c->sched_user);
    }
}
`;

export const LINEAR_SCHEDULE_H = `/* Cancellable virtual-clock scheduler adapter for linear_sync_create() built
 * on LVGL one-shot timers:
 *   linear_sync_create(linear_lvgl_schedule, linear_lvgl_cancel, NULL) */
#ifndef LINEAR_SCHEDULE_LVGL_H
#define LINEAR_SCHEDULE_LVGL_H

#include "linear_sync.h"

linear_timer_id_t linear_lvgl_schedule(float seconds, void (*cb)(void * arg), void * arg, void * user);
void linear_lvgl_cancel(linear_timer_id_t id, void * user);

#endif /* LINEAR_SCHEDULE_LVGL_H */
`;

export const LINEAR_SCHEDULE_C = `#include "linear_schedule_lvgl.h"
#include "lvgl.h"
#include <stdlib.h>

#define MAX_SLOTS 128

typedef struct {
    linear_timer_id_t id;
    lv_timer_t * timer;
    void (*cb)(void * arg);
    void * arg;
} slot_t;

static slot_t slots[MAX_SLOTS];
static linear_timer_id_t next_id = 1;

static void fire(lv_timer_t * timer)
{
    slot_t * s = (slot_t *)lv_timer_get_user_data(timer);
    if(!s || !s->id) return;
    void (*cb)(void *) = s->cb;
    void * arg = s->arg;
    s->id = 0;
    s->timer = NULL;
    s->cb = NULL;
    s->arg = NULL;
    if(cb) cb(arg);
}

linear_timer_id_t linear_lvgl_schedule(float seconds, void (*cb)(void * arg), void * arg, void * user)
{
    (void)user;
    for(int i = 0; i < MAX_SLOTS; i++) {
        if(!slots[i].id) {
            linear_timer_id_t id = next_id++;
            if(id == 0) id = next_id++;
            slots[i].id = id;
            slots[i].cb = cb;
            slots[i].arg = arg;
            uint32_t ms = (uint32_t)(seconds * 1000.0f + 0.5f);
            lv_timer_t * t = lv_timer_create(fire, ms, &slots[i]);
            lv_timer_set_repeat_count(t, 1);
            slots[i].timer = t;
            return id;
        }
    }
    return 0;
}

void linear_lvgl_cancel(linear_timer_id_t id, void * user)
{
    (void)user;
    if(!id) return;
    for(int i = 0; i < MAX_SLOTS; i++) {
        if(slots[i].id == id) {
            if(slots[i].timer) lv_timer_delete(slots[i].timer);
            free(slots[i].arg);
            slots[i].id = 0;
            slots[i].timer = NULL;
            slots[i].cb = NULL;
            slots[i].arg = NULL;
            return;
        }
    }
}
`;

interface WinTok {
  key: string;
  bg?: string;
  gradHor?: [string, string];
  bevel?: [string, string]; /* [outline_color, border_color] — square 2-layer 3D bevel */
  padHor?: number;
  row?: boolean;
  rowBetween?: boolean;
  col?: boolean;
  center?: boolean;
  clip?: boolean;
  text?: { color: string; size: 10 | 12 };
}

// Mirrors LINEAR_THEME_TS (WIN98) token by token.
const TOKENS: WinTok[] = [
  { key: "root", bg: "#c0c0c0", clip: true },
  { key: "panel", bg: "#c0c0c0", bevel: ["#ffffff", "#808080"] },
  { key: "panel_raised", bg: "#c0c0c0", bevel: ["#ffffff", "#000000"] },
  { key: "panel_sunken", bg: "#ffffff", bevel: ["#808080", "#dfdfdf"] },
  { key: "status_bar", bg: "#c0c0c0", bevel: ["#808080", "#ffffff"] },
  { key: "status_well", bg: "#dfdfdf", bevel: ["#808080", "#ffffff"], row: true, padHor: 8 },
  { key: "status_well_warn", bg: "#ffffe1", bevel: ["#808080", "#ffffff"], row: true, padHor: 8 },
  { key: "title_bar", gradHor: ["#000080", "#1084d0"], bevel: ["#ffffff", "#808080"], row: true, padHor: 8 },
  { key: "title_bar_row", gradHor: ["#000080", "#1084d0"], rowBetween: true, padHor: 8 },
  { key: "btn", bg: "#c0c0c0", bevel: ["#ffffff", "#000000"], center: true },
  { key: "btn_left", bg: "#c0c0c0", bevel: ["#ffffff", "#000000"], row: true, padHor: 8 },
  { key: "btn_active", bg: "#000080", bevel: ["#808080", "#ffffff"], center: true },
  { key: "btn_active_left", bg: "#000080", bevel: ["#808080", "#ffffff"], row: true, padHor: 8 },
  { key: "btn_disabled", bg: "#c0c0c0", bevel: ["#ffffff", "#808080"], center: true },
  { key: "btn_danger", bg: "#a00000", bevel: ["#ffffff", "#000000"], center: true },
  { key: "btn_warn_active", bg: "#7a5c00", bevel: ["#808080", "#ffffff"], center: true },
  { key: "row_even", bg: "#ffffff", col: true, padHor: 8, clip: true },
  { key: "row_odd", bg: "#f0f0e8", col: true, padHor: 8, clip: true },
  { key: "row_selected", bg: "#000080", col: true, padHor: 8, clip: true },
  { key: "row_checked", bg: "#1084d0", col: true, padHor: 8, clip: true },
  { key: "detail_title_well", bg: "#ffffff", bevel: ["#808080", "#ffffff"], row: true, padHor: 6, clip: true },
  { key: "detail_meta_row", row: true, padHor: 4 },
  { key: "error_banner", bg: "#ffffe1", bevel: ["#808080", "#ffffff"], row: true, padHor: 8, clip: true },
  { key: "modal_backdrop", bg: "#000000" },
  { key: "modal_window", bg: "#c0c0c0", bevel: ["#ffffff", "#000000"] },
  { key: "modal_item", bg: "#c0c0c0", bevel: ["#ffffff", "#000000"], row: true, padHor: 12 },
  { key: "text_primary", text: { color: "#000000", size: 12 } },
  { key: "text_accent", text: { color: "#000080", size: 12 } },
  { key: "text_on_accent", text: { color: "#ffffff", size: 12 } },
  { key: "text_body", text: { color: "#000000", size: 12 } },
  { key: "text_muted", text: { color: "#404040", size: 12 } },
  { key: "text_disabled", text: { color: "#808080", size: 12 } },
  { key: "text_good", text: { color: "#006400", size: 12 } },
  { key: "text_warn", text: { color: "#7a5c00", size: 12 } },
  { key: "text_bad", text: { color: "#a00000", size: 12 } },
  { key: "text_title_hint", text: { color: "#ffffe1", size: 10 } },
  { key: "text_title_synced", text: { color: "#ccffcc", size: 10 } },
  { key: "text_title_failed", text: { color: "#ffcccc", size: 10 } },
  { key: "row_id", text: { color: "#000080", size: 10 } },
  { key: "row_id_selected", text: { color: "#ffffe1", size: 10 } },
  { key: "row_title", text: { color: "#000000", size: 10 } },
  { key: "row_title_selected", text: { color: "#ffffff", size: 10 } },
];

const hex = (c: string) => `0x${c.slice(1)}`;

export const LINEAR_THEME_H = `/* Windows 98 Classic visual tokens for Pocket Linear as shared LVGL styles:
 * call win98_theme_init() once in app_main, then lv_obj_add_style(obj, &WIN98.btn, 0).
 * Beveled surfaces use square (radius=0) 2-layer border + outline edges. */
#ifndef LINEAR_THEME_H
#define LINEAR_THEME_H

#include "lvgl.h"

typedef struct {
${TOKENS.map((t) => `    lv_style_t ${t.key};`).join("\n")}
} win98_tokens_t;

extern win98_tokens_t WIN98;

void win98_theme_init(void);

#endif /* LINEAR_THEME_H */
`;

function tokenInit(t: WinTok): string {
  const s = `&WIN98.${t.key}`;
  const lines = [`    lv_style_init(${s});`];
  if (t.text) {
    lines.push(`    lv_style_set_text_color(${s}, lv_color_hex(${hex(t.text.color)}));`);
    lines.push(`    lv_style_set_text_font(${s}, &lv_font_montserrat_${t.text.size});`);
    return lines.join("\n");
  }
  lines.push(`    lv_style_set_radius(${s}, 0);`);
  if (t.gradHor) {
    lines.push(`    lv_style_set_bg_opa(${s}, LV_OPA_COVER);`);
    lines.push(`    lv_style_set_bg_color(${s}, lv_color_hex(${hex(t.gradHor[0])}));`);
    lines.push(`    lv_style_set_bg_grad_color(${s}, lv_color_hex(${hex(t.gradHor[1])}));`);
    lines.push(`    lv_style_set_bg_grad_dir(${s}, LV_GRAD_DIR_HOR);`);
  } else if (t.bg) {
    lines.push(`    lv_style_set_bg_opa(${s}, LV_OPA_COVER);`);
    lines.push(`    lv_style_set_bg_color(${s}, lv_color_hex(${hex(t.bg)}));`);
  }
  if (t.bevel) {
    lines.push(`    lv_style_set_outline_width(${s}, 1);`);
    lines.push(`    lv_style_set_outline_pad(${s}, 0);`);
    lines.push(`    lv_style_set_outline_opa(${s}, LV_OPA_COVER);`);
    lines.push(`    lv_style_set_outline_color(${s}, lv_color_hex(${hex(t.bevel[0])}));`);
    lines.push(`    lv_style_set_border_width(${s}, 1);`);
    lines.push(`    lv_style_set_border_opa(${s}, LV_OPA_COVER);`);
    lines.push(`    lv_style_set_border_color(${s}, lv_color_hex(${hex(t.bevel[1])}));`);
  }
  if (t.padHor) {
    lines.push(`    lv_style_set_pad_left(${s}, ${t.padHor});`);
    lines.push(`    lv_style_set_pad_right(${s}, ${t.padHor});`);
  }
  if (t.row || t.rowBetween || t.center) {
    lines.push(`    lv_style_set_layout(${s}, LV_LAYOUT_FLEX);`);
    lines.push(`    lv_style_set_flex_flow(${s}, LV_FLEX_FLOW_ROW);`);
    lines.push(`    lv_style_set_flex_cross_place(${s}, LV_FLEX_ALIGN_CENTER);`);
    lines.push(`    lv_style_set_flex_track_place(${s}, LV_FLEX_ALIGN_CENTER);`);
    lines.push(
      `    lv_style_set_flex_main_place(${s}, ${
        t.center ? "LV_FLEX_ALIGN_CENTER" : t.rowBetween ? "LV_FLEX_ALIGN_SPACE_BETWEEN" : "LV_FLEX_ALIGN_START"
      });`,
    );
  } else if (t.col) {
    lines.push(`    lv_style_set_layout(${s}, LV_LAYOUT_FLEX);`);
    lines.push(`    lv_style_set_flex_flow(${s}, LV_FLEX_FLOW_COLUMN);`);
    lines.push(`    lv_style_set_flex_main_place(${s}, LV_FLEX_ALIGN_CENTER);`);
    lines.push(`    lv_style_set_flex_cross_place(${s}, LV_FLEX_ALIGN_START);`);
  }
  if (t.clip) lines.push(`    lv_style_set_clip_corner(${s}, true);`);
  return lines.join("\n");
}

export const LINEAR_THEME_C = `#include "theme.h"

win98_tokens_t WIN98;

void win98_theme_init(void)
{
${TOKENS.map((t) => tokenInit(t)).join("\n")}
}
`;
