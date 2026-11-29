// Real Angular 22 custom Renderer2 / RendererFactory2 directly targeting
// PocketJS's native tree (`@pocketjs/framework/native-tree`), with zero DOM.

import {
  DOCUMENT,
  Injectable,
  Renderer2,
  RendererFactory2,
  type RendererType2,
  Sanitizer,
  type SecurityContext,
} from "@angular/core";
import {
  createCommentNode,
  createElement,
  createTextNode,
  getNextSibling,
  getParentNode,
  insertNode,
  registerPress,
  removeNode,
  replaceText,
  setProp,
  type NodeMirror,
} from "@pocketjs/framework/adapter";

function normalizeTag(name: string): string {
  const lower = name.toLowerCase();
  if (lower === "view" || lower === "p-view" || lower === "div" || lower === "section" || lower === "app-root") {
    return "view";
  }
  if (lower === "text" || lower === "p-text" || lower === "span" || lower === "p") {
    return "text";
  }
  if (lower === "image" || lower === "p-image" || lower === "img") {
    return "image";
  }
  return "view";
}

export class PocketRenderer2 extends Renderer2 {
  override readonly data: Record<string, any> = Object.create(null);

  override destroy(): void {}

  override createElement(name: string): NodeMirror {
    return createElement(normalizeTag(name));
  }

  override createComment(value: string): NodeMirror {
    return createCommentNode(value);
  }

  override createText(value: string): NodeMirror {
    return createTextNode(value);
  }

  override appendChild(parent: NodeMirror | null, newChild: NodeMirror | null): void {
    if (!parent || !newChild) return;
    insertNode(parent, newChild);
  }

  override insertBefore(
    parent: NodeMirror | null,
    newChild: NodeMirror | null,
    refChild: NodeMirror | null,
  ): void {
    if (!parent || !newChild) return;
    insertNode(parent, newChild, refChild ?? null);
  }

  override removeChild(parent: NodeMirror | null, oldChild: NodeMirror | null): void {
    if (!oldChild) return;
    const p = parent ?? oldChild.parent;
    if (p) removeNode(p, oldChild);
  }

  override selectRootElement(selectorOrElement: any): NodeMirror {
    if (typeof selectorOrElement === "string") {
      return activeHostRoot!;
    }
    return selectorOrElement as NodeMirror;
  }

  override parentNode(node: NodeMirror | null): NodeMirror | null {
    return node ? (getParentNode(node) ?? null) : null;
  }

  override nextSibling(node: NodeMirror | null): NodeMirror | null {
    return node ? (getNextSibling(node) ?? null) : null;
  }

  override setAttribute(el: NodeMirror, name: string, value: string): void {
    if (name === "className") name = "class";
    if (name === "class" || name === "src" || name === "debugName" || name === "sprite") {
      setProp(el, name, value, el.domAttrs?.[name]);
      return;
    }
    el.domAttrs ??= {};
    el.domAttrs[name] = value;
  }

  override removeAttribute(el: NodeMirror, name: string): void {
    if (name === "className") name = "class";
    if (name === "class" || name === "src" || name === "debugName" || name === "sprite") {
      setProp(el, name, undefined, el.domAttrs?.[name]);
      return;
    }
    if (el.domAttrs) delete el.domAttrs[name];
  }

  override addClass(el: NodeMirror, name: string): void {
    const cur = String(el.domAttrs?.class ?? "").trim();
    const tokens = cur ? cur.split(/\s+/) : [];
    if (!tokens.includes(name)) tokens.push(name);
    setProp(el, "class", tokens.join(" "), el.domAttrs?.class);
  }

  override removeClass(el: NodeMirror, name: string): void {
    const cur = String(el.domAttrs?.class ?? "").trim();
    if (!cur) return;
    const next = cur.split(/\s+/).filter((t) => t !== name).join(" ");
    setProp(el, "class", next, el.domAttrs?.class);
  }

  override setStyle(el: NodeMirror, style: string, value: any): void {
    const prev = (el.domAttrs?.style as Record<string, number | string> | undefined) ?? {};
    setProp(el, "style", { ...prev, [style]: value }, prev);
  }

  override removeStyle(el: NodeMirror, style: string): void {
    const prev = (el.domAttrs?.style as Record<string, number | string> | undefined) ?? {};
    const next = { ...prev };
    delete next[style];
    setProp(el, "style", next, prev);
  }

  override setProperty(el: NodeMirror, name: string, value: any): void {
    if (name === "nodeRef" || name === "ref") {
      if (typeof value === "function") (value as (n: NodeMirror | null) => void)(el);
      return;
    }
    if (name === "className") name = "class";
    if (
      name === "class" ||
      name === "style" ||
      name === "focusable" ||
      name === "src" ||
      name === "sprite" ||
      name === "frameStep" ||
      name === "debugName"
    ) {
      setProp(el, name, value, el.domAttrs?.[name]);
      return;
    }
    if (name === "onPress") {
      registerPress(el, typeof value === "function" ? value : undefined);
      return;
    }
    el.domAttrs ??= {};
    el.domAttrs[name] = value;
  }

  override setValue(node: NodeMirror, value: string): void {
    replaceText(node, value);
  }

  override listen(
    target: NodeMirror,
    eventName: string,
    callback: (event: any) => boolean | void,
  ): () => void {
    if (eventName === "press" || eventName === "click") {
      registerPress(target, () => callback(undefined));
      return () => registerPress(target, undefined);
    }
    return () => {};
  }
}

@Injectable()
export class PocketRendererFactory2 extends RendererFactory2 {
  private readonly renderer = new PocketRenderer2();

  override createRenderer(_hostElement: any, _type: RendererType2 | null): Renderer2 {
    return this.renderer;
  }

  override begin(): void {}
  override end(): void {}
  override whenRenderingDone(): Promise<any> {
    return Promise.resolve();
  }
}

@Injectable()
export class PocketSanitizer extends Sanitizer {
  override sanitize(_context: SecurityContext, value: any): string | null {
    return value == null ? null : String(value);
  }
}

let activeHostRoot: NodeMirror | null = null;

/** Minimal DOCUMENT stub required by Angular's core injector when running without a browser DOM. */
export function createPocketDocument(root: NodeMirror): Record<string, unknown> {
  activeHostRoot = root;
  return {
    nodeType: 9,
    documentElement: root,
    body: root,
    head: root,
    createElement: (tag: string) => createElement(normalizeTag(tag)),
    createTextNode: (t: string) => createTextNode(t),
    createComment: (d: string) => createCommentNode(d),
    querySelector: () => root,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
  };
}

export { DOCUMENT };
