// Authentic @rezor/web runtime (from https://rezor-web.pages.dev/)
// adapted for PocketJS native-tree via `./dom.ts` and `@pocketjs/framework/adapter`.

import { setProp } from "@pocketjs/framework/adapter";
import {
  createPocketTemplate,
  setPocketAttr,
  setPocketClass,
  setPocketStyleProp,
} from "./dom.ts";

function isEventProp(name) {
  return name.length > 2 && name[0] === "o" && name[1] === "n" && name[2] >= "A" && name[2] <= "Z";
}

function parseEventName(name) {
  let type = name.slice(2).toLowerCase();
  let capture = false;
  if (type.endsWith("capture") && type !== "gotpointercapture" && type !== "lostpointercapture") {
    type = type.slice(0, -7);
    capture = true;
  }
  if (type === "doubleclick") type = "dblclick";
  return { type, capture };
}

function uncompiledJsxError() {
  throw Error("[rezor] JSX must be compiled by @rezor/web/babel and is only allowed inside component views.");
}

export function Fragment() {
  return uncompiledJsxError();
}

const PURE_KEY = "__r_pure";
export function isPure(fn) {
  return typeof fn === "function" && fn.__r_pure === true;
}
function isUnmarkedFn(fn) {
  return typeof fn === "function" && fn.__r_pure !== true;
}
function sameValue(a, b) {
  return Object.is(a, b) || (isUnmarkedFn(a) && isUnmarkedFn(b));
}

const EMPTY_DIRTY = {};
export const SKIP = Symbol("skip");
const warnedFns = new WeakSet();

export function checkPure(fn, name) {
  if (typeof fn !== "function" || isPure(fn) || warnedFns.has(fn)) return;
  warnedFns.add(fn);
  console.error(
    `[rezor] \`${name}\` is called in a template but is not marked with pure(). Unmarked functions are never tracked, so this binding will not update when the function changes. Wrap it in render: useMemo(() => pure(fn), deps).`,
  );
}

function warnUnmarkedPropCall(fn, key, compName) {
  if (warnedFns.has(fn)) return;
  warnedFns.add(fn);
  console.error(
    `[rezor] \`props.${key}\` is called during the render of ${compName || "a component"} but is not marked with pure(). Unmarked functions passed as props never cause a re-render, so what render computes from it will go stale. Mark it where it is created: useMemo(() => pure(fn), deps).`,
  );
}

