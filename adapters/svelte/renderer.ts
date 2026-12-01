// Official Svelte 5 custom renderer (`svelte/renderer`) over PocketJS's
// native tree (`@pocketjs/framework/native-tree`).
//
// Svelte components compiled with `customRenderer` target this module directly,
// rendering `<view>`, `<text>`, `<image>` (or `<View>`, `<Text>`, `<Image>`)
// straight into PocketJS's Rust-backed NodeMirror arena with zero DOM.

import { createRenderer } from "svelte/renderer";
import {
  createCommentNode,
  createElement as createNativeElement,
  createTextNode,
  getFirstChild as nativeGetFirstChild,
  getNextSibling as nativeGetNextSibling,
  getParentNode as nativeGetParentNode,
  insertNode,
  isTextNode,
  removeNode,
  replaceText,
  setProp,
  type NodeMirror,
} from "@pocketjs/framework/native-tree";
import { registerPress } from "@pocketjs/framework/adapter";

export interface PocketFragment {
  readonly __pocketFragment: true;
  children: PocketNode[];
}

export type PocketNode = NodeMirror | PocketFragment;

/** Track parent fragment for nodes still buffered inside a PocketFragment before mount. */
const fragParent = new WeakMap<PocketNode, PocketFragment>();

function isFragment(node: PocketNode | null | undefined): node is PocketFragment {
  return node != null && (node as PocketFragment).__pocketFragment === true;
}

function detachFromFragment(node: PocketNode): void {
  const frag = fragParent.get(node);
  if (!frag) return;
  const idx = frag.children.indexOf(node);
  if (idx >= 0) frag.children.splice(idx, 1);
  fragParent.delete(node);
}

function normalizeTag(name: string): string {
  const lower = name.toLowerCase();
  if (lower === "view" || lower === "div" || lower === "section" || lower === "main") return "view";
  if (lower === "text" || lower === "span" || lower === "p") return "text";
  if (lower === "image" || lower === "img" || lower === "sprite") return "image";
  return lower;
}

function removeFromParent(node: NodeMirror): void {
  detachFromFragment(node);
  const parent = node.parent;
  if (parent) removeNode(parent, node);
}

const renderer = createRenderer<{
  fragment: PocketFragment;
  element: NodeMirror;
  text: NodeMirror;
  comment: NodeMirror;
}>({
  createFragment() {
    return { __pocketFragment: true, children: [] };
  },

  createElement(name) {
    return createNativeElement(normalizeTag(name));
  },

  createText(data) {
    return createTextNode(data);
  },

  createComment(data) {
    return createCommentNode(data);
  },

  getNodeType(node) {
    if (isFragment(node)) return "fragment";
    if (node.domNodeType === 8) return "comment";
    if (isTextNode(node) && node.domNodeType === 3) return "text";
    return "element";
  },

  getText(node) {
    if (!node || isFragment(node)) return "";
    if (node.domNodeType === 8) return node.domData ?? "";
    return node.text ?? "";
  },

  getAttribute(element, name) {
    const val = element.domAttrs?.[name];
    return val == null ? null : String(val);
  },

  setAttribute(element, key, value) {
    if (key === "nodeRef" || key === "ref") {
      if (typeof value === "function") {
        (value as (n: NodeMirror | null) => void)(element);
      }
      return;
    }
    if (key === "onpress" || key === "onPress") {
      registerPress(element, typeof value === "function" ? (value as () => void) : undefined);
      return;
    }
    if (key === "className") key = "class";
    if (key === "class" || key === "style" || key === "src" || key === "sprite" || key === "frameStep" || key === "focusable" || key === "debugName") {
      setProp(element, key, value, element.domAttrs?.[key]);
      return;
    }
    // Store arbitrary non-native attributes (e.g. data-*) harmlessly on domAttrs.
    element.domAttrs ??= {};
    if (value == null) delete element.domAttrs[key];
    else element.domAttrs[key] = value;
  },

  removeAttribute(element, name) {
    if (name === "className") name = "class";
    if (name === "class" || name === "style" || name === "src" || name === "sprite" || name === "frameStep" || name === "focusable" || name === "debugName") {
      setProp(element, name, undefined, element.domAttrs?.[name]);
      return;
    }
    if (element.domAttrs) delete element.domAttrs[name];
  },

  hasAttribute(element, name) {
    return element.domAttrs?.[name] != null;
  },

  setText(node, text) {
    replaceText(node, text);
  },

  getFirstChild(parent) {
    if (!parent) return null;
    if (isFragment(parent)) return parent.children[0] ?? null;
    return nativeGetFirstChild(parent) ?? null;
  },

  getLastChild(parent) {
    if (!parent) return null;
    if (isFragment(parent)) return parent.children[parent.children.length - 1] ?? null;
    return parent.children[parent.children.length - 1] ?? null;
  },

  getNextSibling(node) {
    if (!node) return null;
    const frag = fragParent.get(node);
    if (frag) {
      const idx = frag.children.indexOf(node);
      return idx >= 0 ? (frag.children[idx + 1] ?? null) : null;
    }
    if (isFragment(node)) return null;
    return nativeGetNextSibling(node) ?? null;
  },

  insert(parent, node, anchor) {
    if (!parent || !node) return;
    if (isFragment(parent)) {
      const list = isFragment(node) ? node.children.splice(0) : [node];
      for (const child of list) {
        detachFromFragment(child);
        if (!isFragment(child) && child.parent) removeNode(child.parent, child);
        fragParent.set(child, parent);
      }
      if (anchor) {
        const idx = parent.children.indexOf(anchor);
        if (idx >= 0) parent.children.splice(idx, 0, ...list);
        else parent.children.push(...list);
      } else {
        parent.children.push(...list);
      }
      return;
    }

    if (isFragment(node)) {
      const items = node.children.splice(0);
      for (const child of items) {
        fragParent.delete(child);
        if (isFragment(child)) {
          renderer.insert(parent, child, anchor);
        } else {
          insertNode(parent, child, anchor);
        }
      }
      return;
    }

    detachFromFragment(node);
    insertNode(parent, node, anchor);
  },

  remove(node) {
    if (!node) return;
    if (isFragment(node)) {
      detachFromFragment(node);
      for (const child of node.children.splice(0)) {
        fragParent.delete(child);
        if (!isFragment(child)) removeFromParent(child);
      }
      return;
    }
    removeFromParent(node);
  },

  getParent(node) {
    if (!node) return null;
    const frag = fragParent.get(node);
    if (frag) return frag;
    if (isFragment(node)) return null;
    return nativeGetParentNode(node) ?? null;
  },

  addEventListener(target, type, handler) {
    if (type === "press" || type === "click") {
      registerPress(target, handler as () => void);
    }
  },

  removeEventListener(target, type) {
    if (type === "press" || type === "click") {
      registerPress(target, undefined);
    }
  },
});

export default renderer;
