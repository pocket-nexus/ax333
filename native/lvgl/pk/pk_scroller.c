/* C port of PocketJS kinetics-core.ts createScrollerWith() at 60 ticks/s
 * (one integration tick per 60 Hz frame). Constants are the PocketJS ones. */

#include "pocket_lvgl.h"
#include <stdlib.h>

#define DECAY_NORMAL 0.9672f
#define DECAY_FAST 0.846f
#define FLING_MIN_V 4.0f
#define RUBBER_COEFF 0.55f
#define DEFAULT_OVERSCROLL 48.0f
#define SPRING_K 170.0f
#define SPRING_C 26.0f
#define SPRING_SETTLE_DIST 0.5f
#define SPRING_SETTLE_V 8.0f
#define CHASE_RATE 0.3f
#define CHASE_SNAP 0.6f
#define TICK_DT (1.0f / 60.0f)

struct pk_scroller {
    pk_scroller_opts_t o;
    float overscroll;
    float decay;
    float pos;
    pk_scroll_state_t state;
    float v;
    float drag_pos;
    float target;
    float spring_bound;
    float tween_from;
    float tween_to;
    int tween_frames;
    int tween_at;
};

static float extent_of(const pk_scroller_t * s)
{
    return s->o.extent > 0 ? s->o.extent : (float)pk_viewport_height();
}

static float max_of(const pk_scroller_t * s)
{
    float m = s->o.max ? s->o.max(s->o.user) : 0.0f;
    return m > 0 ? m : 0.0f;
}

static float rubber(float x, float d, float cap)
{
    if(cap <= 0) return 0;
    float r = (1.0f - 1.0f / ((x * RUBBER_COEFF) / d + 1.0f)) * d;
    return r < cap ? r : cap;
}

static float rubber_inv(float e, float d)
{
    return (d * e) / (RUBBER_COEFF * (d - e));
}

static void emit(pk_scroller_t * s, float p)
{
    if(p != s->pos) {
        s->pos = p;
        if(s->o.on_change) s->o.on_change(p, s->o.user);
    }
}

static float round64(float p)
{
    float scaled = p * 64.0f;
    long r = (long)(scaled >= 0 ? scaled + 0.5f : scaled - 0.5f);
    return (float)r / 64.0f;
}

static void settle(pk_scroller_t * s, float p)
{
    float r = round64(p);
    emit(s, r);
    s->v = 0;
    s->state = PK_SCROLL_IDLE;
    if(s->o.on_settle) s->o.on_settle(r, s->o.user);
}

static float clamp_range(const pk_scroller_t * s, float x)
{
    float m = max_of(s);
    return x < 0 ? 0 : x > m ? m : x;
}

static float displayed_from_drag(const pk_scroller_t * s)
{
    float m = max_of(s);
    if(s->drag_pos < 0) return -rubber(-s->drag_pos, extent_of(s), s->overscroll);
    if(s->drag_pos > m) return m + rubber(s->drag_pos - m, extent_of(s), s->overscroll);
    return s->drag_pos;
}

static void start_tween(pk_scroller_t * s, float to, float dur_ms)
{
    s->tween_from = s->pos;
    s->tween_to = clamp_range(s, to);
    int frames = (int)(dur_ms * 60.0f / 1000.0f + 0.5f);
    s->tween_frames = frames < 1 ? 1 : frames;
    s->tween_at = 0;
    s->state = s->tween_to == s->pos ? PK_SCROLL_IDLE : PK_SCROLL_TWEEN;
}

pk_scroller_t * pk_scroller_create(const pk_scroller_opts_t * opts)
{
    pk_scroller_t * s = (pk_scroller_t *)calloc(1, sizeof(pk_scroller_t));
    if(!s) return NULL;
    s->o = *opts;
    s->overscroll = opts->use_default_overscroll ? DEFAULT_OVERSCROLL : opts->overscroll;
    s->decay = opts->fast_decay ? DECAY_FAST : DECAY_NORMAL;
    s->pos = opts->initial;
    s->state = PK_SCROLL_IDLE;
    return s;
}

void pk_scroller_destroy(pk_scroller_t * s)
{
    free(s);
}

float pk_scroller_offset(const pk_scroller_t * s) { return s->pos; }
float pk_scroller_velocity(const pk_scroller_t * s) { return s->v; }
pk_scroll_state_t pk_scroller_state(const pk_scroller_t * s) { return s->state; }

void pk_scroller_begin_drag(pk_scroller_t * s)
{
    float m = max_of(s);
    s->v = 0;
    s->state = PK_SCROLL_TRACKING;
    if(s->pos < 0) s->drag_pos = -rubber_inv(-s->pos, extent_of(s));
    else if(s->pos > m) s->drag_pos = m + rubber_inv(s->pos - m, extent_of(s));
    else s->drag_pos = s->pos;
}

void pk_scroller_drag(pk_scroller_t * s, float delta_px)
{
    if(s->state != PK_SCROLL_TRACKING) pk_scroller_begin_drag(s);
    s->drag_pos += delta_px;
    emit(s, displayed_from_drag(s));
}

float pk_scroller_project_fling(const pk_scroller_t * s, float v0)
{
    return s->pos + (v0 * TICK_DT * s->decay) / (1.0f - s->decay);
}

