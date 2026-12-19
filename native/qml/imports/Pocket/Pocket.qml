pragma Singleton
import QtQuick

// Host bridge for the deterministic 60 Hz Pocket simulator. The host sets the
// viewport before main.qml loads and emits the frame / button signals once per
// frame. Treat every property here as read-only.
QtObject {
    id: pocket

    /** Viewport size in px (320x480 portrait, or 480x272 Sony PSP landscape). */
    property int viewportWidth: 320
    property int viewportHeight: 480
    /** Bitmask of the hardware buttons held during the current frame (BTN.*). */
    property int buttons: 0

    /** Emitted once every 60 Hz frame with the held-button bitmask. */
    signal frame(int buttons)
    /** Emitted on the frame a button goes down / up (one BTN.* bit). */
    signal buttonPressed(int button)
    signal buttonReleased(int button)

    /** Calls `callback` after `seconds` of virtual time (rounded to whole
     *  60 Hz frames, at least one). Returns a function that cancels it. */
    function after(seconds, callback) {
        const entry = {
            due: _frameNo + Math.max(1, Math.round(seconds * 60)),
            seq: _afterSeq++,
            callback: callback,
            cancelled: false
        };
        _after.push(entry);
        return function () {
            entry.cancelled = true;
        };
    }

    property int _frameNo: 0
    property int _afterSeq: 0
    property var _after: []

    onFrame: {
        _frameNo++;
        if (_after.length === 0)
            return;
        const due = [];
        const rest = [];
        for (const e of _after) {
            if (e.cancelled)
                continue;
            (e.due <= _frameNo ? due : rest).push(e);
        }
        _after = rest;
        due.sort((a, b) => a.due - b.due || a.seq - b.seq);
        for (const e of due) {
            if (!e.cancelled)
                e.callback();
        }
    }

    // Keeps Qt's animation driver (the host's virtual 60 Hz clock) running.
    // Without a running non-pause animation, Qt times QML Timers with a
    // wall-clock pause timer instead of the virtual clock.
    property real _clock: 0
    property NumberAnimation _clockDriver: NumberAnimation {
        target: pocket
        property: "_clock"
        from: 0
        to: 1
        duration: 1000
        loops: Animation.Infinite
        running: true
    }
}
