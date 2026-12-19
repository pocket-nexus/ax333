/* Deterministic simulator host for the AX333 QML (Qt Quick) track.
 *
 * Built once into a shared library that the grader and the workspace tools
 * load through bun:ffi. It gives the grader the same capabilities the PocketJS
 * WASM sim and the C + LVGL sim host give it: frame stepping with buttons and
 * multi-touch, an RGBA framebuffer, a UI tree (Text items = text nodes) with
 * layout boxes, and per-frame UI-op counters.
 *
 * Determinism: Qt runs on the "offscreen" platform with the software scene
 * graph, a virtual event dispatcher (every QTimer / QBasicTimer, including
 * MouseArea press-and-hold and TapHandler long-press timers, runs on virtual
 * time) and a virtual QAnimationDriver (every QML animation, Behavior,
 * Flickable timeline and QML Timer advances exactly one 60 Hz frame per
 * qh_frame()). Input events carry virtual timestamps.
 *
 * UI ops (the analogue of PocketJS HostOps / LVGL app-side mutation calls):
 * each frame the host snapshots the render state of every item right after the
 * animation engine has advanced and again after the app's own work for that
 * frame (input handlers, Pocket.frame / button signals, timers, queued calls).
 * Every item whose render state changed in between counts as one op, and so
 * does every created or destroyed item. Work done inside Qt Quick's animation
 * engine and its layout pass (polish: positioners, Layouts, ListView) does
 * not count, exactly as PocketJS's native animate() and core layout and
 * LVGL's animation engine do not count. */

#include <QtCore/QAbstractEventDispatcher>
#include <QtCore/QAbstractAnimation>
#include <QtCore/QCoreApplication>
#include <QtCore/QDir>
#include <QtCore/QHash>
#include <QtCore/QList>
#include <QtCore/QMetaProperty>
#include <QtCore/QRegularExpression>
#include <QtCore/QSet>
#include <QtCore/QTimerEvent>
#include <QtCore/QUrl>
#include <QtGui/QColor>
#include <QtGui/QFont>
#include <QtGui/QGuiApplication>
#include <QtGui/QImage>
#include <QtGui/QPointingDevice>
#include <QtGui/qpa/qwindowsysteminterface.h>
#include <QtQml/QJSValue>
#include <QtQml/QQmlEngine>
#include <QtQml/QQmlError>
#include <QtQml/QQmlListReference>
#include <QtQuick/QQuickItem>
#include <QtQuick/QQuickView>
#include <QtQuick/QQuickWindow>
#include <QtQuick/private/qquickitem_p.h>

#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

#define EXPORT extern "C" __attribute__((visibility("default")))

/* ---- virtual clock -------------------------------------------------------- */

static int64_t g_frame = 0;
/** Virtual milliseconds since process start: exactly frame * 1000 / 60. */
static double vnow() { return (double)g_frame * 1000.0 / 60.0; }

/* ---- log capture ---------------------------------------------------------- */

static std::string g_log;
static std::string g_log_out;
static const size_t LOG_CAP = 256 * 1024;

static bool noise(const QString &msg)
{
    return msg.contains(QLatin1String("propagateSizeHints")) ||
           msg.contains(QLatin1String("QUnifiedTimer: animation driver already installed")) ||
           msg.contains(QLatin1String("This plugin does not support")) ||
           msg.contains(QLatin1String("Populating font family aliases"));
}

static void message_handler(QtMsgType type, const QMessageLogContext &ctx, const QString &msg)
{
    if (noise(msg) || g_log.size() > LOG_CAP) return;
    const char *lvl = type == QtDebugMsg ? "log" : type == QtInfoMsg ? "info" : type == QtWarningMsg ? "warning" : "error";
    std::string line = "[";
    line += lvl;
    line += "] ";
    if (ctx.file && ctx.line > 0 && !msg.startsWith(QLatin1String("file:"))) {
        QString f = QString::fromUtf8(ctx.file);
        if (f.startsWith(QLatin1String("file://"))) f = QUrl(f).toLocalFile();
        line += QDir(f).dirName().toStdString();
        line += ":" + std::to_string(ctx.line) + ": ";
    }
    QString m = msg;
    m.replace(QRegularExpression(QStringLiteral("file://[^\\s:]*/src/")), QStringLiteral("src/"));
    line += m.toStdString();
    line += "\n";
    g_log += line;
    if (g_log.size() > LOG_CAP) g_log += "[log truncated]\n";
}

