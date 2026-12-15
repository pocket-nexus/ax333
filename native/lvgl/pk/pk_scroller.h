/* pk_scroller: deterministic one-axis kinetic scroller for the C + LVGL track.
 *
 * A line-for-line C port of PocketJS's createScroller (kinetics-core.ts), so the
 * LVGL track gets the same scrolling physics the PocketJS track gets:
 *   tracking  finger-follow; out-of-bounds travel is rubber-banded with the
 *             classic iOS curve: displayed = (1 - 1/(x*0.55/extent + 1)) * extent,
 *             capped at `overscroll`
 *   fling     exponential decay from the release velocity
 *   spring    edge bounce-back (K=170, C=26), carrying the incoming velocity
 *   chase     per-frame ease toward a target (0.3 of the remaining distance)
 *   tween     programmatic scroll_to with cubic ease-out
 *   idle      at rest
 *
 * The scroller only computes an offset; it never touches LVGL objects. Apply
 * the offset yourself (e.g. move a content container by -offset) from the
 * on_change callback or your pk_on_frame() callback, and call
 * pk_scroller_step() once per frame. */

#ifndef PK_SCROLLER_H
#define PK_SCROLLER_H

#include <stdbool.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef enum {
    PK_SCROLL_IDLE = 0,
    PK_SCROLL_TRACKING,
    PK_SCROLL_FLING,
    PK_SCROLL_SPRING,
    PK_SCROLL_CHASE,
    PK_SCROLL_TWEEN,
} pk_scroll_state_t;

typedef struct pk_scroller pk_scroller_t;

typedef struct {
    /** Scroll range end: max(0, contentH - viewH). Read on every step, so a
     *  growing list needs no re-registration. Required. */
    float (*max)(void * user);
    /** Viewport extent for the rubber-band scale. 0 = pk_viewport_height(). */
    float extent;
    /** Max rubber-band travel in px. 0 = hard clamp at the edges. Default when
     *  `use_default_overscroll` is true: 48. */
    float overscroll;
    bool use_default_overscroll;
    /** Fling decay preset: false = "normal" (iOS 0.998/ms), true = "fast" (0.99/ms). */
    bool fast_decay;
    /** Initial offset. */
    float initial;
    /** Optional: called with the projected rest position and release velocity
     *  at end_drag; return the position to tween to (paging, row alignment). */
    float (*snap)(float projected_rest, float velocity, void * user);
    /** Optional: called whenever the offset changes. */
    void (*on_change)(float offset, void * user);
    /** Optional: a moving state reached rest. */
    void (*on_settle)(float offset, void * user);
    void * user;
} pk_scroller_opts_t;

pk_scroller_t * pk_scroller_create(const pk_scroller_opts_t * opts);
void pk_scroller_destroy(pk_scroller_t * s);

/** Current offset (logical px). Content should be drawn at y = -offset. */
float pk_scroller_offset(const pk_scroller_t * s);
/** Current velocity (px per virtual second) while flinging/springing. */
float pk_scroller_velocity(const pk_scroller_t * s);
pk_scroll_state_t pk_scroller_state(const pk_scroller_t * s);

/** Start finger tracking (also implied by the first drag()). */
void pk_scroller_begin_drag(pk_scroller_t * s);
/** Feed a finger delta in px (positive = finger moved so content scrolls
 *  forward, i.e. pass -dy for a vertical list dragged by dy). */
void pk_scroller_drag(pk_scroller_t * s, float delta_px);
/** Release with a velocity in px per virtual second (same sign as drag deltas). */
void pk_scroller_end_drag(pk_scroller_t * s, float release_velocity);
/** Animated scroll (cubic ease-out) over dur_ms (<= 0 selects 200 ms). */
void pk_scroller_scroll_to(pk_scroller_t * s, float to, float dur_ms);
/** Immediate jump without animation. */
void pk_scroller_jump_to(pk_scroller_t * s, float to);
void pk_scroller_scroll_by(pk_scroller_t * s, float delta, float dur_ms);
void pk_scroller_stop(pk_scroller_t * s);
void pk_scroller_nudge(pk_scroller_t * s, float delta);
void pk_scroller_chase_to(pk_scroller_t * s, float to);
/** Shift every internal position by delta (content inserted above). */
void pk_scroller_rebase(pk_scroller_t * s, float delta);
/** Where the scroller is heading (chase/tween target, else the offset). */
float pk_scroller_intent(const pk_scroller_t * s);
bool pk_scroller_is_at_end(const pk_scroller_t * s, float slack_px);
/** Projected rest position of a fling starting at velocity v0. */
float pk_scroller_project_fling(const pk_scroller_t * s, float v0);
/** Advance one frame. Call exactly once per frame (e.g. from pk_on_frame). */
void pk_scroller_step(pk_scroller_t * s);

#ifdef __cplusplus
}
#endif

#endif /*PK_SCROLLER_H*/
