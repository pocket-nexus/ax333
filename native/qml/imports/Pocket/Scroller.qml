import QtQml
import Pocket

// Kinetic one-axis scroller: a QML port of PocketJS createScroller
// (framework/src/kinetics-core.ts) at 60 ticks/s, with the same constants and
// formulas (iOS rubber-band overscroll, fling decay, edge spring, chase, tween).
//
// It only computes an offset; bind your content to it (e.g. `y: -scroller.offset`).
// By default it steps itself once per 60 Hz frame (autoStep: true).
QtObject {
    id: root

    /** Scroll range end: max(0, contentH - viewH). Read on every step. */
    property real max: 0
    /** Viewport extent for the rubber-band scale. */
    property real extent: Pocket.viewportHeight
    property real initial: 0
    /** Max rubber-band travel in px; 0 = hard clamp at the edges. */
    property real overscroll: 48
    /** Fling decay preset: "normal" (iOS 0.998/ms) or "fast" (0.99/ms). */
    property string decay: "normal"
    /** Optional function(projectedRest, velocity) -> position to tween to at endDrag. */
    property var snap: null
    /** Step automatically once per frame (set false to call step() yourself). */
    property bool autoStep: true

    /** Current offset in px. Bind `y: -scroller.offset` on the content. */
    readonly property real offset: _pos
    /** Velocity in px per virtual second (fling / spring only). */
    readonly property real velocity: _v
    /** "idle" | "tracking" | "fling" | "spring" | "chase" | "tween" */
    readonly property string scrollState: _state

    /** A moving state reached rest. */
    signal settled(real offset)

    property real _pos: initial
    property real _v: 0
    property string _state: "idle"
    property real _dragPos: 0
    property real _target: 0
    property real _springBound: 0
    property real _tweenFrom: 0
    property real _tweenTo: 0
    property int _tweenFrames: 1
    property int _tweenAt: 0

    readonly property real _decayRate: decay === "fast" ? 0.846 : 0.9672
    readonly property real _flingMinV: 4
    readonly property real _rubberCoeff: 0.55
    readonly property real _springK: 170
    readonly property real _springC: 26
    readonly property real _springSettleDist: 0.5
    readonly property real _springSettleV: 8
    readonly property real _chaseRate: 0.3
    readonly property real _chaseSnap: 0.6
    readonly property real _tickDt: 1 / 60

    property Connections _frames: Connections {
        target: Pocket
        function onFrame() {
            if (root.autoStep)
                root.step();
        }
    }

    function _max() {
        return root.max > 0 ? root.max : 0;
    }
    function _extent() {
        return root.extent > 0 ? root.extent : Pocket.viewportHeight;
    }
    function _rubber(x, d, cap) {
        if (cap <= 0)
            return 0;
        const r = (1 - 1 / ((x * _rubberCoeff) / d + 1)) * d;
        return r < cap ? r : cap;
    }
    function _rubberInv(e, d) {
        return (d * e) / (_rubberCoeff * (d - e));
    }
    function _emit(p) {
        if (p !== _pos)
            _pos = p;
    }
    function _settle(p) {
        const r = Math.round(p * 64) / 64;
        _emit(r);
        _v = 0;
        _state = "idle";
        root.settled(r);
    }
    function _clampRange(x) {
        const m = _max();
        return x < 0 ? 0 : x > m ? m : x;
    }
    function _displayedFromDrag() {
        const m = _max();
        if (_dragPos < 0)
            return -_rubber(-_dragPos, _extent(), root.overscroll);
        if (_dragPos > m)
            return m + _rubber(_dragPos - m, _extent(), root.overscroll);
        return _dragPos;
    }
    function _startTween(to, durMs) {
        _tweenFrom = _pos;
        _tweenTo = _clampRange(to);
        _tweenFrames = Math.max(1, Math.round((durMs * 60) / 1000));
        _tweenAt = 0;
        _state = _tweenTo === _pos ? "idle" : "tween";
    }

    /** Rest position a fling from velocity v would reach (for snap functions). */
    function projectFling(v0) {
        return _pos + (v0 * _tickDt * _decayRate) / (1 - _decayRate);
    }
    /** Finger-follow start (wire to the start of a drag). */
    function beginDrag() {
        const m = _max();
        _v = 0;
        _state = "tracking";
        if (_pos < 0)
            _dragPos = -_rubberInv(-_pos, _extent());
        else if (_pos > m)
            _dragPos = m + _rubberInv(_pos - m, _extent());
        else
            _dragPos = _pos;
    }
    /** Content-space delta for this move (a vertical list passes -fingerDeltaY). */
    function drag(deltaPx) {
        if (_state !== "tracking")
            beginDrag();
        _dragPos += deltaPx;
        _emit(_displayedFromDrag());
    }
    /** Release with the gesture velocity in px/s (a vertical list passes -velocityY). */
    function endDrag(releaseVelocity) {
        if (_state !== "tracking")
            return;
        const m = _max();
        if (_pos < 0 || _pos > m) {
            _springBound = _pos < 0 ? 0 : m;
            _v = releaseVelocity;
            _state = "spring";
            return;
        }
        if (root.snap) {
            const to = root.snap(projectFling(releaseVelocity), releaseVelocity);
            const dist = to - _pos;
            const durMs = Math.min(450, Math.max(150, 150 + (dist < 0 ? -dist : dist) * 0.6));
            _startTween(to, durMs);
            return;
        }
        if (releaseVelocity > _flingMinV || releaseVelocity < -_flingMinV) {
            _v = releaseVelocity;
            _state = "fling";
            return;
        }
        _settle(_pos);
    }
    /** Animated programmatic scroll (cubic ease-out, default 200 ms). */
    function scrollTo(to, durMs) {
        _startTween(to, durMs === undefined ? 200 : durMs);
    }
    /** Immediate jump (no animation). */
    function jumpTo(to) {
        _v = 0;
        _state = "idle";
        _emit(_clampRange(to));
    }
    function scrollBy(delta, durMs) {
        const base = _state === "tween" ? _tweenTo : _state === "chase" ? _target : _pos;
        scrollTo(base + delta, durMs);
    }
    /** Freeze in place (no settled signal). */
    function stop() {
        _v = 0;
        _state = "idle";
    }
    /** Move the chase target by a delta (d-pad primitive). */
    function nudge(delta) {
        const base = _state === "chase" ? _target : _pos;
        chaseTo(base + delta);
    }
    /** Chase an absolute target (focus-follow, stick-to-bottom). */
    function chaseTo(to) {
        _target = _clampRange(to);
        if (_state !== "chase" && _target === _pos)
            return;
        _v = 0;
        _state = "chase";
    }
    /** Shift offset and every in-flight anchor by delta (after a prepend). */
    function rebase(delta) {
        _dragPos += delta;
        _target += delta;
        _springBound += delta;
        _tweenFrom += delta;
        _tweenTo += delta;
        _emit(_pos + delta);
    }
    /** Where the scroller is heading: the chase/tween target, else the offset. */
    function intent() {
        return _state === "chase" ? _target : _state === "tween" ? _tweenTo : _pos;
    }
    function isAtEnd(slackPx) {
        return intent() >= _max() - (slackPx === undefined ? 1 : slackPx);
    }
    /** Advance one frame (called automatically when autoStep is true). */
    function step() {
        if (_state === "idle" || _state === "tracking")
            return;
        if (_state === "chase") {
            _target = _clampRange(_target);
            const d = _target - _pos;
            if (d === 0 || (d < _chaseSnap && d > -_chaseSnap)) {
                _emit(_target);
                _state = "idle";
                root.settled(_pos);
                return;
            }
            _emit(_pos + d * _chaseRate);
            return;
        }
        if (_state === "tween") {
            _tweenAt++;
            if (_tweenAt >= _tweenFrames) {
                _emit(_tweenTo);
                _state = "idle";
                _v = 0;
                root.settled(_pos);
                return;
            }
            const t = _tweenAt / _tweenFrames;
            const inv = 1 - t;
            const eased = 1 - inv * inv * inv;
            _emit(_tweenFrom + (_tweenTo - _tweenFrom) * eased);
            return;
        }
        let p = _pos;
        if (_state === "fling") {
            _v = _v * _decayRate;
            p += _v * _tickDt;
            const m = _max();
            if (p < 0 || p > m) {
                _springBound = p < 0 ? 0 : m;
                _state = "spring";
                _emit(p);
                return;
            }
            if (_v < _flingMinV && _v > -_flingMinV) {
                _settle(p);
                return;
            }
        } else {
            const b = _clampRange(_springBound);
            const a = _springK * (b - p) - _springC * _v;
            _v = _v + a * _tickDt;
            p += _v * _tickDt;
            const dist = b - p;
            if (dist < _springSettleDist && dist > -_springSettleDist && _v < _springSettleV && _v > -_springSettleV) {
                _settle(b);
                return;
            }
        }
        _emit(p);
    }
}
