// Real React 19 custom host renderer (`react-reconciler`) directly targeting
// PocketJS's native tree (`@pocketjs/framework/native-tree`), with zero DOM.

import Reconciler from "react-reconciler";
import { DiscreteEventPriority } from "react-reconciler/constants";
import {
  applyProps,
  createElement,
  createTextNode,
  insertNode,
  removeNode,
  replaceText,
  setProp,
  type HostProps,
  type NodeMirror,
} from "@pocketjs/framework/adapter";

function normalizeProps(raw: Record<string, unknown>): HostProps {
  const out: HostProps = {};
  for (const key of Object.keys(raw)) {
    if (key === "children" || key === "key" || key === "ref") continue;
    const val = raw[key];
    if (val === undefined) continue;
    if (key === "nodeRef") continue;
    if (key === "className") {
      if (out.class === undefined) out.class = val;
    } else {
      out[key] = val;
    }
  }
  return out;
}

const nodeRefMap = new WeakMap<NodeMirror, ((node: NodeMirror | null) => void) | undefined>();

function syncNodeRef(node: NodeMirror, nextRef: unknown): void {
  const fn = typeof nextRef === "function" ? (nextRef as (n: NodeMirror | null) => void) : undefined;
  const prev = nodeRefMap.get(node);
  if (prev !== fn) {
    if (prev) prev(null);
    nodeRefMap.set(node, fn);
    if (fn) fn(node);
  }
}

const hostConfig: Record<string, any> = {
  supportsMutation: true,
  supportsPersistence: false,
  supportsHydration: false,
  isPrimaryRenderer: true,
  warnsIfNotActing: false,

  createInstance(type: string, props: Record<string, unknown>) {
    const tag = type.toLowerCase();
    const node = createElement(tag);
    applyProps(node, normalizeProps(props));
    if (typeof props.nodeRef === "function") {
      syncNodeRef(node, props.nodeRef);
    }
    return node;
  },

  createTextInstance(text: string) {
    return createTextNode(text);
  },

  appendInitialChild(parent: NodeMirror, child: NodeMirror) {
    insertNode(parent, child);
  },

  appendChild(parent: NodeMirror, child: NodeMirror) {
    insertNode(parent, child);
  },

  appendChildToContainer(container: NodeMirror, child: NodeMirror) {
    insertNode(container, child);
  },

  insertBefore(parent: NodeMirror, child: NodeMirror, beforeChild: NodeMirror) {
    insertNode(parent, child, beforeChild);
  },

  insertInContainerBefore(container: NodeMirror, child: NodeMirror, beforeChild: NodeMirror) {
    insertNode(container, child, beforeChild);
  },

  removeChild(parent: NodeMirror, child: NodeMirror) {
    syncNodeRef(child, undefined);
    removeNode(parent, child);
  },

  removeChildFromContainer(container: NodeMirror, child: NodeMirror) {
    syncNodeRef(child, undefined);
    removeNode(container, child);
  },

  commitUpdate(
    instance: NodeMirror,
    _type: string,
    oldProps: Record<string, unknown>,
    newProps: Record<string, unknown>,
  ) {
    applyProps(instance, normalizeProps(newProps), normalizeProps(oldProps));
    if (oldProps.nodeRef !== newProps.nodeRef) {
      syncNodeRef(instance, newProps.nodeRef);
    }
  },

  commitTextUpdate(textInstance: NodeMirror, _oldText: string, newText: string) {
    replaceText(textInstance, newText);
  },

  resetTextContent(instance: NodeMirror) {
    for (const child of [...instance.children]) removeNode(instance, child);
  },

  hideInstance(instance: NodeMirror) {
    setProp(instance, "style", { opacity: 0 }, undefined);
  },

  hideTextInstance(textInstance: NodeMirror) {
    replaceText(textInstance, "");
  },

  unhideInstance(instance: NodeMirror, props: Record<string, unknown>) {
    const style = (props.style as Record<string, number | string> | undefined) ?? {};
    setProp(instance, "style", { opacity: style.opacity ?? 1 }, undefined);
  },

  unhideTextInstance(textInstance: NodeMirror, text: string) {
    replaceText(textInstance, text);
  },

  clearContainer(container: NodeMirror) {
    for (const child of [...container.children]) {
      syncNodeRef(child, undefined);
      removeNode(container, child);
    }
  },

  finalizeInitialChildren() {
    return false;
  },

  prepareForCommit() {
    return null;
  },

  resetAfterCommit() {},

  getRootHostContext() {
    return {};
  },

  getChildHostContext(parentContext: unknown) {
    return parentContext;
  },

  getPublicInstance(instance: NodeMirror) {
    return instance;
  },

  shouldSetTextContent() {
    return false;
  },

  preparePortalMount() {},
  scheduleTimeout:
    typeof setTimeout === "function"
      ? setTimeout
      : ((fn: () => void) => {
          Promise.resolve().then(fn);
          return -1;
        }),
  cancelTimeout: typeof clearTimeout === "function" ? clearTimeout : (() => {}),
  noTimeout: -1,

  getInstanceFromNode() {
    return null;
  },
  beforeActiveInstanceBlur() {},
  afterActiveInstanceBlur() {},
  prepareScopeUpdate() {},
  getInstanceFromScope() {
    return null;
  },
  detachDeletedInstance(node: NodeMirror) {
    syncNodeRef(node, undefined);
  },

  // React 19 reconciler priority & transition hooks:
  // PocketJS drives a deterministic synchronous 60Hz frame loop (no browser
  // MessageChannel Scheduler), so keep all updates — including setState()
  // triggered inside useEffect() — on DiscreteEventPriority (SyncLane).
  setCurrentUpdatePriority(_newPriority: number) {},
  getCurrentUpdatePriority() {
    return DiscreteEventPriority;
  },
  resolveUpdatePriority() {
    return DiscreteEventPriority;
  },
  maySuspendCommit() {
    return false;
  },
  preloadInstance() {
    return true;
  },
  startSuspendingCommit() {},
  suspendInstance() {},
  waitForCommitToBeReady() {
    return null;
  },
  NotPendingTransition: null,
  HostTransitionContext: {
    $$typeof: Symbol.for("react.context"),
    _currentValue: null,
    _currentValue2: null,
    _threadCount: 0,
    Provider: null,
    Consumer: null,
  },
  resetFormInstance() {},
  requestPostPaintCallback(cb: (time: number) => void) {
    cb(0);
  },
  shouldAttemptEagerTransition() {
    return false;
  },
  trackSchedulerEvent() {},
  resolveEventType() {
    return null;
  },
  resolveEventTimeStamp() {
    return -1.1;
  },
};

export const pocketReconciler = Reconciler(hostConfig as any);