void pk_scroller_end_drag(pk_scroller_t * s, float release_velocity)
{
    if(s->state != PK_SCROLL_TRACKING) return;
    float m = max_of(s);
    if(s->pos < 0 || s->pos > m) {
        s->spring_bound = s->pos < 0 ? 0 : m;
        s->v = release_velocity;
        s->state = PK_SCROLL_SPRING;
        return;
    }
    if(s->o.snap) {
        float to = s->o.snap(pk_scroller_project_fling(s, release_velocity), release_velocity, s->o.user);
        float dist = to - s->pos;
        if(dist < 0) dist = -dist;
        float dur = 150.0f + dist * 0.6f;
        if(dur < 150.0f) dur = 150.0f;
        if(dur > 450.0f) dur = 450.0f;
        start_tween(s, to, dur);
        return;
    }
    if(release_velocity > FLING_MIN_V || release_velocity < -FLING_MIN_V) {
        s->v = release_velocity;
        s->state = PK_SCROLL_FLING;
        return;
    }
    settle(s, s->pos);
}

void pk_scroller_scroll_to(pk_scroller_t * s, float to, float dur_ms)
{
    start_tween(s, to, dur_ms > 0 ? dur_ms : 200.0f);
}

void pk_scroller_jump_to(pk_scroller_t * s, float to)
{
    s->v = 0;
    s->state = PK_SCROLL_IDLE;
    emit(s, clamp_range(s, to));
}

void pk_scroller_scroll_by(pk_scroller_t * s, float delta, float dur_ms)
{
    float base = s->state == PK_SCROLL_TWEEN ? s->tween_to : s->state == PK_SCROLL_CHASE ? s->target : s->pos;
    pk_scroller_scroll_to(s, base + delta, dur_ms);
}

void pk_scroller_stop(pk_scroller_t * s)
{
    s->v = 0;
    s->state = PK_SCROLL_IDLE;
}

void pk_scroller_chase_to(pk_scroller_t * s, float to)
{
    s->target = clamp_range(s, to);
    if(s->state != PK_SCROLL_CHASE && s->target == s->pos) return;
    s->v = 0;
    s->state = PK_SCROLL_CHASE;
}

void pk_scroller_nudge(pk_scroller_t * s, float delta)
{
    float base = s->state == PK_SCROLL_CHASE ? s->target : s->pos;
    pk_scroller_chase_to(s, base + delta);
}

void pk_scroller_rebase(pk_scroller_t * s, float delta)
{
    s->drag_pos += delta;
    s->target += delta;
    s->spring_bound += delta;
    s->tween_from += delta;
    s->tween_to += delta;
    emit(s, s->pos + delta);
}

float pk_scroller_intent(const pk_scroller_t * s)
{
    return s->state == PK_SCROLL_CHASE ? s->target : s->state == PK_SCROLL_TWEEN ? s->tween_to : s->pos;
}

bool pk_scroller_is_at_end(const pk_scroller_t * s, float slack_px)
{
    return pk_scroller_intent(s) >= max_of(s) - slack_px;
}

void pk_scroller_step(pk_scroller_t * s)
{
    if(s->state == PK_SCROLL_IDLE || s->state == PK_SCROLL_TRACKING) return;

    if(s->state == PK_SCROLL_CHASE) {
        s->target = clamp_range(s, s->target);
        float d = s->target - s->pos;
        if(d == 0 || (d < CHASE_SNAP && d > -CHASE_SNAP)) {
            emit(s, s->target);
            s->state = PK_SCROLL_IDLE;
            if(s->o.on_settle) s->o.on_settle(s->pos, s->o.user);
            return;
        }
        emit(s, s->pos + d * CHASE_RATE);
        return;
    }

    if(s->state == PK_SCROLL_TWEEN) {
        s->tween_at++;
        if(s->tween_at >= s->tween_frames) {
            emit(s, s->tween_to);
            s->state = PK_SCROLL_IDLE;
            s->v = 0;
            if(s->o.on_settle) s->o.on_settle(s->pos, s->o.user);
            return;
        }
        float t = (float)s->tween_at / (float)s->tween_frames;
        float inv = 1.0f - t;
        float eased = 1.0f - inv * inv * inv;
        emit(s, s->tween_from + (s->tween_to - s->tween_from) * eased);
        return;
    }

    /* fling / spring: one integration tick per frame at 60 Hz */
    float p = s->pos;
    if(s->state == PK_SCROLL_FLING) {
        s->v *= s->decay;
        p += s->v * TICK_DT;
        float m = max_of(s);
        if(p < 0 || p > m) {
            s->spring_bound = p < 0 ? 0 : m;
            s->state = PK_SCROLL_SPRING;
            emit(s, p);
            return;
        }
        if(s->v < FLING_MIN_V && s->v > -FLING_MIN_V) {
            settle(s, p);
            return;
        }
    }
    else {
        float b = clamp_range(s, s->spring_bound);
        float a = SPRING_K * (b - p) - SPRING_C * s->v;
        s->v += a * TICK_DT;
        p += s->v * TICK_DT;
        float dist = b - p;
        if(dist < SPRING_SETTLE_DIST && dist > -SPRING_SETTLE_DIST && s->v < SPRING_SETTLE_V &&
           s->v > -SPRING_SETTLE_V) {
            settle(s, b);
            return;
        }
    }
    emit(s, p);
}
