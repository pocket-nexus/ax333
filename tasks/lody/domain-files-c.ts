// C ports of the Pocket Lody shared domain modules for the C + LVGL track:
// the same 480x272 geometry, the same deterministic session transport (seed
// data, streaming chunks and timing, approvals, queue, archive, sub-tabs,
// visible-row builder) and the Mac OS X Aqua tokens as shared lv_style_t
// objects (the LVGL analogue of static class strings).

export const LODY_METRICS_H = `/* Fixed 480x272 layout constants for Pocket Lody (native PSP landscape). */
#ifndef LODY_METRICS_H
#define LODY_METRICS_H

#define SCREEN_W 480
#define SCREEN_H 272
#define SIDEBAR_W 148
#define HEADER_H 28
#define COMPOSER_H 34
#define RIGHT_PANEL_W 132
#define SESSION_ROW_H 24

typedef struct {
    int x;
    int y;
    int w;
    int h;
} rect_t;

static const rect_t ORGANIZE_BTN_RECT = {4, 4, 68, 20};
static const rect_t MACHINE_FILTER_RECT = {76, 4, 68, 20};
static const rect_t APPROVE_ALL_RECT = {4, 246, 140, 22};

static const rect_t PIN_SPLIT_BTN_RECT = {262, 4, 46, 20};
static const rect_t NEW_TAB_BTN_RECT = {312, 4, 52, 20};
static const rect_t DIFF_TAB_BTN_RECT = {368, 4, 50, 20};
static const rect_t ARCHIVE_BTN_RECT = {422, 4, 54, 20};

static inline rect_t DIFF_ACCEPT_RECT(int index)
{
    rect_t r = {356, 74 + index * 46, 54, 20};
    return r;
}
static inline rect_t DIFF_REJECT_RECT(int index)
{
    rect_t r = {416, 74 + index * 46, 54, 20};
    return r;
}

static const rect_t TOOL_TOGGLE_RECT = {156, 92, 184, 22};
static const rect_t APPROVE_BTN_RECT = {156, 158, 84, 24};
static const rect_t DENY_BTN_RECT = {246, 158, 84, 24};
static const rect_t WITHDRAW_BTN_RECT = {266, 210, 72, 22};

static const rect_t SEND_TURN_RECT = {156, 240, 88, 26};
static const rect_t QUEUE_TURN_RECT = {250, 240, 92, 26};
static const rect_t UNDO_ARCHIVE_RECT = {348, 240, 124, 26};

static inline rect_t SESSION_ROW_RECT(int visible_index)
{
    rect_t r = {4, 54 + visible_index * SESSION_ROW_H, SIDEBAR_W - 8, SESSION_ROW_H};
    return r;
}

#define SESSION_TREE_TOGGLE_X 16

#endif /* LODY_METRICS_H */
`;