function isPlainObject(v) {
  if (typeof v !== "object" || !v) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function asSpreadObject(v) {
  if (v == null) return null;
  if (isPlainObject(v)) return v;
  console.warn("[rezor] Only plain objects can be spread; ignoring", v);
  return null;
}

function formatText(v) {
  return v == null || typeof v === "boolean" ? "" : String(v);
}

function removeRange(start, end) {
  const parent = start.parentNode;
  if (!parent) return;
  let cur = start;
  while (cur) {
    const next = cur === end ? null : cur.nextSibling;
    parent.removeChild(cur);
    cur = next;
  }
}

function moveRange(start, end, parent, anchor) {
  let cur = start;
  while (cur) {
    const next = cur === end ? null : cur.nextSibling;
    parent.insertBefore(cur, anchor);
    cur = next;
  }
}

function normalizeAttrKey(k) {
  return k === "className" ? "class" : k === "htmlFor" ? "for" : k;
}

export function set(el, key, next, prev) {
  setPocketAttr(el, key, next, prev);
}

function assignRef(r, value) {
  if (typeof r === "function") r(value);
  else if (typeof r === "object" && r) r.current = value;
}

function eventSlotKey(type, capture) {
  return capture ? `$$${type}$capture` : `$$${type}`;
}

export function on(el, type, handler, ctx, capture = false) {
  const key = eventSlotKey(type, capture);
  el[key] = handler;
  el[key + "C"] = ctx;
  if (type === "press") {
    setProp(
      el,
      "onPress",
      () => {
        const fn = el[key];
        if (fn) fn(el[key + "C"], undefined);
      },
      undefined,
    );
  }
}

function off(el, type, capture = false) {
  const key = eventSlotKey(type, capture);
  if (el[key] !== undefined) {
    el[key] = undefined;
    el[key + "C"] = undefined;
    if (type === "press") {
      setProp(el, "onPress", undefined, undefined);
    }
  }
}

function hasEvent(el, type, capture = false) {
  return el[eventSlotKey(type, capture)] !== undefined;
}

// ---------- Component Instance & Scheduling ----------

class ComponentInstance {
  constructor(def, props, depth, root) {
    this.d = def;
    this.p = props;
    this.s = {};
    this.h = [];
    this.fx = [];
    this.b = null;
    this.f = new def.F();
    this.depth = depth;
    this.root = root;
    this.dirty = false;
    this.dead = false;
  }
}

function isDead(inst) {
  return inst.dead || inst.root.dead;
}

const renderCtx = { cur: null, idx: 0 };

function isComponentDef(v) {
  return v != null && typeof v.r === "function" && typeof v.v === "object";
}

function createInstance(def, props, parentOrRoot) {
  if (!isComponentDef(def)) {
    const desc =
      typeof def === "function"
        ? def.name
          ? `\`${def.name}\``
          : "An anonymous function"
        : String(def);
    throw Error(`[rezor] ${desc} is not a component created with component(render, view).`);
  }
  return parentOrRoot instanceof ComponentInstance
    ? new ComponentInstance(def, props, parentOrRoot.depth + 1, parentOrRoot.root)
    : new ComponentInstance(def, props, 0, parentOrRoot);
}

function runRender(inst) {
  const prevCur = renderCtx.cur;
  const prevIdx = renderCtx.idx;
  renderCtx.cur = inst;
  renderCtx.idx = 0;
  try {
    const res = inst.d.r(inst.p);
    if (typeof res !== "object" || !res) {
      throw Error(
        `[rezor] render of ${inst.d.n || "a component"} must return an object, got ${res === null ? "null" : typeof res}.`,
      );
    }
    if (Object.prototype.hasOwnProperty.call(res, "props")) {
      throw Error(
        `[rezor] render of ${inst.d.n || "a component"} returned a \`props\` key. \`props\` is reserved: the view reads the current props through \`$.props\`. Rename the key.`,
      );
    }
    inst.s = res;
  } finally {
    renderCtx.cur = prevCur;
    renderCtx.idx = prevIdx;
  }
}

function makeScope(inst) {
  return { r: inst, p: null, v: undefined, i: -1, dv: false, di: false };
}

function mountInstance(inst, parent, anchor) {
  runRender(inst);
  inst.b = inst.d.v.mount(makeScope(inst), parent, anchor);
  pendingLayoutQueue.push(inst);
}

function updateInstance(inst, changedProps) {
  if (isDead(inst)) return;
  inst.dirty = false;
  const def = inst.d;
  const prevState = inst.s;
  runRender(inst);
  const flags = inst.f;
  def.F.call(flags);
  let anyDirty = false;
  if (changedProps) {
    const pk = def.pk;
    for (const k of changedProps) {
      const f = pk.get(k);
      if (f !== undefined) anyDirty = flags[f] = true;
    }
    const star = pk.get("*");
    if (star !== undefined) anyDirty = flags[star] = true;
  }
  const nextState = inst.s;
  if (nextState !== prevState) {
    const keys = def.k;
    for (let i = 0; i < keys.length; i += 2) {
      if (!sameValue(prevState[keys[i]], nextState[keys[i]])) {
        anyDirty = flags[keys[i + 1]] = true;
      }
    }
  }
  if (anyDirty) updateBlock(def.v, inst.b, flags);
  pendingLayoutQueue.push(inst);
}

const NO_ERR = Symbol();
function captureErr(box, err) {
  if (box.e === NO_ERR) box.e = err;
}

let activeErrBox = null;

function safeCall0(fn) {
  if (!activeErrBox) return fn();
  try {
    fn();
  } catch (err) {
    captureErr(activeErrBox, err);
  }
}

function safeCall1(fn, arg) {
  if (!activeErrBox) return fn(arg);
  try {
    fn(arg);
  } catch (err) {
    captureErr(activeErrBox, err);
  }
}

function withErrBox1(fn, arg) {
  if (activeErrBox) return safeCall1(fn, arg);
  const box = (activeErrBox = { e: NO_ERR });
  try {
    fn(arg);
  } catch (err) {
    captureErr(box, err);
  } finally {
    activeErrBox = null;
  }
  if (box.e !== NO_ERR) throw box.e;
}

function withErrBox0(fn) {
  if (activeErrBox) return safeCall0(fn);
  const box = (activeErrBox = { e: NO_ERR });
  try {
    fn();
  } catch (err) {
    captureErr(box, err);
  } finally {
    activeErrBox = null;
  }
  if (box.e !== NO_ERR) throw box.e;
}

function updateBlock(def, blockInst, dirty) {
  if (def.update !== null) def.update(blockInst, dirty);
}

function disposeBlock(def, blockInst) {
  if (def.dispose !== null) withErrBox1(def.dispose, blockInst);
}

function disposeInstance(inst) {
  if (inst.dead) return;
  withErrBox0(() => {
    inst.dead = true;
    inst.dirty = false;
    for (const isLayout of [true, false]) {
      for (const fx of inst.fx) {
        if (fx.layout !== isLayout || !fx.cleanup) continue;
        const cleanup = fx.cleanup;
        fx.cleanup = undefined;
        safeCall0(cleanup);
      }
    }
    if (inst.b) disposeBlock(inst.d.v, inst.b);
  });
}

function unmountRoot(root) {
  if (root.dead) return;
  root.dead = true;
  const inst = root.i;
  try {
    disposeInstance(inst);
  } finally {
    if (inst.b) {
      removeRange(inst.b.s, inst.b.e);
    } else {
      let cur = root.prev ? root.prev.nextSibling : root.parent.firstChild;
      while (cur) {
        const next = cur.nextSibling;
        root.parent.removeChild(cur);
        cur = next;
      }
    }
  }
}

function safeUnmountRoot(root) {
  try {
    unmountRoot(root);
  } catch (err) {
    console.error("[rezor] Error in a cleanup while unmounting a root after an error:", err);
  }
}

let pendingLayoutQueue = [];
let pendingRefCallbacks = [];

function queueRefCallback(fn) {
  pendingRefCallbacks.push(fn);
}

function runEffectsList(list, isLayout, run) {
  for (const inst of list) {
    for (const fx of inst.fx) {
      if (isDead(inst)) break;
      if (fx.layout !== isLayout || !fx.pending || !fx.cleanup) continue;
      const cleanup = fx.cleanup;
      fx.cleanup = undefined;
      run(cleanup);
    }
  }
  for (const inst of list) {
    for (const fx of inst.fx) {
      if (isDead(inst)) break;
      if (fx.layout === isLayout && fx.pending) {
        fx.pending = false;
        run(() => {
          const cleanup = fx.fn();
          if (typeof cleanup === "function") fx.cleanup = cleanup;
        });
      }
    }
  }
}

function hasPendingPassiveEffects(inst) {
  for (const fx of inst.fx) {
    if (!fx.layout && fx.pending) return true;
  }
  return false;
}

function flushLayoutAndRefs() {
  const box = { e: NO_ERR };
  const run = (fn) => {
    try {
      fn();
    } catch (err) {
      captureErr(box, err);
    }
  };
  while (pendingLayoutQueue.length || pendingRefCallbacks.length) {
    const refs = pendingRefCallbacks;
    pendingRefCallbacks = [];
    for (const fn of refs) run(fn);
    const list = pendingLayoutQueue;
    pendingLayoutQueue = [];
    list.sort((a, b) => b.depth - a.depth);
    runEffectsList(list, true, run);
    for (const inst of list) {
      if (!isDead(inst) && hasPendingPassiveEffects(inst)) {
        pendingPassiveQueue.push(inst);
      }
    }
  }
  if (pendingPassiveQueue.length) schedulePassiveEffects();
  if (box.e !== NO_ERR) throw box.e;
}

let pendingPassiveQueue = [];
let passiveToken = 0;
let passiveSeq = 0;
let inPassiveEffects = false;

function schedulePassiveEffects() {
  if (passiveToken) return;
  const tok = (passiveToken = ++passiveSeq);
  queueMicrotask(() => {
    if (passiveToken === tok) flushPassiveEffects();
  });
}

function flushPassiveEffects() {
  if (!pendingPassiveQueue.length || renderCtx.cur) return;
  passiveToken = 0;
  const list = pendingPassiveQueue;
  pendingPassiveQueue = [];
  list.sort((a, b) => b.depth - a.depth);
  const box = { e: NO_ERR };
  const prevInPassive = inPassiveEffects;
  inPassiveEffects = true;
  try {
    runEffectsList(list, false, (fn) => {
      try {
        fn();
      } catch (err) {
        captureErr(box, err);
      }
    });
  } finally {
    inPassiveEffects = prevInPassive;
  }
  if (box.e !== NO_ERR) throw box.e;
}

function flushPassiveSafe() {
  try {
    flushPassiveEffects();
  } catch (err) {
    queueMicrotask(() => {
      throw err;
    });
  }
}

const dirtySet = new Set();
let microtaskScheduled = false;
let flushing = false;
let passiveTriggeredDirty = false;
let consecutivePasses = 0;
const MAX_PASSES = 100;

function markDirty(inst) {
  if (isDead(inst)) return;
  inst.dirty = true;
  dirtySet.add(inst);
  if (inPassiveEffects && !flushing) passiveTriggeredDirty = true;
  if (!microtaskScheduled && !flushing) {
    microtaskScheduled = true;
    queueMicrotask(flushUpdates);
  }
}

function throwLoopError() {
  for (const inst of dirtySet) inst.dirty = false;
  dirtySet.clear();
  throw Error("[rezor] Too many consecutive updates. An effect probably sets state on every run.");
}

function flushUpdates() {
  if (renderCtx.cur) throw Error("[rezor] flushSync cannot be called during render.");
  microtaskScheduled = false;
  if (!dirtySet.size) return;
  const outer = !flushing;
  if (outer) {
    const fromPassive = passiveTriggeredDirty;
    passiveTriggeredDirty = false;
    consecutivePasses = fromPassive ? consecutivePasses + 1 : 0;
    if (consecutivePasses > MAX_PASSES) {
      consecutivePasses = 0;
      throwLoopError();
    }
  }
  flushing = true;
  const box = { e: NO_ERR };
  try {
    let iter = 0;
    while (dirtySet.size) {
      if (++iter > MAX_PASSES) throwLoopError();
      try {
        flushPassiveEffects();
      } catch (err) {
        captureErr(box, err);
      }
      const batch = [...dirtySet].sort((a, b) => a.depth - b.depth);
      for (const inst of batch) {
        dirtySet.delete(inst);
        if (inst.dirty && !isDead(inst)) {
          try {
            updateInstance(inst);
          } catch (err) {
            captureErr(box, err);
            safeUnmountRoot(inst.root);
          }
        }
      }
      try {
        flushLayoutAndRefs();
      } catch (err) {
        captureErr(box, err);
      }
    }
  } finally {
    if (outer) flushing = false;
  }
  if (box.e !== NO_ERR) throw box.e;
}

function flushAllSync() {
  if (renderCtx.cur) throw Error("[rezor] flushSync cannot be called during render.");
  const box = { e: NO_ERR };
  let iter = 0;
  do {
    if (++iter > MAX_PASSES) {
      try {
        throwLoopError();
      } catch (err) {
        captureErr(box, err);
      }
      break;
    }
    try {
      flushUpdates();
    } catch (err) {
      captureErr(box, err);
    }
    try {
      flushPassiveEffects();
    } catch (err) {
      captureErr(box, err);
    }
  } while (dirtySet.size);
  if (box.e !== NO_ERR) throw box.e;
}

// ---------- Compiler Internal Primitives ----------

export function block(mountFn, updateFn, disposeFn) {
  return { mount: mountFn, update: updateFn, dispose: disposeFn };
}

export function tpl(html, flags) {
  return createPocketTemplate(html, flags);
}

export function ph(commentNode) {
  if (commentNode && commentNode.__isTextSegment) return commentNode;
  const textNode = document.createTextNode("");
  commentNode.parentNode.replaceChild(textNode, commentNode);
  return textNode;
}

const disposePartFn = (part) => part.d();
export function d(part) {
  if (part !== null) safeCall1(disposePartFn, part);
}

export function cls(el, val) {
  setPocketClass(el, val);
}

export function sp(el, name, val) {
  setPocketStyleProp(el, name, val);
}

export function ct(el, className, active) {
  const cur = String(el.domAttrs?.class ?? "");
  const tokens = cur ? cur.split(/\s+/).filter(Boolean) : [];
  const toToggle = className.includes(" ") ? className.split(" ").filter(Boolean) : [className];
  for (const tok of toToggle) {
    const idx = tokens.indexOf(tok);
    if (active && idx < 0) tokens.push(tok);
    else if (!active && idx >= 0) tokens.splice(idx, 1);
  }
  setPocketClass(el, tokens.join(" "));
}

class AttrPart {
  constructor(el, name, getter, ctx) {
    this.el = el;
    this.n = name;
    this.g = getter;
    this.c = ctx;
    this.v = undefined;
    this.set(getter(ctx));
  }
  set(val) {
    if (Object.is(val, this.v)) return;
    const prev = this.v;
    this.v = val;
    set(this.el, this.n, val, prev);
  }
  u() {
    this.set(this.g(this.c));
  }
  d() {}
}

export function attr(el, name, getter, ctx) {
  return new AttrPart(el, name, getter, ctx);
}

export function prop(el, name, val) {
  set(el, name, val, undefined);
}

class RefPart {
  constructor(el, getter, ctx) {
    this.el = el;
    this.g = getter;
    this.c = ctx;
    this.r = undefined;
    this.attached = false;
    this.disposed = false;
    queueRefCallback(() => this.attach());
  }
  attach() {
    if (this.disposed || isDead(this.c.r)) return;
    this.r = this.g(this.c);
    this.attached = true;
    assignRef(this.r, this.el);
  }
  u() {}
  d() {
    this.disposed = true;
    if (!this.attached) return;
    const r = typeof this.r === "function" ? this.g(this.c) : this.r;
    if (typeof r === "function") r(null);
    else if (typeof r === "object" && r && r.current === this.el) assignRef(r, null);
  }
}

export function ref(el, getter, ctx) {
  return new RefPart(el, getter, ctx);
}

class PropBag {
  constructor(entries, ctx, slots, isElement) {
    this.e = entries;
    this.c = ctx;
    this.slots = slots;
    this.element = isElement;
    this.fw = null;
    this.raw = entries.map((entry) => (entry.g ? entry.g(ctx) : undefined));
    this.out = this.build();
  }
  value(idx, rawArr) {
    const entry = this.e[idx];
    return entry.s === undefined ? (entry.g ? rawArr[idx] : entry.v) : this.slots[entry.s];
  }
  build() {
    const out = {};
    const put = (k, v) => {
      if (this.element) {
        if (k !== "children" && k !== "ref" && k !== "key") {
          out[normalizeAttrKey(k)] = v;
        }
      } else {
        out[k] = isUnmarkedFn(v) ? this.forwarder(k) : v;
      }
    };
    for (let i = 0; i < this.e.length; i++) {
      const k = this.e[i].k;
      const v = this.value(i, this.raw);
      if (k !== null) {
        put(k, v);
      } else {
        const spreadObj = asSpreadObject(v);
        if (spreadObj) {
          for (const sk in spreadObj) put(sk, spreadObj[sk]);
        }
      }
    }
    return out;
  }
  read(key) {
    for (let i = this.e.length - 1; i >= 0; i--) {
      const entry = this.e[i];
      if (entry.k === key) return entry.g ? entry.g(this.c) : this.value(i, this.raw);
      if (entry.k === null) {
        const spreadObj = asSpreadObject(entry.g(this.c));
        if (spreadObj && key in spreadObj) return spreadObj[key];
      }
    }
  }
  forwarder(key) {
    let fn = this.fw?.get(key);
    if (!fn) {
      const self = this;
      const f = function (...args) {
        if (renderCtx.cur) warnUnmarkedPropCall(f, key, renderCtx.cur.d.n);
        const target = self.read(key);
        return typeof target === "function" ? target.apply(this, args) : undefined;
      };
      (this.fw ??= new Map()).set(key, (fn = f));
    }
    return fn;
  }
  update(dirty) {
    let changed = false;
    for (let i = 0; i < this.e.length; i++) {
      const g = this.e[i].g;
      if (!g) continue;
      const next = g(this.c, dirty);
      if (next !== SKIP) {
        if (!sameValue(next, this.raw[i])) changed = true;
        this.raw[i] = next;
      }
    }
    if (changed) this.out = this.build();
    return changed;
  }
}

function diffProps(prev, next) {
  let changed = null;
  for (const k in prev) {
    if (!(k in next)) (changed ??= new Set()).add(k);
  }
  for (const k in next) {
    if (!(k in prev) || !sameValue(prev[k], next[k])) (changed ??= new Set()).add(k);
  }
  return changed;
}

function spreadEventForwarder(info, ev) {
  const fn = info.m.read(info.k);
  if (typeof fn === "function") fn(ev);
}

class SpreadPart {
  constructor(el, entries, ctx) {
    this.el = el;
    this.v = {};
    this.l = new PropBag(entries, ctx, null, true);
    this.apply(this.l.out);
  }
  u(dirty) {
    if (this.l.update(dirty)) this.apply(this.l.out);
  }
  apply(next) {
    const prev = this.v;
    this.v = next;
    for (const k in prev) {
      if (!(k in next)) this.set(k, undefined, prev[k]);
    }
    for (const k in next) {
      if (!(k in prev) || !sameValue(next[k], prev[k])) {
        this.set(k, next[k], prev[k]);
      }
    }
  }
  set(k, next, prev) {
    if (isEventProp(k)) {
      const { type, capture } = parseEventName(k);
      if (typeof next === "function") {
        if (!hasEvent(this.el, type, capture)) {
          on(this.el, type, spreadEventForwarder, { m: this.l, k }, capture);
        }
      } else if (hasEvent(this.el, type, capture)) {
        off(this.el, type, capture);
      }
    } else {
      set(this.el, k, next, prev);
    }
  }
  d() {}
}

export function spread(el, entries, ctx) {
  return new SpreadPart(el, entries, ctx);
}

class SlotValue {
  constructor(def, ctx) {
    this.d = def;
    this.c = ctx;
    this.b = new Set();
  }
}

class TextSlotPart {
  constructor(textNode) {
    this.t = textNode;
    this.v = undefined;
    this.b = null;
  }
  set(val) {
    if (Object.is(val, this.v)) return;
    this.clear();
    this.v = val;
    if (val instanceof SlotValue) {
      this.t.data = "";
      this.b = val.d.mount(val.c, this.t.parentNode, this.t);
      val.b.add(this.b);
    } else {
      this.t.data = formatText(val);
    }
  }
  clear() {
    const b = this.b;
    if (!b) return;
    this.b = null;
    const slot = this.v;
    slot.b.delete(b);
    try {
      disposeBlock(slot.d, b);
    } finally {
      removeRange(b.s, b.e);
    }
  }
  u() {}
  d() {
    const b = this.b;
    if (!b) return;
    this.b = null;
    const slot = this.v;
    slot.b.delete(b);
    disposeBlock(slot.d, b);
  }
}

export function text(textNode, part, val) {
  if (part === null) {
    if (!(val instanceof SlotValue)) {
      textNode.data = formatText(val);
      return null;
    }
    part = new TextSlotPart(textNode);
  }
  part.set(val);
  return part;
}

class CondPart {
  constructor(anchor, getter, defs, ctx) {
    this.a = anchor;
    this.g = getter;
    this.defs = defs;
    this.c = ctx;
    this.k = -1;
    this.b = null;
    this.show(getter(ctx));
  }
  u(dirty) {
    const next = this.g(this.c, dirty);
    if (next === SKIP || next === this.k) {
      if (this.b) updateBlock(this.defs[this.k], this.b, dirty);
    } else {
      this.show(next);
    }
  }
  show(idx) {
    const prev = this.b;
    if (prev) {
      this.b = null;
      try {
        disposeBlock(this.defs[this.k], prev);
      } finally {
        removeRange(prev.s, prev.e);
      }
    }
    this.k = idx;
    const def = this.defs[idx];
    if (def) this.b = def.mount(this.c, this.a.parentNode, this.a);
  }
  d() {
    const b = this.b;
    this.b = null;
    if (b) disposeBlock(this.defs[this.k], b);
  }
}

export function cond(anchor, getter, defs, ctx) {
  return new CondPart(anchor, getter, defs, ctx);
}

class KeyedPart {
  constructor(anchor, getter, def, ctx) {
    this.a = anchor;
    this.g = getter;
    this.def = def;
    this.c = ctx;
    this.v = getter(ctx);
    this.b = def.mount(ctx, anchor.parentNode, anchor);
  }
  u(dirty) {
    const next = this.g(this.c, dirty);
    if (next !== SKIP && !Object.is(next, this.v)) {
      this.v = next;
      return this.remount();
    }
    if (this.b) updateBlock(this.def, this.b, dirty);
  }
  remount() {
    const prev = this.b;
    this.b = null;
    if (prev) {
      try {
        disposeBlock(this.def, prev);
      } finally {
        removeRange(prev.s, prev.e);
      }
    }
    this.b = this.def.mount(this.c, this.a.parentNode, this.a);
  }
  d() {
    const b = this.b;
    this.b = null;
    if (b) disposeBlock(this.def, b);
  }
}

export function keyed(anchor, getter, def, ctx) {
  return new KeyedPart(anchor, getter, def, ctx);
}

const EMPTY_LIST = [];

function lis(arr) {
  const tails = [];
  const prev = new Int32Array(arr.length);
  for (let i = 0; i < arr.length; i++) {
    const val = arr[i];
    if (val < 0) continue;
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (arr[tails[mid]] < val) lo = mid + 1;
      else hi = mid;
    }
    prev[i] = lo > 0 ? tails[lo - 1] : -1;
    tails[lo] = i;
  }
  const out = Array(tails.length);
  for (let i = tails.length - 1, cur = tails[i]; i >= 0; i--, cur = prev[cur]) {
    out[i] = cur;
  }
  return out;
}