/* ---- virtual event dispatcher --------------------------------------------- */

using Dur = std::chrono::nanoseconds;

struct VTimer {
    Qt::TimerId id;
    Dur interval;
    Qt::TimerType type;
    QObject *obj;
    double due;
};

class VirtualDispatcher final : public QAbstractEventDispatcherV2 {
public:
    QList<VTimer> timers;

    bool processEvents(QEventLoop::ProcessEventsFlags flags) override
    {
        emit awake();
        QCoreApplication::sendPostedEvents();
        bool any = QWindowSystemInterface::sendWindowSystemEvents(flags);
        QCoreApplication::sendPostedEvents();
        return any;
    }
    void registerSocketNotifier(QSocketNotifier *) override {}
    void unregisterSocketNotifier(QSocketNotifier *) override {}
    void registerTimer(Qt::TimerId id, Dur interval, Qt::TimerType type, QObject *obj) override
    {
        timers.append(VTimer{id, interval, type, obj, vnow() + (double)interval.count() / 1e6});
    }
    bool unregisterTimer(Qt::TimerId id) override
    {
        for (qsizetype i = 0; i < timers.size(); ++i) {
            if (timers[i].id == id) {
                timers.removeAt(i);
                return true;
            }
        }
        return false;
    }
    bool unregisterTimers(QObject *obj) override
    {
        qsizetype before = timers.size();
        timers.removeIf([obj](const VTimer &t) { return t.obj == obj; });
        return timers.size() != before;
    }
    QList<TimerInfoV2> timersForObject(QObject *obj) const override
    {
        QList<TimerInfoV2> out;
        for (const VTimer &t : timers)
            if (t.obj == obj) out.append(TimerInfoV2{t.interval, t.id, t.type});
        return out;
    }
    Dur remainingTime(Qt::TimerId id) const override
    {
        for (const VTimer &t : timers) {
            if (t.id == id) {
                double ms = t.due - vnow();
                return Dur((int64_t)(ms > 0 ? ms * 1e6 : 0));
            }
        }
        return Dur::min();
    }
    void wakeUp() override {}
    void interrupt() override {}

    /** Delivers timers due by now. Window timers (the platform update timer
     *  that drives the scene graph render loop) are a separate class: they
     *  fire only at the end of a frame, whatever their due time. Each timer
     *  fires at most once per call. */
    int fire(bool windowTimers)
    {
        QSet<int> done;
        int fired = 0;
        for (int guard = 0; guard < 4096; ++guard) {
            qsizetype best = -1;
            for (qsizetype i = 0; i < timers.size(); ++i) {
                const VTimer &t = timers[i];
                bool isWin = t.obj && t.obj->isWindowType();
                if (isWin != windowTimers || done.contains((int)t.id)) continue;
                if (!windowTimers && t.due > vnow() + 1e-6) continue;
                if (best < 0 || t.due < timers[best].due) best = i;
            }
            if (best < 0) break;
            VTimer &t = timers[best];
            Qt::TimerId id = t.id;
            QObject *obj = t.obj;
            double step = (double)t.interval.count() / 1e6;
            t.due = (windowTimers ? vnow() : t.due) + (step > 0.001 ? step : 0.001);
            done.insert((int)id);
            QTimerEvent ev(id);
            QCoreApplication::sendEvent(obj, &ev);
            QCoreApplication::sendPostedEvents();
            ++fired;
        }
        return fired;
    }
};

/* ---- virtual animation driver -------------------------------------------- */

class VirtualDriver final : public QAnimationDriver {
public:
    double startAt = 0;
    qint64 elapsed() const override
    {
        return isRunning() ? (qint64)std::floor(vnow() - startAt + 1e-6) : 0;
    }

protected:
    void start() override
    {
        startAt = vnow();
        QAnimationDriver::start();
    }
};

/* ---- process-wide Qt state ------------------------------------------------ */

static QGuiApplication *g_app;
static VirtualDispatcher *g_disp;
static VirtualDriver *g_driver;
static QPointingDevice *g_touch;
static int g_argc = 1;
static char g_arg0[] = "ax333-qml";
static char *g_argv[] = {g_arg0, nullptr};