export const LODY_TRANSPORT_H = `/* Deterministic lightweight Lody session transport driven by a virtual-clock
 * scheduler (see lody_schedule_lvgl.h for the LVGL one-shot timer adapter). */
#ifndef LODY_TRANSPORT_H
#define LODY_TRANSPORT_H

#include <stdbool.h>

#define LODY_ID_MAX 32
#define LODY_TEXT_MAX 96
#define LODY_MAX_MACHINES 4
#define LODY_MAX_SESSIONS 24
#define LODY_MAX_MESSAGES 48
#define LODY_MAX_DIFFS 8
#define LODY_MAX_PENDING 8

typedef enum { EXEC_IDLE = 0, EXEC_BUSY, EXEC_APPROVAL, EXEC_FAILED } execution_state_t;
typedef enum { ORGANIZE_WORKSPACE = 0, ORGANIZE_STATUS } sidebar_organize_mode_t;
typedef enum { MACHINE_FILTER_ALL = 0, MACHINE_FILTER_DARWIN, MACHINE_FILTER_LINUX } machine_os_filter_t;
typedef enum { MACHINE_OS_DARWIN = 0, MACHINE_OS_LINUX } machine_os_t;
typedef enum { ROLE_USER = 0, ROLE_ASSISTANT } lody_role_t;

typedef struct {
    char id[LODY_ID_MAX];
    char name[LODY_TEXT_MAX];
    machine_os_t os;
    bool online;
} lody_machine_t;

typedef struct {
    char id[LODY_ID_MAX];
    lody_role_t role;
    char text[LODY_TEXT_MAX];
    bool streaming;
} lody_message_t;

typedef struct {
    char name[LODY_TEXT_MAX];
    bool running; /* status: false = "done", true = "running" */
    char output[LODY_TEXT_MAX];
} lody_tool_call_t;

typedef struct {
    char id[LODY_ID_MAX];
    char action[LODY_TEXT_MAX];
    char target[LODY_TEXT_MAX];
} lody_approval_t;

typedef struct {
    char path[LODY_TEXT_MAX];
    int added;
    int removed;
} lody_diff_file_t;

typedef struct {
    char id[LODY_ID_MAX];
    char session_id[LODY_ID_MAX];
    char text[LODY_TEXT_MAX];
    bool sending; /* phase: false = "queued", true = "sending" */
} lody_pending_send_t;

typedef struct {
    char id[LODY_ID_MAX];
    char title[LODY_TEXT_MAX];
    char machine_id[LODY_ID_MAX];
    execution_state_t execution_state;
    char opened_by_row_session_id[LODY_ID_MAX]; /* "" when the session is a root */
    bool archived;
    lody_message_t messages[LODY_MAX_MESSAGES]; /* oldest dropped when full */
    int message_count;
    bool has_tool_call;
    lody_tool_call_t tool_call;
    bool has_pending_approval;
    lody_approval_t pending_approval;
    lody_diff_file_t diff_files[LODY_MAX_DIFFS];
    int diff_file_count;
} lody_session_t;

typedef struct {
    char session_id[LODY_ID_MAX];
    lody_pending_send_t items[LODY_MAX_PENDING];
    int count;
} lody_pending_list_t;

typedef struct {
    lody_machine_t machines[LODY_MAX_MACHINES];
    int machine_count;
    lody_session_t sessions[LODY_MAX_SESSIONS];
    int session_count;
    lody_pending_list_t pending_sends[LODY_MAX_SESSIONS]; /* keyed by session_id */
    int pending_list_count;
} lody_snapshot_t;

/** "[RUN]", "[ASK]", "[ERR]" or "[IDL]". */
const char * lody_status_badge(execution_state_t status);

/** Queued sends of a session (NULL / count 0 when none). */
const lody_pending_send_t * lody_pending_sends(const lody_snapshot_t * snap, const char * session_id, int * count);

typedef struct {
    const lody_session_t * session;
    int depth;
    bool has_children;
    bool collapsed;
} lody_visible_row_t;

/** collapsedByOpener lookup: return true when the opener session id is collapsed. */
typedef bool (*lody_is_collapsed_fn)(const char * opener_session_id, void * user);

/** buildVisibleSessionRows: writes up to cap rows into out, returns the count. */
int lody_build_visible_session_rows(const lody_snapshot_t * snap, sidebar_organize_mode_t organize_mode,
                                    machine_os_filter_t machine_filter, lody_is_collapsed_fn is_collapsed,
                                    void * is_collapsed_user, lody_visible_row_t * out, int cap);

/** Runs cb(arg) after \`seconds\` of virtual time. */
typedef void (*lody_schedule_fn)(float seconds, void (*cb)(void * arg), void * arg, void * user);

typedef struct lody_transport lody_transport_t;
typedef void (*lody_listener_fn)(const lody_snapshot_t * snap, void * user);

lody_transport_t * lody_transport_create(lody_schedule_fn schedule, void * schedule_user);
/** Live state (read-only for callers). */
const lody_snapshot_t * lody_transport_get_snapshot(lody_transport_t * t);
/** Returns a token for lody_transport_unsubscribe(), or -1 when full (8 listeners). */
int lody_transport_subscribe(lody_transport_t * t, lody_listener_fn listener, void * user);
void lody_transport_unsubscribe(lody_transport_t * t, int token);
void lody_transport_send_turn(lody_transport_t * t, const char * session_id, const char * text);
void lody_transport_queue_turn(lody_transport_t * t, const char * session_id, const char * text);
void lody_transport_withdraw_queued(lody_transport_t * t, const char * session_id, const char * send_id);
void lody_transport_resolve_approval(lody_transport_t * t, const char * session_id, bool approved);
int lody_transport_approve_all_pending(lody_transport_t * t);
void lody_transport_set_archived(lody_transport_t * t, const char * session_id, bool archived);
/** Returns the new child session (live pointer) or NULL. */
const lody_session_t * lody_transport_spawn_child_session(lody_transport_t * t, const char * parent_session_id);

#endif /* LODY_TRANSPORT_H */
`;