function disposeRowsOnly({ def, rows }) {
  for (const r of rows) safeCall1(disposeRowOnly, { def, r });
}
function disposeRowOnly({ def, r }) {
  disposeBlock(def, r.b);
}
function disposeAndRemoveRows({ def, rows }) {
  for (const r of rows) safeCall1(disposeAndRemoveRow, { def, r });
}
function disposeAndRemoveRow({ def, r }) {
  try {
    disposeBlock(def, r.b);
  } finally {
    removeRange(r.b.s, r.b.e);
  }
}
function warnDuplicateKeys(keys) {
  const seen = new Set();
  for (const k of keys) {
    if (seen.has(k)) {
      console.warn("[rezor] A list has duplicate keys; the behavior is undefined. Duplicate key:", k);
      return;
    }
    seen.add(k);
  }
}

class ListPart {
  constructor(anchor, getter, keyFn, rowDef, optional, ctx) {
    this.a = anchor;
    this.g = getter;
    this.key = keyFn;
    this.row = rowDef;
    this.opt = optional;
    this.c = ctx;
    this.items = EMPTY_LIST;
    this.rows = [];
    this.reconcile(this.source(getter(ctx)), EMPTY_DIRTY, false);
  }
  source(v) {
    if (v != null) return v;
    if (this.opt) return EMPTY_LIST;
    throw TypeError(
      `[rezor] The source of a list is ${v}. Write \`source?.map(...)\` to render nothing when it is null.`,
    );
  }
  u(dirty, outerDirty = false) {
    const next = this.g(this.c, dirty);
    if (next !== SKIP) {
      const src = this.source(next);
      if (src !== this.items) return this.reconcile(src, dirty, outerDirty);
    }
    const upd = this.row.update;
    if (upd !== null && outerDirty) {
      for (const r of this.rows) {
        r.c.dv = false;
        r.c.di = false;
        upd(r.b, dirty);
      }
    }
  }
  keep(row, item, idx, dirty, outerDirty) {
    const scope = row.c;
    if ((scope.dv = !Object.is(scope.v, item))) scope.v = item;
    if ((scope.di = scope.i !== idx)) scope.i = idx;
    const upd = this.row.update;
    if (upd !== null && (scope.dv || scope.di || outerDirty)) upd(row.b, dirty);
    return row;
  }
  create(items, keys, idx, parent, anchor) {
    const scope = { r: this.c.r, p: this.c, v: items[idx], i: idx, dv: false, di: false };
    return { k: keys === null ? undefined : keys[idx], c: scope, b: this.row.mount(scope, parent, anchor) };
  }
  createRange(items, keys, out, start, end, anchor) {
    const parent = anchor.parentNode;
    for (let i = start; i <= end; i++) {
      out[i] = this.create(items, keys, i, parent, anchor);
    }
  }
  remove(rows) {
    if (rows.length) withErrBox1(disposeAndRemoveRows, { def: this.row, rows });
  }
  clear(parent) {
    const rows = this.rows;
    this.rows = [];
    if (!this.ownsParentOf(parent, rows)) return this.remove(rows);
    try {
      if (this.row.dispose !== null) withErrBox1(disposeRowsOnly, { def: this.row, rows });
    } finally {
      parent.textContent = "";
      parent.appendChild(this.a);
    }
  }
  ownsParentOf(parent, rows) {
    return parent.lastChild === this.a && rows.length > 0 && parent.firstChild === rows[0].b.s;
  }
  reconcile(items, dirty, outerDirty) {
    const parent = this.a.parentNode;
    const prevRows = this.rows;
    const len = items.length;
    this.items = items;
    if (len === 0) {
      if (prevRows.length) this.clear(parent);
      return;
    }
    if (this.key === null) return this.byPosition(items, dirty, outerDirty);
    const keyFn = this.key;
    const keys = Array(len);
    for (let i = 0; i < len; i++) keys[i] = keyFn(items[i]);
    warnDuplicateKeys(keys);
    const nextRows = Array(len);
    if (prevRows.length === 0) {
      this.createRange(items, keys, nextRows, 0, len - 1, this.a);
      this.rows = nextRows;
      return;
    }
    let start = 0;
    let prevEnd = prevRows.length - 1;
    let nextEnd = len - 1;
    while (start <= prevEnd && start <= nextEnd && Object.is(prevRows[start].k, keys[start])) {
      nextRows[start] = this.keep(prevRows[start], items[start], start, dirty, outerDirty);
      start++;
    }
    while (start <= prevEnd && start <= nextEnd && Object.is(prevRows[prevEnd].k, keys[nextEnd])) {
      nextRows[nextEnd] = this.keep(prevRows[prevEnd], items[nextEnd], nextEnd, dirty, outerDirty);
      prevEnd--;
      nextEnd--;
    }
    const tailAnchor = nextEnd + 1 < len ? nextRows[nextEnd + 1].b.s : this.a;
    if (start > prevEnd) {
      if (start <= nextEnd) this.createRange(items, keys, nextRows, start, nextEnd, tailAnchor);
      this.rows = nextRows;
      return;
    }
    if (start > nextEnd) {
      this.rows = nextRows;
      this.remove(prevRows.slice(start, prevEnd + 1));
      return;
    }
    const midLen = nextEnd - start + 1;
    const keyToNew = new Map();
    for (let i = start; i <= nextEnd; i++) keyToNew.set(keys[i], i);
    const oldPos = new Int32Array(midLen).fill(-1);
    const toRemove = [];
    let matched = 0;
    for (let i = start; i <= prevEnd; i++) {
      const row = prevRows[i];
      const newIdx = keyToNew.get(row.k);
      if (newIdx === undefined || oldPos[newIdx - start] !== -1) {
        toRemove.push(row);
      } else {
        oldPos[newIdx - start] = i;
        nextRows[newIdx] = row;
        matched++;
      }
    }
    if (matched === 0 && start === 0 && nextEnd === len - 1 && this.ownsParentOf(parent, prevRows)) {
      this.clear(parent);
      this.createRange(items, keys, nextRows, 0, len - 1, this.a);
      this.rows = nextRows;
      return;
    }
    this.rows = nextRows.filter((r) => r !== undefined);
    this.remove(toRemove);
    for (let i = start; i <= nextEnd; i++) {
      if (nextRows[i]) this.keep(nextRows[i], items[i], i, dirty, outerDirty);
    }
    const keepSeq = lis(oldPos);
    const insertAnchors = Array(midLen);
    let curAnchor = tailAnchor;
    let seqIdx = keepSeq.length - 1;
    for (let i = nextEnd; i >= start; i--) {
      const row = nextRows[i];
      if (row) {
        if (seqIdx >= 0 && keepSeq[seqIdx] === i - start) {
          seqIdx--;
        } else {
          moveRange(row.b.s, row.b.e, parent, curAnchor);
        }
        curAnchor = row.b.s;
      } else {
        insertAnchors[i - start] = curAnchor;
      }
    }
    for (let i = start; i <= nextEnd; i++) {
      if (nextRows[i]) continue;
      let j = i;
      while (j < nextEnd && !nextRows[j + 1]) j++;
      this.createRange(items, keys, nextRows, i, j, insertAnchors[i - start]);
      i = j;
    }
    this.rows = nextRows;
  }
  byPosition(items, dirty, outerDirty) {
    const prevRows = this.rows;
    const len = items.length;
    const common = Math.min(len, prevRows.length);
    for (let i = 0; i < common; i++) {
      this.keep(prevRows[i], items[i], i, dirty, outerDirty);
    }
    if (len < prevRows.length) {
      this.rows = prevRows.slice(0, len);
      this.remove(prevRows.slice(len));
    } else if (len > prevRows.length) {
      const nextRows = prevRows.slice();
      this.createRange(items, null, nextRows, prevRows.length, len - 1, this.a);
      this.rows = nextRows;
    }
  }
  d() {
    const rows = this.rows;
    this.rows = [];
    if (this.row.dispose !== null) withErrBox1(disposeRowsOnly, { def: this.row, rows });
  }
}