static void ensure_app()
{
    if (g_app) return;
    qputenv("QT_QPA_PLATFORM", "offscreen");
    qputenv("QT_QUICK_BACKEND", "software");
    qputenv("QML_DISABLE_DISK_CACHE", "1");
    qputenv("QT_QUICK_CONTROLS_STYLE", "Basic");
    qputenv("QT_ENABLE_HIGHDPI_SCALING", "0");
    qputenv("QT_SCALE_FACTOR", "1");
    /* Deliver every touch move immediately (inside the counted app phase), not at render-loop sync. */
    qputenv("QML_NO_TOUCH_COMPRESSION", "1");
    qInstallMessageHandler(message_handler);
    g_disp = new VirtualDispatcher;
    QCoreApplication::setEventDispatcher(g_disp);
    QGuiApplication::setHighDpiScaleFactorRoundingPolicy(Qt::HighDpiScaleFactorRoundingPolicy::PassThrough);
    QQuickWindow::setGraphicsApi(QSGRendererInterface::Software);
    g_app = new QGuiApplication(g_argc, g_argv);
    QGuiApplication::setFont(QFont(QStringLiteral("Helvetica"), 12));
    g_driver = new VirtualDriver;
    g_driver->install();
    g_touch = new QPointingDevice(QStringLiteral("ax333-touch"), 1001, QInputDevice::DeviceType::TouchScreen,
                                  QPointingDevice::PointerType::Finger,
                                  QInputDevice::Capability::Position | QInputDevice::Capability::Area, 10, 0);
    QWindowSystemInterface::registerInputDevice(g_touch);
}

/* ---- worlds --------------------------------------------------------------- */

struct Box {
    float x, y, w, h;
};

struct World {
    QQmlEngine *engine = nullptr;
    QQuickView *view = nullptr;
    QObject *pocket = nullptr;
    int w = 0, h = 0;
    uint32_t prevButtons = 0;
    struct Touch {
        int id;
        QPointF pos;
    };
    std::vector<Touch> touches;
    uint32_t opsUi = 0;
    uint32_t opsCreate = 0;
    uint32_t opsDelete = 0;
    std::vector<Box> boxes;
    std::string json;
};

static std::vector<World *> g_worlds; /* index = handle - 1 */

static World *world_of(int handle)
{
    if (handle <= 0 || handle > (int)g_worlds.size()) return nullptr;
    return g_worlds[(size_t)handle - 1];
}

static void pump()
{
    for (int i = 0; i < 4; ++i) {
        QCoreApplication::sendPostedEvents();
        QWindowSystemInterface::sendWindowSystemEvents(QEventLoop::AllEvents);
    }
    QCoreApplication::sendPostedEvents(nullptr, QEvent::DeferredDelete);
}

/* ---- render-state signatures (UI-op accounting) --------------------------- */

static inline void mix(uint64_t &h, uint64_t v)
{
    h ^= v + 0x9e3779b97f4a7c15ULL + (h << 6) + (h >> 2);
}
static inline void mixd(uint64_t &h, double d)
{
    uint64_t b;
    std::memcpy(&b, &d, sizeof b);
    mix(h, b);
}

struct ClassInfo {
    int color = -1, text = -1, radius = -1, source = -1, font = -1, border = -1, gradient = -1, textFormat = -1;
    bool isText = false, isRect = false;
};

/* Keyed by the nearest C++ (static) meta-object: QML-generated meta-objects
 * ("Foo_QMLTYPE_3", "QQuickRectangle_QML_12") belong to one engine and are freed
 * with it, so a later world can reuse their addresses for unrelated types.
 * Property indices of the static base stay valid in every derived meta-object. */
static QHash<const QMetaObject *, ClassInfo> g_class;

static const QMetaObject *static_meta(const QMetaObject *mo)
{
    while (mo && mo->superClass() && strstr(mo->className(), "_QML")) mo = mo->superClass();
    return mo;
}

static ClassInfo class_info(QObject *o)
{
    const QMetaObject *mo = static_meta(o->metaObject());
    auto it = g_class.constFind(mo);
    if (it != g_class.constEnd()) return *it;
    ClassInfo ci;
    ci.color = mo->indexOfProperty("color");
    ci.text = mo->indexOfProperty("text");
    ci.radius = mo->indexOfProperty("radius");
    ci.source = mo->indexOfProperty("source");
    ci.font = mo->indexOfProperty("font");
    ci.border = mo->indexOfProperty("border");
    ci.gradient = mo->indexOfProperty("gradient");
    ci.textFormat = mo->indexOfProperty("textFormat");
    ci.isText = o->inherits("QQuickText") || o->inherits("QQuickTextInput") || o->inherits("QQuickTextEdit");
    ci.isRect = o->inherits("QQuickRectangle");
    g_class.insert(mo, ci);
    return ci;
}