export const LODY_TRANSPORT_C = `#include "lody_transport.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define LODY_MAX_LISTENERS 8

struct lody_transport {
    lody_snapshot_t state;
    int next_id;
    lody_schedule_fn schedule;
    void * schedule_user;
    lody_listener_fn listeners[LODY_MAX_LISTENERS];
    void * listener_users[LODY_MAX_LISTENERS];
};

static const char * const STREAM_CHUNKS[] = {"Analyzing ", "failing ", "assertions ", "in ", "auth.ts ", "\\u2014 Done!"};
#define STREAM_CHUNK_COUNT 6

static void copy_str(char * dst, size_t cap, const char * src)
{
    size_t n = strlen(src);
    if(n >= cap) n = cap - 1;
    memcpy(dst, src, n);
    dst[n] = 0;
}

const char * lody_status_badge(execution_state_t status)
{
    if(status == EXEC_BUSY) return "[RUN]";
    if(status == EXEC_APPROVAL) return "[ASK]";
    if(status == EXEC_FAILED) return "[ERR]";
    return "[IDL]";
}

static lody_session_t * find_session(lody_snapshot_t * s, const char * id)
{
    for(int i = 0; i < s->session_count; i++) {
        if(strcmp(s->sessions[i].id, id) == 0) return &s->sessions[i];
    }
    return NULL;
}

static lody_pending_list_t * pending_list(lody_snapshot_t * s, const char * session_id, bool create)
{
    for(int i = 0; i < s->pending_list_count; i++) {
        if(strcmp(s->pending_sends[i].session_id, session_id) == 0) return &s->pending_sends[i];
    }
    if(!create || s->pending_list_count >= LODY_MAX_SESSIONS) return NULL;
    lody_pending_list_t * l = &s->pending_sends[s->pending_list_count++];
    memset(l, 0, sizeof *l);
    copy_str(l->session_id, sizeof l->session_id, session_id);
    return l;
}

const lody_pending_send_t * lody_pending_sends(const lody_snapshot_t * snap, const char * session_id, int * count)
{
    for(int i = 0; i < snap->pending_list_count; i++) {
        if(strcmp(snap->pending_sends[i].session_id, session_id) == 0) {
            if(count) *count = snap->pending_sends[i].count;
            return snap->pending_sends[i].items;
        }
    }
    if(count) *count = 0;
    return NULL;
}

static lody_message_t * push_message(lody_session_t * s, const char * id, lody_role_t role, const char * text, bool streaming)
{
    if(s->message_count >= LODY_MAX_MESSAGES) {
        memmove(&s->messages[0], &s->messages[1], sizeof(lody_message_t) * (LODY_MAX_MESSAGES - 1));
        s->message_count = LODY_MAX_MESSAGES - 1;
    }
    lody_message_t * m = &s->messages[s->message_count++];
    memset(m, 0, sizeof *m);
    copy_str(m->id, sizeof m->id, id);
    m->role = role;
    copy_str(m->text, sizeof m->text, text);
    m->streaming = streaming;
    return m;
}

static void emit(lody_transport_t * t)
{
    for(int i = 0; i < LODY_MAX_LISTENERS; i++) {
        if(t->listeners[i]) t->listeners[i](&t->state, t->listener_users[i]);
    }
}

static int machine_os(const lody_snapshot_t * s, const char * machine_id, machine_os_t * os)
{
    for(int i = 0; i < s->machine_count; i++) {
        if(strcmp(s->machines[i].id, machine_id) == 0) {
            *os = s->machines[i].os;
            return 1;
        }
    }
    return 0;
}

static int status_rank(execution_state_t st)
{
    if(st == EXEC_APPROVAL) return 0;
    if(st == EXEC_BUSY) return 1;
    if(st == EXEC_FAILED) return 2;
    return 3;
}

int lody_build_visible_session_rows(const lody_snapshot_t * snap, sidebar_organize_mode_t organize_mode,
                                    machine_os_filter_t machine_filter, lody_is_collapsed_fn is_collapsed,
                                    void * is_collapsed_user, lody_visible_row_t * out, int cap)
{
    const lody_session_t * filtered[LODY_MAX_SESSIONS];
    int nf = 0;
    for(int i = 0; i < snap->session_count; i++) {
        const lody_session_t * s = &snap->sessions[i];
        if(s->archived) continue;
        if(machine_filter != MACHINE_FILTER_ALL) {
            machine_os_t os;
            if(!machine_os(snap, s->machine_id, &os)) continue;
            if(machine_filter == MACHINE_FILTER_DARWIN && os != MACHINE_OS_DARWIN) continue;
            if(machine_filter == MACHINE_FILTER_LINUX && os != MACHINE_OS_LINUX) continue;
        }
        filtered[nf++] = s;
    }
    int n = 0;
    if(organize_mode == ORGANIZE_STATUS) {
        /* stable sort by status rank */
        for(int rank = 0; rank < 4; rank++) {
            for(int i = 0; i < nf && n < cap; i++) {
                if(status_rank(filtered[i]->execution_state) != rank) continue;
                out[n].session = filtered[i];
                out[n].depth = 0;
                out[n].has_children = false;
                out[n].collapsed = false;
                n++;
            }
        }
        return n;
    }
    for(int i = 0; i < nf; i++) {
        const lody_session_t * root = filtered[i];
        bool is_child = false;
        if(root->opened_by_row_session_id[0]) {
            for(int j = 0; j < nf; j++) {
                if(strcmp(filtered[j]->id, root->opened_by_row_session_id) == 0) {
                    is_child = true;
                    break;
                }
            }
        }
        if(is_child) continue;
        int kids = 0;
        for(int j = 0; j < nf; j++) {
            if(strcmp(filtered[j]->opened_by_row_session_id, root->id) == 0) kids++;
        }
        bool collapsed = is_collapsed ? is_collapsed(root->id, is_collapsed_user) : false;
        if(n < cap) {
            out[n].session = root;
            out[n].depth = 0;
            out[n].has_children = kids > 0;
            out[n].collapsed = collapsed;
            n++;
        }
        if(!collapsed) {
            for(int j = 0; j < nf && n < cap; j++) {
                if(strcmp(filtered[j]->opened_by_row_session_id, root->id) != 0) continue;
                out[n].session = filtered[j];
                out[n].depth = 1;
                out[n].has_children = false;
                out[n].collapsed = false;
                n++;
            }
        }
    }
    return n;
}

static void add_machine(lody_snapshot_t * s, const char * id, const char * name, machine_os_t os, bool online)
{
    lody_machine_t * m = &s->machines[s->machine_count++];
    copy_str(m->id, sizeof m->id, id);
    copy_str(m->name, sizeof m->name, name);
    m->os = os;
    m->online = online;
}

static lody_session_t * add_session(lody_snapshot_t * s, const char * id, const char * title, const char * machine,
                                    execution_state_t st, const char * opened_by)
{
    lody_session_t * x = &s->sessions[s->session_count++];
    memset(x, 0, sizeof *x);
    copy_str(x->id, sizeof x->id, id);
    copy_str(x->title, sizeof x->title, title);
    copy_str(x->machine_id, sizeof x->machine_id, machine);
    x->execution_state = st;
    copy_str(x->opened_by_row_session_id, sizeof x->opened_by_row_session_id, opened_by ? opened_by : "");
    return x;
}

static void add_diff(lody_session_t * s, const char * path, int added, int removed)
{
    lody_diff_file_t * d = &s->diff_files[s->diff_file_count++];
    copy_str(d->path, sizeof d->path, path);
    d->added = added;
    d->removed = removed;
}

lody_transport_t * lody_transport_create(lody_schedule_fn schedule, void * schedule_user)
{
    lody_transport_t * t = (lody_transport_t *)calloc(1, sizeof(lody_transport_t));
    if(!t) return NULL;
    t->schedule = schedule;
    t->schedule_user = schedule_user;
    t->next_id = 100;
    lody_snapshot_t * s = &t->state;
    add_machine(s, "mac-studio", "Mac Studio", MACHINE_OS_DARWIN, true);
    add_machine(s, "linux-gpu", "Linux GPU", MACHINE_OS_LINUX, false);

    lody_session_t * x = add_session(s, "sess-1", "Refactor auth", "mac-studio", EXEC_APPROVAL, NULL);
    push_message(x, "m1", ROLE_USER, "Migrate token refresh middleware", false);
    push_message(x, "m2", ROLE_ASSISTANT, "Updated auth middleware and ran unit tests.", false);
    x->has_tool_call = true;
    copy_str(x->tool_call.name, sizeof x->tool_call.name, "run_tests");
    x->tool_call.running = false;
    copy_str(x->tool_call.output, sizeof x->tool_call.output, "18/18 auth tests passed in 140ms");
    x->has_pending_approval = true;
    copy_str(x->pending_approval.id, sizeof x->pending_approval.id, "apr-1");
    copy_str(x->pending_approval.action, sizeof x->pending_approval.action, "deploy_staging");
    copy_str(x->pending_approval.target, sizeof x->pending_approval.target, "auth-service");
    add_diff(x, "src/auth.ts", 42, 11);
    add_diff(x, "src/token.ts", 19, 4);

    x = add_session(s, "sess-1a", "Auth sub-tab", "mac-studio", EXEC_BUSY, "sess-1");
    push_message(x, "m3", ROLE_USER, "Inspect OAuth redirect logs", false);
    push_message(x, "m4", ROLE_ASSISTANT, "Scanning redirect traces...", false);
    add_diff(x, "src/oauth.ts", 7, 2);

    x = add_session(s, "sess-2", "Fix GPU OOM", "linux-gpu", EXEC_APPROVAL, NULL);
    push_message(x, "m5", ROLE_USER, "Lower batch size on worker 2", false);
    push_message(x, "m6", ROLE_ASSISTANT, "Ready to restart worker pool.", false);
    x->has_pending_approval = true;
    copy_str(x->pending_approval.id, sizeof x->pending_approval.id, "apr-2");
    copy_str(x->pending_approval.action, sizeof x->pending_approval.action, "restart_gpu_pool");
    copy_str(x->pending_approval.target, sizeof x->pending_approval.target, "linux-gpu");
    add_diff(x, "worker/pool.py", 12, 3);

    x = add_session(s, "sess-3", "Eval harness", "mac-studio", EXEC_IDLE, NULL);
    push_message(x, "m7", ROLE_USER, "Add PSP 333MHz gate", false);
    push_message(x, "m8", ROLE_ASSISTANT, "PSP bench gate wired cleanly.", false);
    add_diff(x, "eval/psp-gate.ts", 88, 0);

    x = add_session(s, "sess-4", "Lint CI job", "linux-gpu", EXEC_FAILED, NULL);
    push_message(x, "m9", ROLE_USER, "Check ESLint rules", false);
    push_message(x, "m10", ROLE_ASSISTANT, "Failed: remote host offline.", false);
    return t;
}

const lody_snapshot_t * lody_transport_get_snapshot(lody_transport_t * t)
{
    return &t->state;
}

int lody_transport_subscribe(lody_transport_t * t, lody_listener_fn listener, void * user)
{
    for(int i = 0; i < LODY_MAX_LISTENERS; i++) {
        if(!t->listeners[i]) {
            t->listeners[i] = listener;
            t->listener_users[i] = user;
            return i;
        }
    }
    return -1;
}

void lody_transport_unsubscribe(lody_transport_t * t, int token)
{
    if(token < 0 || token >= LODY_MAX_LISTENERS) return;
    t->listeners[token] = NULL;
    t->listener_users[token] = NULL;
}

typedef struct {
    lody_transport_t * t;
    char session_id[LODY_ID_MAX];
    char msg_id[LODY_ID_MAX];
    int idx;
} chunk_ctx_t;

static void stream_chunk(void * arg)
{
    chunk_ctx_t * c = (chunk_ctx_t *)arg;
    lody_transport_t * t = c->t;
    lody_session_t * target = find_session(&t->state, c->session_id);
    lody_message_t * msg = NULL;
    if(target) {
        for(int i = 0; i < target->message_count; i++) {
            if(strcmp(target->messages[i].id, c->msg_id) == 0) msg = &target->messages[i];
        }
    }
    if(target && msg) {
        size_t len = strlen(msg->text);
        copy_str(msg->text + len, sizeof msg->text - len, STREAM_CHUNKS[c->idx]);
        if(c->idx == STREAM_CHUNK_COUNT - 1) {
            msg->streaming = false;
            target->execution_state = target->has_pending_approval ? EXEC_APPROVAL : EXEC_IDLE;
        }
        emit(t);
    }
    free(c);
}

void lody_transport_send_turn(lody_transport_t * t, const char * session_id, const char * text)
{
    lody_session_t * s = find_session(&t->state, session_id);
    if(!s) return;
    char user_id[LODY_ID_MAX], asst_id[LODY_ID_MAX];
    snprintf(user_id, sizeof user_id, "m-%d", t->next_id++);
    snprintf(asst_id, sizeof asst_id, "m-%d", t->next_id++);
    s->execution_state = EXEC_BUSY;
    push_message(s, user_id, ROLE_USER, text, false);
    push_message(s, asst_id, ROLE_ASSISTANT, "", true);
    emit(t);
    for(int idx = 0; idx < STREAM_CHUNK_COUNT; idx++) {
        chunk_ctx_t * c = (chunk_ctx_t *)calloc(1, sizeof(chunk_ctx_t));
        if(!c) continue;
        c->t = t;
        copy_str(c->session_id, sizeof c->session_id, session_id);
        copy_str(c->msg_id, sizeof c->msg_id, asst_id);
        c->idx = idx;
        t->schedule(0.08f * (float)(idx + 1), stream_chunk, c, t->schedule_user);
    }
}

void lody_transport_queue_turn(lody_transport_t * t, const char * session_id, const char * text)
{
    lody_pending_list_t * l = pending_list(&t->state, session_id, true);
    if(!l || l->count >= LODY_MAX_PENDING) return;
    lody_pending_send_t * p = &l->items[l->count++];
    memset(p, 0, sizeof *p);
    snprintf(p->id, sizeof p->id, "q-%d", t->next_id++);
    copy_str(p->session_id, sizeof p->session_id, session_id);
    copy_str(p->text, sizeof p->text, text);
    p->sending = false;
    emit(t);
}

void lody_transport_withdraw_queued(lody_transport_t * t, const char * session_id, const char * send_id)
{
    lody_pending_list_t * l = pending_list(&t->state, session_id, false);
    if(!l) return;
    int w = 0;
    for(int r = 0; r < l->count; r++) {
        if(strcmp(l->items[r].id, send_id) == 0) continue;
        if(w != r) l->items[w] = l->items[r];
        w++;
    }
    l->count = w;
    emit(t);
}

void lody_transport_resolve_approval(lody_transport_t * t, const char * session_id, bool approved)
{
    lody_session_t * s = find_session(&t->state, session_id);
    if(!s || !s->has_pending_approval) return;
    char text[LODY_TEXT_MAX], id[LODY_ID_MAX];
    snprintf(text, sizeof text, "%s: %s", approved ? "Approved" : "Denied", s->pending_approval.action);
    s->has_pending_approval = false;
    s->execution_state = EXEC_IDLE;
    snprintf(id, sizeof id, "m-%d", t->next_id++);
    push_message(s, id, ROLE_ASSISTANT, text, false);
    emit(t);
}

int lody_transport_approve_all_pending(lody_transport_t * t)
{
    int count = 0;
    for(int i = 0; i < t->state.session_count; i++) {
        lody_session_t * s = &t->state.sessions[i];
        if(s->archived || !s->has_pending_approval) continue;
        char text[LODY_TEXT_MAX], id[LODY_ID_MAX];
        snprintf(text, sizeof text, "Approved: %s", s->pending_approval.action);
        s->has_pending_approval = false;
        s->execution_state = EXEC_IDLE;
        snprintf(id, sizeof id, "m-%d", t->next_id++);
        push_message(s, id, ROLE_ASSISTANT, text, false);
        count++;
    }
    if(count > 0) emit(t);
    return count;
}

void lody_transport_set_archived(lody_transport_t * t, const char * session_id, bool archived)
{
    lody_session_t * s = find_session(&t->state, session_id);
    if(!s) return;
    s->archived = archived;
    emit(t);
}

const lody_session_t * lody_transport_spawn_child_session(lody_transport_t * t, const char * parent_session_id)
{
    lody_session_t * parent = find_session(&t->state, parent_session_id);
    if(!parent || t->state.session_count >= LODY_MAX_SESSIONS) return NULL;
    char root_id[LODY_ID_MAX];
    copy_str(root_id, sizeof root_id, parent->opened_by_row_session_id[0] ? parent->opened_by_row_session_id : parent->id);
    int child_num = 1;
    for(int i = 0; i < t->state.session_count; i++) {
        const lody_session_t * x = &t->state.sessions[i];
        if(strcmp(x->opened_by_row_session_id, root_id) == 0 && strncmp(x->title, "Sub-tab", 7) == 0) child_num++;
    }
    char id[LODY_ID_MAX], title[LODY_TEXT_MAX], msg_id[LODY_ID_MAX], text[LODY_TEXT_MAX];
    char machine[LODY_ID_MAX];
    copy_str(machine, sizeof machine, parent->machine_id);
    snprintf(id, sizeof id, "sess-sub-%d", t->next_id++);
    snprintf(title, sizeof title, "Sub-tab %d", child_num);
    lody_session_t * child = add_session(&t->state, id, title, machine, EXEC_IDLE, root_id);
    snprintf(msg_id, sizeof msg_id, "m-%d", t->next_id++);
    snprintf(text, sizeof text, "Spawned Sub-tab %d", child_num);
    push_message(child, msg_id, ROLE_ASSISTANT, text, false);
    emit(t);
    return child;
}
`;