export function list(anchor, getter, keyFn, rowDef, optional, ctx) {
  return new ListPart(anchor, getter, keyFn, rowDef, optional, ctx);
}

class CompPart {
  constructor(anchor, def, propEntries, slotDefs, ctx) {
    this.a = anchor;
    this.s = slotDefs.map((sd) => new SlotValue(sd, ctx));
    this.l = new PropBag(propEntries, ctx, this.s, false);
    this.i = createInstance(def, this.l.out, ctx.r);
    mountInstance(this.i, anchor.parentNode, anchor);
  }
  u(dirty) {
    const snapshots = this.s.length ? this.s.map((slot) => [...slot.b]) : null;
    const prevProps = this.l.out;
    if (this.l.update(dirty)) {
      const changed = diffProps(prevProps, this.l.out);
      if (changed) {
        this.i.p = this.l.out;
        updateInstance(this.i, changed);
      } else {
        this.l.out = prevProps;
      }
    }
    if (snapshots) {
      for (let i = 0; i < snapshots.length; i++) {
        const slot = this.s[i];
        for (const blockInst of snapshots[i]) {
          if (slot.b.has(blockInst)) updateBlock(slot.d, blockInst, dirty);
        }
      }
    }
  }
  d() {
    disposeInstance(this.i);
  }
}