static double read_d(QObject *o, const char *name)
{
    int idx = o->metaObject()->indexOfProperty(name);
    if (idx < 0) return 0;
    return o->metaObject()->property(idx).read(o).toDouble();
}

static uint64_t color_bits(const QColor &c)
{
    QRgba64 r = c.rgba64();
    return (uint64_t)r;
}

static QObject *gradient_object(QObject *item, const ClassInfo &ci)
{
    if (ci.gradient < 0) return nullptr;
    QVariant v = item->metaObject()->property(ci.gradient).read(item);
    if (v.metaType() == QMetaType::fromType<QJSValue>()) return v.value<QJSValue>().toQObject();
    return v.value<QObject *>();
}

static void mix_gradient(uint64_t &h, QObject *g)
{
    if (!g) return;
    mixd(h, read_d(g, "orientation"));
    QQmlListReference stops(g, "stops");
    if (!stops.isValid()) return;
    for (qsizetype i = 0; i < stops.count(); ++i) {
        QObject *s = stops.at(i);
        if (!s) continue;
        mixd(h, read_d(s, "position"));
        mix(h, color_bits(s->property("color").value<QColor>()));
    }
}

static uint64_t signature(QQuickItem *it)
{
    QQuickItemPrivate *d = QQuickItemPrivate::get(it);
    uint64_t h = 1469598103934665603ULL;
    mixd(h, it->x());
    mixd(h, it->y());
    mixd(h, it->width());
    mixd(h, it->height());
    mixd(h, it->z());
    mixd(h, it->opacity());
    mixd(h, it->scale());
    mixd(h, it->rotation());
    mix(h, (uint64_t)d->explicitVisible | ((uint64_t)it->clip() << 1));
    for (QQuickTransform *t : d->transforms) {
        mixd(h, read_d(t, "x"));
        mixd(h, read_d(t, "y"));
        mixd(h, read_d(t, "xScale"));
        mixd(h, read_d(t, "yScale"));
        mixd(h, read_d(t, "angle"));
    }
    const ClassInfo ci = class_info(it);
    const QMetaObject *mo = it->metaObject();
    if (ci.color >= 0) mix(h, color_bits(mo->property(ci.color).read(it).value<QColor>()));
    if (ci.text >= 0) mix(h, qHash(mo->property(ci.text).read(it).toString()));
    if (ci.radius >= 0) mixd(h, mo->property(ci.radius).read(it).toDouble());
    if (ci.source >= 0) mix(h, qHash(mo->property(ci.source).read(it).toUrl().toString()));
    if (ci.font >= 0) {
        QFont f = mo->property(ci.font).read(it).value<QFont>();
        mix(h, qHash(f.key()));
    }
    if (ci.border >= 0) {
        QObject *pen = mo->property(ci.border).read(it).value<QObject *>();
        if (pen) {
            mixd(h, read_d(pen, "width"));
            mix(h, color_bits(pen->property("color").value<QColor>()));
        }
    }
    if (ci.isRect) mix_gradient(h, gradient_object(it, ci));
    return h;
}

using Snapshot = QHash<QQuickItem *, uint64_t>;

static void snap_walk(QQuickItem *it, Snapshot &out)
{
    out.insert(it, signature(it));
    const auto kids = it->childItems();
    for (QQuickItem *c : kids) snap_walk(c, out);
}

static Snapshot snapshot(World *w)
{
    Snapshot s;
    QQuickItem *root = w->view->contentItem();
    if (root) {
        const auto kids = root->childItems();
        for (QQuickItem *c : kids) snap_walk(c, s);
    }
    return s;
}

static void count_ops(World *w, const Snapshot &a, const Snapshot &b)
{
    for (auto it = b.constBegin(); it != b.constEnd(); ++it) {
        auto prev = a.constFind(it.key());
        if (prev == a.constEnd()) {
            w->opsUi++;
            w->opsCreate++;
        } else if (prev.value() != it.value()) {
            w->opsUi++;
        }
    }
    for (auto it = a.constBegin(); it != a.constEnd(); ++it) {
        if (!b.contains(it.key())) {
            w->opsUi++;
            w->opsDelete++;
        }
    }
}

/* Items created or destroyed by Qt Quick itself at frame end (e.g. ListView / Repeater
 * delegates instantiated during polish) still count; their layout changes do not. */