export const LODY_SCHEDULE_H = `/* Virtual-clock scheduler adapter for lody_transport_create() built on LVGL
 * one-shot timers: lody_transport_create(lody_lvgl_schedule, NULL). */
#ifndef LODY_SCHEDULE_LVGL_H
#define LODY_SCHEDULE_LVGL_H

void lody_lvgl_schedule(float seconds, void (*cb)(void * arg), void * arg, void * user);

#endif /* LODY_SCHEDULE_LVGL_H */
`;

export const LODY_SCHEDULE_C = `#include "lody_schedule_lvgl.h"
#include "lvgl.h"
#include <stdlib.h>

typedef struct {
    void (*cb)(void * arg);
    void * arg;
} sched_ctx_t;

static void fire(lv_timer_t * timer)
{
    sched_ctx_t * c = (sched_ctx_t *)lv_timer_get_user_data(timer);
    void (*cb)(void *) = c->cb;
    void * arg = c->arg;
    free(c);
    cb(arg);
}

void lody_lvgl_schedule(float seconds, void (*cb)(void * arg), void * arg, void * user)
{
    (void)user;
    sched_ctx_t * c = (sched_ctx_t *)malloc(sizeof(sched_ctx_t));
    if(!c) return;
    c->cb = cb;
    c->arg = arg;
    uint32_t ms = (uint32_t)(seconds * 1000.0f + 0.5f);
    lv_timer_t * t = lv_timer_create(fire, ms, c);
    lv_timer_set_repeat_count(t, 1);
}
`;