export function comp(anchor, def, propEntries, slotDefs, ctx) {
  return new CompPart(anchor, def, propEntries, slotDefs, ctx);
}

class RootPropBag {
  constructor(initialProps, ctx) {
    this.v = initialProps;
    this.l = new PropBag([{ k: null, g: () => this.v }], ctx, null, false);
  }
  get out() {
    return this.l.out;
  }
  set(nextProps) {
    this.v = nextProps;
    const prev = this.l.out;
    if (!this.l.update(EMPTY_DIRTY)) return null;
    const changed = diffProps(prev, this.l.out);
    if (!changed) this.l.out = prev;
    return changed;
  }
}

// ---------- Hooks ----------

function requireRender(hookName) {
  const cur = renderCtx.cur;
  if (!cur) throw Error(`[rezor] ${hookName} can only be called inside a component's render function.`);
  return cur;
}

function useHookSlot(hookName, init) {
  const inst = requireRender(hookName);
  const idx = renderCtx.idx++;
  if (idx < inst.h.length) return inst.h[idx];
  const slot = init();
  inst.h.push(slot);
  return slot;
}

function depsChanged(prev, next) {
  if (!prev || !next || prev.length !== next.length) return true;
  for (let i = 0; i < next.length; i++) {
    if (!Object.is(prev[i], next[i])) return true;
  }
  return false;
}