static void count_structural(World *w, const Snapshot &a, const Snapshot &b)
{
    for (auto it = b.constBegin(); it != b.constEnd(); ++it) {
        if (!a.contains(it.key())) {
            w->opsUi++;
            w->opsCreate++;
        }
    }
    for (auto it = a.constBegin(); it != a.constEnd(); ++it) {
        if (!b.contains(it.key())) {
            w->opsUi++;
            w->opsDelete++;
        }
    }
}

/* ---- boot / dispose --------------------------------------------------------- */

static void collect_errors(const QList<QQmlError> &errs)
{
    for (const QQmlError &e : errs) {
        QString s = e.toString();
        s.replace(QRegularExpression(QStringLiteral("file://[^\\s:]*/src/")), QStringLiteral("src/"));
        g_log += "[error] " + s.toStdString() + "\n";
    }
}

/** Boots `qmlFile` (a QML file whose root is an Item) at w x h. Returns a world
 *  handle > 0, or <= 0 on failure (details in qh_take_log()). */
EXPORT int qh_boot(int32_t w, int32_t h, const char *qmlFile, const char *importDir)
{
    ensure_app();
    World *world = new World;
    world->w = w;
    world->h = h;
    world->engine = new QQmlEngine;
    world->engine->addImportPath(QString::fromUtf8(importDir));
    QObject::connect(world->engine, &QQmlEngine::warnings, [](const QList<QQmlError> &errs) { collect_errors(errs); });

    QObject *pocket = world->engine->singletonInstance<QObject *>("Pocket", "Pocket");
    if (pocket) {
        pocket->setProperty("viewportWidth", w);
        pocket->setProperty("viewportHeight", h);
    } else {
        g_log += "[error] Pocket module failed to load (import path " + std::string(importDir) + ")\n";
    }
    world->pocket = pocket;

    world->view = new QQuickView(world->engine, nullptr);
    world->view->setResizeMode(QQuickView::SizeRootObjectToView);
    world->view->setColor(Qt::black);
    world->view->setFlags(Qt::FramelessWindowHint);
    world->view->setGeometry(0, 0, w, h);
    world->view->setSource(QUrl::fromLocalFile(QString::fromUtf8(qmlFile)));
    if (world->view->status() != QQuickView::Ready || !world->view->rootObject()) {
        collect_errors(world->view->errors());
        if (!world->view->rootObject() && world->view->status() == QQuickView::Ready)
            g_log += "[error] main.qml root object is not an Item (use Item/Rectangle, not Window)\n";
        delete world->view;
        delete world->engine;
        delete world;
        pump();
        return -1;
    }
    world->view->show();
    pump();
    g_disp->fire(true);
    pump();
    g_worlds.push_back(world);
    return (int)g_worlds.size();
}

EXPORT void qh_dispose(int32_t handle)
{
    World *w = world_of(handle);
    if (!w) return;
    g_worlds[(size_t)handle - 1] = nullptr;
    w->view->hide();
    delete w->view;
    delete w->engine;
    delete w;
    pump();
}

/* ---- frame ----------------------------------------------------------------- */

static void deliver_touches(World *w, int32_t n, const uint32_t *packed)
{
    std::vector<World::Touch> now;
    for (int i = 0; i < n && i < 10; ++i) {
        uint32_t p = packed[i];
        World::Touch t;
        t.pos = QPointF((double)(p & 511u), (double)((p >> 9) & 511u));
        t.id = (int)((p >> 18) & 255u);
        now.push_back(t);
    }
    QList<QWindowSystemInterface::TouchPoint> pts;
    bool changed = false;
    for (const World::Touch &t : now) {
        QWindowSystemInterface::TouchPoint tp;
        tp.id = t.id;
        tp.pressure = 1.0;
        tp.area = QRectF(t.pos.x() - 2, t.pos.y() - 2, 4, 4);
        tp.normalPosition = QPointF(t.pos.x() / qMax(1, w->w), t.pos.y() / qMax(1, w->h));
        const World::Touch *prev = nullptr;
        for (const World::Touch &o : w->touches)
            if (o.id == t.id) prev = &o;
        if (!prev) {
            tp.state = QEventPoint::State::Pressed;
            changed = true;
        } else if (prev->pos != t.pos) {
            tp.state = QEventPoint::State::Updated;
            changed = true;
        } else {
            tp.state = QEventPoint::State::Stationary;
        }
        pts.append(tp);
    }
    for (const World::Touch &o : w->touches) {
        bool still = false;
        for (const World::Touch &t : now)
            if (t.id == o.id) still = true;
        if (still) continue;
        QWindowSystemInterface::TouchPoint tp;
        tp.id = o.id;
        tp.pressure = 0;
        tp.area = QRectF(o.pos.x() - 2, o.pos.y() - 2, 4, 4);
        tp.normalPosition = QPointF(o.pos.x() / qMax(1, w->w), o.pos.y() / qMax(1, w->h));
        tp.state = QEventPoint::State::Released;
        pts.append(tp);
        changed = true;
    }
    w->touches = now;
    if (!changed) return;
    QWindowSystemInterface::handleTouchEvent<QWindowSystemInterface::SynchronousDelivery>(
        w->view, (ulong)vnow(), g_touch, pts);
}