type Grad = [string, string] | [string, string, string];
interface Tok {
  key: string;
  bg?: string;
  grad?: Grad;
  border?: string;
  radius?: number;
  shadow?: boolean;
  padHor?: number;
  row?: boolean; // flex-row items-center
  center?: boolean; // items-center justify-center
  clip?: boolean;
  text?: { color: string; size: 10 | 12; bold?: boolean };
}

// Mirrors LODY_THEME_TS (AQUA) token by token.
const TOKENS: Tok[] = [
  { key: "root", bg: "#ececec", clip: true },
  { key: "sidebar", bg: "#e6edf5" },
  { key: "sidebar_divider", bg: "#a8b4c4" },
  { key: "machine_strip", bg: "#dce6f2", border: "#b8c4d4" },
  { key: "chrome_bar", grad: ["#f0f0f0", "#dadada", "#bcbcbc"] },
  { key: "footer_bar", grad: ["#eaeaea", "#d8d8d8", "#c2c2c2"], border: "#a8a8a8" },
  { key: "workspace", bg: "#ffffff" },
  { key: "diff_panel", bg: "#f4f6f9", border: "#b8b8b8" },
  { key: "diff_header", grad: ["#ececec", "#d2d2d2"], row: true, padHor: 8 },
  { key: "diff_row", bg: "#ffffff", border: "#cfd9e6", radius: 4, row: true, padHor: 6, clip: true },
  { key: "pill_glass", grad: ["#fbfbfb", "#dcdcdc", "#ececec"], border: "#8c8c8c", radius: 10, center: true },
  { key: "pill_glass_shadow", grad: ["#fbfbfb", "#dcdcdc", "#ececec"], border: "#8c8c8c", radius: 10, center: true, shadow: true },
  { key: "pill_blue", grad: ["#9ccdf8", "#3b8ce6", "#58a8f0"], border: "#2b58a4", radius: 10, center: true },
  { key: "pill_blue_shadow", grad: ["#9ccdf8", "#3b8ce6", "#58a8f0"], border: "#2b58a4", radius: 10, center: true, shadow: true },
  { key: "pill_warn_shadow", grad: ["#fde68a", "#f59e0b", "#d97706"], border: "#b4690e", radius: 10, center: true, shadow: true },
  { key: "session_row", bg: "#f5f8fc", border: "#cfd9e6", radius: 5, clip: true },
  { key: "session_row_active", grad: ["#5b92e5", "#3974cf", "#2860b8"], border: "#2453a0", radius: 5, clip: true },
  { key: "bubble_user", grad: ["#dceeff", "#c7e1ff", "#b5d6ff"], border: "#7eb0e8", radius: 8, row: true, padHor: 8, clip: true },
  { key: "bubble_assistant", grad: ["#ffffff", "#f5f5f5", "#eaeaea"], border: "#c8c8c8", radius: 8, row: true, padHor: 8, clip: true },
  { key: "tool_bar", grad: ["#f4f7fb", "#e1e8f2"], border: "#b0bccb", radius: 6, row: true, padHor: 8, clip: true },
  { key: "tool_output", bg: "#f8fafc", border: "#c4d0df", radius: 5, row: true, padHor: 8, clip: true },
  { key: "approval_card", grad: ["#fffbe8", "#fdf1c4"], border: "#d4a24c", radius: 8, shadow: true },
  { key: "queued_card", grad: ["#edf5ff", "#dcebff"], border: "#82b0e8", radius: 8 },
  { key: "text_title", text: { color: "#141414", size: 12, bold: true } },
  { key: "text_body", text: { color: "#141414", size: 10 } },
  { key: "text_bold", text: { color: "#141414", size: 10, bold: true } },
  { key: "text_muted", text: { color: "#334155", size: 10, bold: true } },
  { key: "text_disclosure", text: { color: "#5a6b82", size: 10, bold: true } },
  { key: "text_on_blue", text: { color: "#ffffff", size: 10, bold: true } },
  { key: "text_user_bubble", text: { color: "#0f294a", size: 10, bold: true } },
  { key: "text_accent", text: { color: "#1e5cb3", size: 10, bold: true } },
  { key: "text_good", text: { color: "#1f7a1f", size: 10, bold: true } },
  { key: "text_warn", text: { color: "#9a6300", size: 10, bold: true } },
  { key: "text_approval", text: { color: "#7c4a00", size: 10, bold: true } },
  { key: "text_bad", text: { color: "#c8281c", size: 10, bold: true } },
];

