// Public PocketJS runtime bindings for Vue Vapor apps.
// Built on `@pocketjs/framework/adapter` and Vue 3.6 Vapor mode.

import {
  createVaporApp,
  defineVaporComponent,
  insert as vaporInsert,
  onScopeDispose,
  watchEffect,
  type VaporComponent,
} from "vue";
import {
  after,
  animate,
  attachGesture,
  BTN,
  cancelAnim,
  createCommentNode,
  createElement,
  createJumpBatch,
  createScrollerWith,
  createTextNode,
  ENUMS,
  hostViewport,
  jump,
  mountAdapter,
  onAdapterFrame,
  PROP,
  pushTouchBlock,
  reportAppAction,
  SCREEN_H,
  SCREEN_W,
  setProp,
  setTextContent,
  spring,
  virtualFrame,
  virtualNow,
  type AdapterMountOptions,
  type AnimateOptions,
  type EasingName,
  type GestureContact,
  type GestureHandle,
  type GestureOptions,
  type GesturePhase,
  type GesturePinch,
  type GestureRegion,
  type HostProps,
  type NodeMirror,
  type Scroller,
  type ScrollerOptions,
  type ScrollerState,
} from "@pocketjs/framework/adapter";
import { installVueVaporDom } from "./dom.ts";
import { flushVueUpdates } from "./flush.ts";

installVueVaporDom();

type StyleObject = Record<string, number | string>;
type NodeRef = ((node: NodeMirror | null) => void) | { current: NodeMirror | null } | undefined;
type SlotFn = (...args: unknown[]) => unknown;
type SlotBag = Record<string, SlotFn | undefined> | SlotFn | undefined;
type VaporCtx = { slots: SlotBag; attrs: Record<string, unknown> };
type VaporSetup<P extends object> = (props: P, ctx: VaporCtx) => unknown;

const NO_FALLTHROUGH = { inheritAttrs: false } as const;
const definePocketVueComponent = defineVaporComponent as unknown as <P extends object>(
  setup: VaporSetup<P>,
  extraOptions?: typeof NO_FALLTHROUGH,
) => (props: P) => any;
const insertVaporBlock = vaporInsert as unknown as (
  block: unknown,
  parent: NodeMirror,
  anchor?: NodeMirror | null,
) => void;
const createPocketVueApp = createVaporApp as unknown as (component: VaporComponent) => {
  mount(root: NodeMirror): void;
  unmount(): void;
};

export interface ViewProps {
  class?: string | (() => string);
  className?: string | (() => string);
  style?: StyleObject | (() => StyleObject);
  onPress?: () => void;
  focusable?: boolean;
  debugName?: string;
  nodeRef?: NodeRef;
  key?: string | number;
  children?: any;
}

export interface TextProps {
  class?: string | (() => string);
  className?: string | (() => string);
  style?: StyleObject | (() => StyleObject);
  debugName?: string;
  nodeRef?: NodeRef;
  key?: string | number;
  children?: any;
}

export interface ImageProps {
  class?: string | (() => string);
  className?: string | (() => string);
  src?: string;
  style?: StyleObject | (() => StyleObject);
  debugName?: string;
  nodeRef?: NodeRef;
  key?: string | number;
}

function valueOf<T>(value: T): T {
  return typeof value === "function" ? (value as () => T)() : value;
}

function callbackOf<T extends (...args: any[]) => unknown>(value: unknown): T | undefined {
  if (typeof value !== "function") return undefined;
  return ((...args: unknown[]) => {
    const resolved = (value as (...innerArgs: unknown[]) => unknown)(...args);
    return typeof resolved === "function"
      ? (resolved as (...innerArgs: unknown[]) => unknown)(...args)
      : resolved;
  }) as T;
}

function assignRef(refValue: unknown, node: NodeMirror | null): void {
  const ref = refValue as NodeRef;
  if (!ref) return;
  if (typeof ref === "function") {
    const resolved = (ref as (node: NodeMirror | null) => unknown)(node);
    if (typeof resolved === "function") resolved(node);
  } else {
    ref.current = node;
  }
}

function withNativeTextDocument<T>(fn: () => T): T {
  const g = globalThis as { __pocketDocument?: unknown; document?: unknown };
  const doc = (g.__pocketDocument ?? g.document) as
    | {
        createTextNode?: (value?: string) => unknown;
        createComment?: (value?: string) => unknown;
      }
    | undefined;
  if (!doc) return fn();
  const prevCreateTextNode = doc.createTextNode;
  const prevCreateComment = doc.createComment;
  try {
    doc.createTextNode = (value = "") => createTextNode(String(value));
    doc.createComment = (value = "") => createCommentNode(String(value));
    return fn();
  } finally {
    if (prevCreateTextNode) doc.createTextNode = prevCreateTextNode;
    else delete doc.createTextNode;
    if (prevCreateComment) doc.createComment = prevCreateComment;
    else delete doc.createComment;
  }
}

function slotDefault(slots: SlotBag, ...args: unknown[]): unknown {
  return withNativeTextDocument(() => {
    if (typeof slots === "function") return slots(...args);
    return slots?.default?.(...args);
  });
}

function normalizeVaporBlock(block: unknown): unknown | null {
  while (typeof block === "function" && block.length === 0) {
    block = withNativeTextDocument(() => (block as () => unknown)());
  }
  if (block == null || typeof block === "boolean") return null;
  if (!Array.isArray(block)) return block;
  const out: unknown[] = [];
  for (const child of block) {
    const normalized = normalizeVaporBlock(child);
    if (Array.isArray(normalized)) out.push(...normalized);
    else if (normalized != null) out.push(normalized);
  }
  return out.length > 0 ? out : null;
}

