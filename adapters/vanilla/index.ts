// Zero-framework Vanilla TS/JS adapter over PocketJS's native tree
// (`@pocketjs/framework/adapter` + `@pocketjs/framework/native-tree`).
//
// Serves as the control baseline to measure the net authoring lift (or tax)
// introduced by each UI framework.

import {
  after,
  animate,
  applyProps,
  attachGesture,
  BTN,
  cancelAnim,
  clearContainer,
  createElement,
  createJumpBatch,
  createScrollerWith,
  createTextNode,
  ENUMS,
  hostViewport,
  insertNode,
  jump,
  mountAdapter,
  onAdapterFrame,
  PROP,
  pushTouchBlock,
  registerPress,
  removeNode,
  replaceText,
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

export type VanillaChild = NodeMirror | string | number | null | undefined | false;

export interface VanillaProps extends HostProps {
  class?: string;
  style?: Record<string, number | string>;
  onPress?: () => void;
  focusable?: boolean;
  debugName?: string;
  src?: string;
  nodeRef?: (node: NodeMirror) => void;
}

/** Create a native PocketJS element (`view` | `text` | `image`) with props and children. */
export function el(
  tag: "view" | "text" | "image",
  props?: VanillaProps | null,
  ...children: VanillaChild[]
): NodeMirror {
  const node = createElement(tag);
  if (props) {
    const { nodeRef, ...rest } = props;
    applyProps(node, rest);
    if (nodeRef) nodeRef(node);
  }
  for (const child of children) {
    if (child == null || child === false) continue;
    if (typeof child === "string" || typeof child === "number") {
      insertNode(node, createTextNode(String(child)));
    } else {
      insertNode(node, child);
    }
  }
  return node;
}

/** Create a native text node. */
export function text(value: string | number): NodeMirror {
  return createTextNode(String(value));
}

/** Replace children of `parent` with `children` cleanly. */
export function setChildren(parent: NodeMirror, children: readonly VanillaChild[]): void {
  clearContainer(parent);
  for (const child of children) {
    if (child == null || child === false) continue;
    if (typeof child === "string" || typeof child === "number") {
      insertNode(parent, createTextNode(String(child)));
    } else {
      insertNode(parent, child);
    }
  }
}

export function mount(
  setup: (root: NodeMirror) => (() => void) | void,
  opts: AdapterMountOptions = {},
): () => void {
  return mountAdapter(setup, { ...opts, framework: "Vanilla" });
}

export function onFrame(cb: (buttons: number) => void): () => void {
  return onAdapterFrame(cb);
}

export function createGesture(opts: GestureOptions): GestureHandle {
  return attachGesture(opts);
}

export function createScroller(opts: ScrollerOptions): Scroller {
  return createScrollerWith((initial) => {
    let value = initial;
    return [() => value, (next) => { value = next; }] as const;
  }, opts);
}

export {
  after,
  animate,
  applyProps,
  attachGesture,
  BTN,
  cancelAnim,
  clearContainer,
  createElement,
  createJumpBatch,
  createTextNode,
  ENUMS,
  hostViewport,
  insertNode,
  jump,
  PROP,
  pushTouchBlock,
  registerPress,
  removeNode,
  replaceText,
  reportAppAction,
  SCREEN_H,
  SCREEN_W,
  setProp,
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
  type HostProps,
  type NodeMirror,
  type Scroller,
  type ScrollerOptions,
  type ScrollerState,
};