const hex = (c: string) => `0x${c.slice(1)}`;

export const LODY_THEME_H = `/* Mac OS X Aqua visual tokens for Pocket Lody as shared LVGL styles (the
 * analogue of static class strings): call aqua_theme_init() once in app_main,
 * then lv_obj_add_style(obj, &AQUA.pill_blue, 0). Surface tokens carry
 * background / 2-3 stop vertical gradient / border / radius / shadow and, where
 * the original token had it, a flex row with centered items and horizontal
 * padding. Text tokens carry color + Montserrat 10/12 (LVGL ships no bold
 * Montserrat; "bold" tokens use the regular face). */
#ifndef LODY_THEME_H
#define LODY_THEME_H

#include "lvgl.h"

typedef struct {
${TOKENS.map((t) => `    lv_style_t ${t.key};`).join("\n")}
} aqua_tokens_t;

extern aqua_tokens_t AQUA;

void aqua_theme_init(void);

#endif /* LODY_THEME_H */
`;

function tokenInit(t: Tok, i: number): string {
  const s = `&AQUA.${t.key}`;
  const lines = [`    lv_style_init(${s});`];
  if (t.text) {
    lines.push(`    lv_style_set_text_color(${s}, lv_color_hex(${hex(t.text.color)}));`);
    lines.push(`    lv_style_set_text_font(${s}, &lv_font_montserrat_${t.text.size});`);
    return lines.join("\n");
  }
  if (t.grad) {
    lines.push(`    {`);
    lines.push(`        static const uint32_t c[] = {${t.grad.map(hex).join(", ")}};`);
    lines.push(`        lv_color_t colors[${t.grad.length}];`);
    lines.push(`        for(int k = 0; k < ${t.grad.length}; k++) colors[k] = lv_color_hex(c[k]);`);
    lines.push(`        lv_grad_init_stops(&grads[${i}], colors, NULL, NULL, ${t.grad.length});`);
    lines.push(`        lv_grad_vertical_init(&grads[${i}]);`);
    lines.push(`        lv_style_set_bg_opa(${s}, LV_OPA_COVER);`);
    lines.push(`        lv_style_set_bg_color(${s}, colors[0]);`);
    lines.push(`        lv_style_set_bg_grad(${s}, &grads[${i}]);`);
    lines.push(`    }`);
  } else if (t.bg) {
    lines.push(`    lv_style_set_bg_opa(${s}, LV_OPA_COVER);`);
    lines.push(`    lv_style_set_bg_color(${s}, lv_color_hex(${hex(t.bg)}));`);
  }
  if (t.border) {
    lines.push(`    lv_style_set_border_width(${s}, 1);`);
    lines.push(`    lv_style_set_border_color(${s}, lv_color_hex(${hex(t.border)}));`);
  }
  if (t.radius) lines.push(`    lv_style_set_radius(${s}, ${t.radius});`);
  if (t.shadow) {
    lines.push(`    lv_style_set_shadow_width(${s}, 4);`);
    lines.push(`    lv_style_set_shadow_offset_y(${s}, 1);`);
    lines.push(`    lv_style_set_shadow_color(${s}, lv_color_hex(0x000000));`);
    lines.push(`    lv_style_set_shadow_opa(${s}, LV_OPA_20);`);
  }
  if (t.padHor) {
    lines.push(`    lv_style_set_pad_left(${s}, ${t.padHor});`);
    lines.push(`    lv_style_set_pad_right(${s}, ${t.padHor});`);
  }
  if (t.row || t.center) {
    lines.push(`    lv_style_set_layout(${s}, LV_LAYOUT_FLEX);`);
    lines.push(`    lv_style_set_flex_flow(${s}, LV_FLEX_FLOW_ROW);`);
    lines.push(`    lv_style_set_flex_cross_place(${s}, LV_FLEX_ALIGN_CENTER);`);
    lines.push(`    lv_style_set_flex_track_place(${s}, LV_FLEX_ALIGN_CENTER);`);
    lines.push(`    lv_style_set_flex_main_place(${s}, ${t.center ? "LV_FLEX_ALIGN_CENTER" : "LV_FLEX_ALIGN_START"});`);
  }
  if (t.clip) lines.push(`    lv_style_set_clip_corner(${s}, true);`);
  return lines.join("\n");
}

export const LODY_THEME_C = `#include "theme.h"

aqua_tokens_t AQUA;

static lv_grad_dsc_t grads[${TOKENS.length}];

void aqua_theme_init(void)
{
    static bool done;
    if(done) return;
    done = true;
${TOKENS.map((t, i) => tokenInit(t, i)).join("\n")}
}
`;