function assertNotInRender() {
  if (renderCtx.cur) {
    throw Error("[rezor] Updating state during render is not supported. Move the update into an event handler or an effect.");
  }
}

export function useState(initial) {
  const inst = renderCtx.cur;
  const cell = useHookSlot("useState", () => {
    const c = {
      v: typeof initial === "function" ? initial() : initial,
      set: (next) => {
        assertNotInRender();
        if (isDead(inst)) return;
        const val = typeof next === "function" ? next(c.v) : next;
        if (!Object.is(val, c.v)) {
          c.v = val;
          markDirty(inst);
        }
      },
    };
    return c;
  });
  return [cell.v, cell.set];
}

export function useReducer(reducer, initialArg, init) {
  const inst = renderCtx.cur;
  const cell = useHookSlot("useReducer", () => {
    const c = {
      v: init ? init(initialArg) : initialArg,
      r: reducer,
      dispatch: (action) => {
        assertNotInRender();
        if (isDead(inst)) return;
        const next = c.r(c.v, action);
        if (!Object.is(next, c.v)) {
          c.v = next;
          markDirty(inst);
        }
      },
    };
    return c;
  });
  cell.r = reducer;
  return [cell.v, cell.dispatch];
}

export function useRef(initial) {
  return useHookSlot("useRef", () => ({ current: initial }));
}