static void deliver_buttons(World *w, uint32_t buttons)
{
    if (!w->pocket) return;
    uint32_t down = buttons & ~w->prevButtons;
    uint32_t up = w->prevButtons & ~buttons;
    w->prevButtons = buttons;
    w->pocket->setProperty("buttons", (int)buttons);
    QMetaObject::invokeMethod(w->pocket, "frame", Q_ARG(int, (int)buttons));
    for (int bit = 0; bit < 16; ++bit) {
        uint32_t m = 1u << bit;
        if (down & m) QMetaObject::invokeMethod(w->pocket, "buttonPressed", Q_ARG(int, (int)m));
        if (up & m) QMetaObject::invokeMethod(w->pocket, "buttonReleased", Q_ARG(int, (int)m));
    }
}

/** One 60 Hz frame. packed[i] = (id << 18) | (y << 9) | x (the PocketJS __packTouch layout). */
EXPORT void qh_frame(int32_t handle, uint32_t buttons, int32_t n, const uint32_t *packed)
{
    World *w = world_of(handle);
    if (!w) return;
    g_frame++;

    /* 1. animation engine (QML animations, Behaviors, Flickable motion, QML Timers) */
    if (g_driver->isRunning()) g_driver->advance();

    /* 2. app work for this frame, bracketed by render-state snapshots */
    Snapshot before = snapshot(w);
    deliver_touches(w, n < 0 ? 0 : n, packed);
    deliver_buttons(w, buttons);
    for (int i = 0; i < 8; ++i) {
        QCoreApplication::sendPostedEvents();
        QWindowSystemInterface::sendWindowSystemEvents(QEventLoop::AllEvents);
        if (g_disp->fire(false) == 0) break;
    }
    QCoreApplication::sendPostedEvents();
    QCoreApplication::sendPostedEvents(nullptr, QEvent::DeferredDelete);
    Snapshot after = snapshot(w);
    count_ops(w, before, after);

    /* 3. frame end: polish (layout), scene-graph sync and render */
    g_disp->fire(true);
    QCoreApplication::sendPostedEvents();
    count_structural(w, after, snapshot(w));
}

/** Writes w*h RGBA8888 pixels of the world's current frame. */
EXPORT void qh_render_rgba(int32_t handle, uint8_t *out)
{
    World *w = world_of(handle);
    if (!w) return;
    QImage img = w->view->grabWindow();
    size_t n = (size_t)w->w * (size_t)w->h * 4u;
    if (img.isNull()) {
        std::memset(out, 0, n);
        return;
    }
    if (img.width() != w->w || img.height() != w->h)
        img = img.scaled(w->w, w->h, Qt::IgnoreAspectRatio, Qt::FastTransformation);
    img = img.convertToFormat(QImage::Format_RGBA8888);
    for (int y = 0; y < w->h; ++y) std::memcpy(out + (size_t)y * w->w * 4u, img.constScanLine(y), (size_t)w->w * 4u);
}

EXPORT void qh_ops(int32_t handle, uint32_t *out)
{
    World *w = world_of(handle);
    if (!w) return;
    out[0] = w->opsUi;
    out[1] = 0;
    out[2] = w->opsCreate;
    out[3] = w->opsDelete;
}

EXPORT void qh_reset_ops(int32_t handle)
{
    World *w = world_of(handle);
    if (!w) return;
    w->opsUi = w->opsCreate = w->opsDelete = 0;
}

/* ---- UI tree dump ---------------------------------------------------------
 * JSON shape matches the PocketJS DevTools tree: {"i":id,"t":"view"|"text",
 * "x":"text","c":"classes","k":[children]}. Items that are not visible
 * (visible: false on the item or an ancestor) and their subtrees are omitted.
 * Layout boxes are [x, y, w, h] relative to the parent node in this tree: the
 * item's x/y plus its Translate transforms, and its width/height. */