function normalizeClassValue(value: unknown): unknown {
  const resolved = valueOf(value);
  if (resolved && typeof resolved === "object" && !Array.isArray(resolved)) {
    return Object.entries(resolved)
      .filter(([, active]) => !!valueOf(active))
      .map(([name]) => name)
      .join(" ");
  }
  if (!Array.isArray(resolved)) return resolved;
  const parts = resolved
    .map((part) => normalizeClassValue(part))
    .filter((part): part is string => typeof part === "string" && part.length > 0);
  return parts.join(" ");
}

function normalizeStyleValue(value: unknown): unknown {
  const resolved = valueOf(value);
  if (!Array.isArray(resolved)) return resolved;
  const out: StyleObject = {};
  for (const part of resolved) {
    const normalized = normalizeStyleValue(part);
    if (normalized && typeof normalized === "object" && !Array.isArray(normalized)) {
      Object.assign(out, normalized);
    }
  }
  return out;
}

function cleanProps(props: Record<string, unknown>, omit: Set<string>): HostProps {
  const out: HostProps = {};
  for (const rawKey of Object.keys(props)) {
    const key =
      rawKey === "debug-name" ? "debugName" : rawKey === "node-ref" ? "nodeRef" : rawKey;
    if (omit.has(rawKey) || omit.has(key)) continue;
    const rawValue = props[rawKey];
    if (key === "class" || key === "className") out[key] = normalizeClassValue(rawValue);
    else if (key === "style") out[key] = normalizeStyleValue(rawValue);
    else if (key === "onPress" || key === "on:press") out[key] = callbackOf<() => void>(rawValue);
    else if (key === "focusable") {
      const resolved = valueOf(rawValue);
      out[key] = resolved === "" ? true : resolved;
    } else out[key] = valueOf(rawValue);
  }
  if (out.class == null && out.className != null) out.class = out.className;
  delete out.className;
  return out;
}

function createPrimitiveNode(
  tag: "view" | "text" | "image",
  rawProps: Record<string, unknown>,
  slots: SlotBag,
): NodeMirror {
  const node = createElement(tag);
  const block = normalizeVaporBlock(slotDefault(slots));
  if (block) insertVaporBlock(block, node);
  const omit = new Set(["children", "key", "ref", "nodeRef", "node-ref"]);
  let prev: HostProps = {};
  watchEffect(() => {
    const next = cleanProps(rawProps, omit);
    for (const key of Object.keys(next)) setProp(node, key, next[key], prev[key]);
    for (const key of Object.keys(prev)) {
      if (!(key in next)) setProp(node, key, undefined, prev[key]);
    }
    prev = next;
    assignRef(rawProps.nodeRef ?? rawProps["node-ref"] ?? rawProps.ref, node);
  });
  return node;
}

function primitive<P extends object>(tag: "view" | "text" | "image") {
  return definePocketVueComponent(
    (_props: P, { attrs, slots }: VaporCtx) => createPrimitiveNode(tag, attrs, slots),
    NO_FALLTHROUGH,
  );
}

export const View = primitive<ViewProps>("view");
export const Text = primitive<TextProps>("text");
export const Image = primitive<ImageProps>("image");

export type VaporRenderRoot = (() => unknown) | VaporComponent;

export function mount(code: VaporRenderRoot, opts: AdapterMountOptions = {}): () => void {
  installVueVaporDom();
  return mountAdapter(
    (appRoot) => {
      const component = (
        typeof code === "function" ? { setup: code as () => unknown } : code
      ) as VaporComponent;
      const app = createPocketVueApp(component);
      app.mount(appRoot as never);
      flushVueUpdates();
      return () => {
        app.unmount();
      };
    },
    {
      ...opts,
      framework: "Vue Vapor",
      flush(run) {
        run();
        flushVueUpdates();
      },
    },
  );
}

/** Register a per-frame callback; auto-disposes when called inside a Vue effect scope. */
export function onFrame(cb: (buttons: number) => void): () => void {
  const dispose = onAdapterFrame(cb);
  onScopeDispose(dispose, true);
  return dispose;
}

/** Attach a PocketJS gesture recognizer; auto-disposes when called inside a Vue effect scope. */
export function createGesture(opts: GestureOptions): GestureHandle {
  const handle = attachGesture(opts);
  onScopeDispose(() => handle.dispose(), true);
  return handle;
}

/** Create a PocketJS kinetic scroller. */
export function createScroller(opts: ScrollerOptions): Scroller {
  return createScrollerWith((initial) => {
    let value = initial;
    return [() => value, (next) => { value = next; }] as const;
  }, opts);
}

export {
  after,
  animate,
  attachGesture,
  BTN,
  cancelAnim,
  createJumpBatch,
  ENUMS,
  hostViewport,
  jump,
  PROP,
  pushTouchBlock,
  reportAppAction,
  SCREEN_H,
  SCREEN_W,
  setTextContent,
  spring,
  virtualFrame,
  virtualNow,
  type AnimateOptions,
  type EasingName,
  type GestureContact,
  type GestureHandle,
  type GestureOptions,
  type GesturePhase,
  type GesturePinch,
  type GestureRegion,
  type NodeMirror,
  type Scroller,
  type ScrollerOptions,
  type ScrollerState,
};