export function useMemo(factory, deps) {
  let created = false;
  const cell = useHookSlot("useMemo", () => {
    created = true;
    return { v: factory(), deps };
  });
  if (!created && depsChanged(cell.deps, deps)) {
    cell.v = factory();
    cell.deps = deps;
  }
  return cell.v;
}

export function useCallback(fn, deps) {
  return useMemo(() => fn, deps);
}

function registerEffect(hookName, fn, deps, isLayout) {
  const inst = renderCtx.cur;
  let created = false;
  const fx = useHookSlot(hookName, () => {
    created = true;
    const entry = { fn, deps, cleanup: undefined, pending: true, layout: isLayout };
    inst.fx.push(entry);
    return entry;
  });
  if (!created && depsChanged(fx.deps, deps)) {
    fx.fn = fn;
    fx.deps = deps;
    fx.pending = true;
  }
}

export function useEffect(fn, deps) {
  registerEffect("useEffect", fn, deps, false);
}

export function useLayoutEffect(fn, deps) {
  registerEffect("useLayoutEffect", fn, deps, true);
}

export function useEffectEvent(fn) {
  if (!renderCtx.cur) {
    console.warn("[rezor] useEffectEvent was called outside render; returning the callback unchanged.");
    return fn;
  }
  const cell = useHookSlot("useEffectEvent", () => ({ fn }));
  cell.fn = fn;
  return function (...args) {
    return cell.fn.apply(this, args);
  };
}