static void jput(std::string &j, const std::string &s)
{
    j += s;
}

static void jtext(std::string &j, const QString &qs)
{
    QByteArray u = qs.toUtf8();
    j += '"';
    for (unsigned char c : u) {
        if (c == '"' || c == '\\') {
            j += '\\';
            j += (char)c;
        } else if (c < 0x20) {
            char esc[8];
            std::snprintf(esc, sizeof esc, "\\u%04x", c);
            j += esc;
        } else {
            j += (char)c;
        }
    }
    j += '"';
}

static QString plain_text(QQuickItem *it, const ClassInfo &ci)
{
    const QMetaObject *mo = it->metaObject();
    QString t = ci.text >= 0 ? mo->property(ci.text).read(it).toString() : QString();
    int fmt = ci.textFormat >= 0 ? mo->property(ci.textFormat).read(it).toInt() : 0;
    if (fmt != 0 && t.contains(QLatin1Char('<'))) {
        static const QRegularExpression br(QStringLiteral("<br\\s*/?>"), QRegularExpression::CaseInsensitiveOption);
        static const QRegularExpression tag(QStringLiteral("<[^>]*>"));
        t.replace(br, QStringLiteral("\n"));
        t.remove(tag);
        t.replace(QLatin1String("&lt;"), QLatin1String("<"));
        t.replace(QLatin1String("&gt;"), QLatin1String(">"));
        t.replace(QLatin1String("&nbsp;"), QLatin1String(" "));
        t.replace(QLatin1String("&quot;"), QLatin1String("\""));
        t.replace(QLatin1String("&amp;"), QLatin1String("&"));
    }
    return t;
}

static QString hex(const QColor &c)
{
    return QString::asprintf("#%02x%02x%02x", c.red(), c.green(), c.blue());
}

static bool rect_border(QQuickItem *it, const ClassInfo &ci, double *width, QColor *color)
{
    if (ci.border < 0) return false;
    QObject *pen = it->metaObject()->property(ci.border).read(it).value<QObject *>();
    if (!pen) return false;
    *width = pen->property("width").toDouble();
    *color = pen->property("color").value<QColor>();
    return *width > 0 && color->alpha() > 0;
}

/** Style summary in the PocketJS class vocabulary (see sim_host.c):
 *   "bg-[#rrggbb]" for a Rectangle that paints a background,
 *   "bg-gradient-to-b" / "bg-gradient-to-r" for vertical / horizontal gradients,
 *   "bevel-[#outer,#inner]" for a square (radius 0) bordered Rectangle whose
 *   direct child is a square bordered Rectangle (a 2-layer bevel frame). */
static QString style_classes(QQuickItem *it, const ClassInfo &ci)
{
    if (!ci.isRect) return QString();
    const QMetaObject *mo = it->metaObject();
    QColor c = ci.color >= 0 ? mo->property(ci.color).read(it).value<QColor>() : QColor();
    QObject *g = gradient_object(it, ci);
    QString grad;
    bool paints = c.alpha() > 0;
    if (g) {
        QQmlListReference stops(g, "stops");
        if (stops.isValid() && stops.count() > 0 && stops.at(0)) {
            c = stops.at(0)->property("color").value<QColor>();
            paints = true;
        }
        int orient = (int)read_d(g, "orientation");
        grad = orient == Qt::Horizontal ? QStringLiteral(" bg-gradient-to-r") : QStringLiteral(" bg-gradient-to-b");
    }
    double radius = ci.radius >= 0 ? mo->property(ci.radius).read(it).toDouble() : 0;
    double bw = 0;
    QColor bc;
    QString bevel;
    if (radius == 0 && rect_border(it, ci, &bw, &bc)) {
        const auto kids = it->childItems();
        for (QQuickItem *k : kids) {
            if (!k->isVisible()) continue;
            const ClassInfo kc = class_info(k);
            if (!kc.isRect) continue;
            double kr = kc.radius >= 0 ? k->metaObject()->property(kc.radius).read(k).toDouble() : 0;
            double kw = 0;
            QColor kcol;
            if (kr == 0 && rect_border(k, kc, &kw, &kcol)) {
                bevel = QStringLiteral(" bevel-[") + hex(bc) + QLatin1Char(',') + hex(kcol) + QLatin1Char(']');
                break;
            }
        }
    }
    if (!paints && bevel.isEmpty()) return QString();
    QString out = paints ? QStringLiteral("bg-[") + hex(c) + QLatin1Char(']') + grad : QString();
    out += bevel;
    return out.trimmed();
}

static int add_box(World *w, float x, float y, float bw, float bh)
{
    w->boxes.push_back(Box{x, y, bw, bh});
    return (int)w->boxes.size() - 1;
}

/** Boxes are the item's on-screen (scene) bounding rect, stored relative to
 *  the tree parent's on-screen rect, so `scale`, `rotation`, Translate/Scale
 *  transforms and Flickable content offsets all show up in getLayoutOf()
 *  exactly as painted. Children are visited in paint order (stable z sort),
 *  which is the render order a PocketJS tree exposes. */
static void dump_item(World *w, QQuickItem *it, QPointF parentOrigin)
{
    const QRectF r = it->mapRectToScene(QRectF(0, 0, it->width(), it->height()));
    int id = add_box(w, (float)(r.x() - parentOrigin.x()), (float)(r.y() - parentOrigin.y()),
                     (float)r.width(), (float)r.height());
    const ClassInfo ci = class_info(it);
    char head[48];
    if (ci.isText) {
        std::snprintf(head, sizeof head, "{\"i\":%d,\"t\":\"text\",\"x\":", id);
        jput(w->json, head);
        jtext(w->json, plain_text(it, ci));
    } else {
        std::snprintf(head, sizeof head, "{\"i\":%d,\"t\":\"view\"", id);
        jput(w->json, head);
    }
    QString cls = style_classes(it, ci);
    if (!cls.isEmpty()) {
        jput(w->json, ",\"c\":");
        jtext(w->json, cls);
    }
    jput(w->json, ",\"k\":[");
    bool any = false;
    const auto kids = QQuickItemPrivate::get(it)->paintOrderChildItems();
    for (QQuickItem *k : kids) {
        if (!k->isVisible()) continue;
        if (any) jput(w->json, ",");
        dump_item(w, k, r.topLeft());
        any = true;
    }
    jput(w->json, "]}");
}

/** Dumps the rendered UI tree. Returns NUL-terminated JSON that stays valid
 *  until the next qh_tree_json() call on this world. */
EXPORT const char *qh_tree_json(int32_t handle)
{
    World *w = world_of(handle);
    if (!w) return nullptr;
    w->json.clear();
    w->boxes.clear();
    int root = add_box(w, 0, 0, (float)w->w, (float)w->h);
    char head[48];
    std::snprintf(head, sizeof head, "{\"i\":%d,\"t\":\"view\",\"k\":[", root);
    jput(w->json, head);
    bool any = false;
    QQuickItem *content = w->view->contentItem();
    if (content) {
        const auto kids = QQuickItemPrivate::get(content)->paintOrderChildItems();
        for (QQuickItem *k : kids) {
            if (!k->isVisible()) continue;
            if (any) jput(w->json, ",");
            dump_item(w, k, QPointF(0, 0));
            any = true;
        }
    }
    jput(w->json, "]}");
    return w->json.c_str();
}

/** Writes [x, y, w, h] of node `id` relative to its tree parent. */
EXPORT int32_t qh_layout_of(int32_t handle, int32_t id, float *out)
{
    World *w = world_of(handle);
    if (!w || id < 0 || id >= (int32_t)w->boxes.size()) return 0;
    const Box &b = w->boxes[(size_t)id];
    out[0] = b.x;
    out[1] = b.y;
    out[2] = b.w;
    out[3] = b.h;
    return 1;
}

/** Returns and clears the captured Qt / QML log (errors, warnings, console.*). */
EXPORT const char *qh_take_log(void)
{
    g_log_out.swap(g_log);
    g_log.clear();
    return g_log_out.c_str();
}

EXPORT const char *qh_qt_version(void)
{
    return qVersion();
}

EXPORT const char *qh_debug(void)
{
    static std::string s;
    s = "driverRunning=" + std::to_string(g_driver && g_driver->isRunning()) + " timers=" + std::to_string(g_disp ? g_disp->timers.size() : 0);
    if (g_disp) {
        for (const VTimer &t : g_disp->timers) {
            s += " [" + std::string(t.obj ? t.obj->metaObject()->className() : "null") + " int=" + std::to_string(t.interval.count() / 1000000) + " due=" + std::to_string(t.due) + "]";
        }
    }
    s += " now=" + std::to_string(vnow());
    return s.c_str();
}