// ---------- Public Entry Points ----------

export function component() {
  throw Error("[rezor] component() was not compiled. Add @rezor/web/vite (or @rezor/web/babel) to your build.");
}

export function pure(fn) {
  if (isPure(fn)) return fn;
  const wrapped = function (...args) {
    return fn.apply(this, args);
  };
  Object.defineProperty(wrapped, PURE_KEY, { value: true });
  return wrapped;
}

export function mount(def, container, props) {
  flushPassiveSafe();
  const root = { i: null, dead: false, parent: container, prev: container.lastChild };
  const inst = createInstance(def, {}, root);
  root.i = inst;
  const propBag = new RootPropBag(props, makeScope(inst));
  inst.p = propBag.out;
  try {
    mountInstance(inst, container, null);
    flushLayoutAndRefs();
  } catch (err) {
    safeUnmountRoot(root);
    throw err;
  }
  return {
    update(nextProps) {
      if (root.dead) return;
      flushPassiveSafe();
      const changed = propBag.set(nextProps);
      if (changed) {
        inst.p = propBag.out;
        try {
          updateInstance(inst, changed);
        } catch (err) {
          safeUnmountRoot(root);
          throw err;
        }
        flushLayoutAndRefs();
      }
    },
    unmount() {
      if (root.dead) return;
      flushPassiveSafe();
      unmountRoot(root);
    },
  };
}

export function flushSync(fn) {
  const res = fn ? fn() : undefined;
  flushAllSync();
  return res;
}

export function defineComponent(renderFn, blockDef, name, stateKeys, propKeys, FlagsCtor) {
  if (typeof renderFn !== "function") {
    throw Error("[rezor] component(render, view): render must be a function.");
  }
  const pk = new Map();
  for (let i = 0; i < propKeys.length; i += 2) {
    pk.set(propKeys[i], propKeys[i + 1]);
  }
  return { r: renderFn, v: blockDef, n: name || renderFn.name, k: stateKeys, pk, F: FlagsCtor };
}
