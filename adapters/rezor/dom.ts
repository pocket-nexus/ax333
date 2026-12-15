// PocketJS native-tree DOM bridge & zero-overhead template blueprint engine
// for @rezor/web over `@pocketjs/framework/adapter`.

import {
  createCommentNode,
  createElement,
  createTextNode,
  insertNode,
  isNativeNode,
  removeNode,
  replaceText,
  setProp,
  type NodeMirror,
} from "@pocketjs/framework/adapter";

const POCKET_FRAGMENT = Symbol.for("pocketjs.rezor.fragment");
const PATCHED_NODE = Symbol.for("pocketjs.rezor.patched");

const ATTR_NAME_MAP: Record<string, string> = {
  classname: "class",
  className: "class",
  debugname: "debugName",
  framestep: "frameStep",
  noderef: "nodeRef",
  onpress: "onPress",
};

const KNOWN_POCKET_ATTRS = new Set([
  "class",
  "style",
  "src",
  "sprite",
  "frameStep",
  "onPress",
  "focusable",
  "debugName",
  "ref",
  "nodeRef",
  "key",
  "children",
]);

function normalizeAttrName(name: string): string {
  return ATTR_NAME_MAP[name] ?? ATTR_NAME_MAP[name.toLowerCase()] ?? name;
}

function decodeHtmlEntities(raw: string): string {
  if (!raw.includes("&")) return raw;
  return raw
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#([0-9]+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

/** Lightweight DocumentFragment compatible with NodeMirror sibling/parent chains. */
export class PocketFragment {
  readonly [POCKET_FRAGMENT] = true;
  readonly nodeType = 11;
  readonly children: NodeMirror[] = [];

  get childNodes(): NodeMirror[] {
    return this.children;
  }

  get firstChild(): NodeMirror | null {
    return this.children[0] ?? null;
  }

  get lastChild(): NodeMirror | null {
    return this.children[this.children.length - 1] ?? null;
  }

  appendChild(child: NodeMirror | PocketFragment): NodeMirror | PocketFragment {
    return this.insertBefore(child, null);
  }

  insertBefore(
    child: NodeMirror | PocketFragment,
    anchor?: NodeMirror | null,
  ): NodeMirror | PocketFragment {
    if (isPocketFragment(child)) {
      const items = child.children.splice(0, child.children.length);
      for (const item of items) {
        item.parent = null;
        this.insertBefore(item, anchor ?? null);
      }
      return child;
    }
    if (child.parent) {
      const prevParent = child.parent as unknown as PocketFragment | NodeMirror;
      if (isPocketFragment(prevParent)) {
        const idx = prevParent.children.indexOf(child);
        if (idx >= 0) prevParent.children.splice(idx, 1);
        child.parent = null;
      } else {
        removeNode(prevParent, child);
      }
    }
    if (anchor) {
      const idx = this.children.indexOf(anchor);
      if (idx >= 0) this.children.splice(idx, 0, child);
      else this.children.push(child);
    } else {
      this.children.push(child);
    }
    child.parent = this as unknown as NodeMirror;
    return child;
  }

  removeChild(child: NodeMirror): NodeMirror {
    const idx = this.children.indexOf(child);
    if (idx >= 0) this.children.splice(idx, 1);
    if ((child.parent as unknown) === this) child.parent = null;
    return child;
  }

  replaceChild(next: NodeMirror | PocketFragment, current: NodeMirror): NodeMirror {
    this.insertBefore(next, current);
    this.removeChild(current);
    return current;
  }
}

export function isPocketFragment(value: unknown): value is PocketFragment {
  return !!value && typeof value === "object" && (value as Record<symbol, unknown>)[POCKET_FRAGMENT] === true;
}

/**
 * Patch a NodeMirror's DOM mutation methods so inserting a PocketFragment
 * flattens its children cleanly into the real native tree.
 */
export function patchNodeForFragment(node: NodeMirror): NodeMirror {
  const anyNode = node as unknown as Record<string | symbol, any>;
  if (anyNode[PATCHED_NODE]) return node;
  anyNode[PATCHED_NODE] = true;

  const insertFlat = (child: NodeMirror | PocketFragment, anchor: NodeMirror | null) => {
    if (isPocketFragment(child)) {
      const items = child.children.splice(0, child.children.length);
      for (const item of items) {
        item.parent = null;
        insertNode(node, item, anchor);
      }
      return child;
    }
    if (isPocketFragment(child.parent)) {
      child.parent.removeChild(child);
    }
    insertNode(node, child, anchor);
    return child;
  };

  anyNode.appendChild = (child: NodeMirror | PocketFragment) => insertFlat(child, null);
  anyNode.insertBefore = (child: NodeMirror | PocketFragment, anchor?: NodeMirror | null) =>
    insertFlat(child, anchor ?? null);
  anyNode.replaceChild = (next: NodeMirror | PocketFragment, current: NodeMirror) => {
    insertFlat(next, current);
    removeNode(node, current);
    return current;
  };

  return node;
}

// ---------- Blueprint HTML Template Parser ----------

type BlueprintNode =
  | { kind: "el"; tag: string; attrs: Array<[string, string | boolean]>; children: BlueprintNode[] }
  | { kind: "text"; data: string }
  | { kind: "comment"; data: string };

function parseAttrsList(raw: string): Array<[string, string | boolean]> {
  const attrs: Array<[string, string | boolean]> = [];
  const re = /([A-Za-z_:][-A-Za-z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    const rawName = m[1];
    const hasValue = m[2] !== undefined || m[3] !== undefined || m[4] !== undefined;
    const rawVal = m[2] ?? m[3] ?? m[4];
    const name = normalizeAttrName(rawName);
    attrs.push([name, hasValue ? decodeHtmlEntities(rawVal ?? "") : true]);
  }
  return attrs;
}

function parseBlueprintHtml(html: string): BlueprintNode[] {
  const root: BlueprintNode[] = [];
  const stack: Array<{ tag: string; children: BlueprintNode[] }> = [];
  const currentChildren = () => (stack.length > 0 ? stack[stack.length - 1].children : root);

  let pos = 0;
  const len = html.length;

  while (pos < len) {
    const lt = html.indexOf("<", pos);
    if (lt < 0) {
      if (pos < len) {
        currentChildren().push({ kind: "text", data: decodeHtmlEntities(html.slice(pos)) });
      }
      break;
    }
    if (lt > pos) {
      currentChildren().push({ kind: "text", data: decodeHtmlEntities(html.slice(pos, lt)) });
    }

    // Comment or Rezor placeholder: <!-- ... --> or <!>
    if (html.startsWith("<!--", lt)) {
      const end = html.indexOf("-->", lt + 4);
      if (end < 0) {
        currentChildren().push({ kind: "comment", data: html.slice(lt + 4) });
        break;
      }
      currentChildren().push({ kind: "comment", data: html.slice(lt + 4, end) });
      pos = end + 3;
      continue;
    }
    if (html.startsWith("<!", lt)) {
      const end = html.indexOf(">", lt + 2);
      if (end < 0) {
        currentChildren().push({ kind: "comment", data: "" });
        break;
      }
      currentChildren().push({ kind: "comment", data: html.slice(lt + 2, end) });
      pos = end + 1;
      continue;
    }

    // Closing tag: </tag>
    if (html[lt + 1] === "/") {
      const end = html.indexOf(">", lt + 2);
      if (end < 0) break;
      const closeTag = html.slice(lt + 2, end).trim().toLowerCase();
      let matchIdx = -1;
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag === closeTag) {
          matchIdx = i;
          break;
        }
      }
      if (matchIdx >= 0) stack.length = matchIdx;
      pos = end + 1;
      continue;
    }

    // Opening tag: <tag attr="val" ...> or <tag .../>
    // Scan past quoted attribute values to find the closing '>'
    let gt = -1;
    let quote: string | null = null;
    for (let i = lt + 1; i < len; i++) {
      const ch = html[i];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === ">") {
        gt = i;
        break;
      }
    }
    if (gt < 0) {
      currentChildren().push({ kind: "text", data: decodeHtmlEntities(html.slice(lt)) });
      break;
    }

    let inner = html.slice(lt + 1, gt);
    const selfClosing = inner.endsWith("/");
    if (selfClosing) inner = inner.slice(0, -1);

    const spaceIdx = inner.search(/[\s/]/);
    const tag = (spaceIdx < 0 ? inner : inner.slice(0, spaceIdx)).toLowerCase();
    const attrStr = spaceIdx < 0 ? "" : inner.slice(spaceIdx);
    const attrs = attrStr.trim() ? parseAttrsList(attrStr) : [];

    const elNode: BlueprintNode = { kind: "el", tag, attrs, children: [] };
    currentChildren().push(elNode);
    if (!selfClosing) {
      stack.push({ tag, children: elNode.children });
    }
    pos = gt + 1;
  }

  return root;
}

interface TextSegment {
  readonly __isTextSegment: true;
  readonly parentNode: NodeMirror;
  readonly nodeType: 3 | 8;
  nextSibling: TextSegment | null;
  data: string;
}

function attachCoalescedTextSegments(el: NodeMirror, children: BlueprintNode[]): void {
  const backing = createTextNode("");
  insertNode(el, backing);

  const segments: TextSegment[] = [];
  let dirtyScheduled = false;
  let lastText = "";

  const sync = () => {
    let joined = "";
    for (let i = 0; i < segments.length; i++) {
      joined += segments[i].data;
    }
    if (joined !== lastText) {
      lastText = joined;
      replaceText(backing, joined);
    }
  };

  for (let i = 0; i < children.length; i++) {
    const bp = children[i];
    let val = bp.kind === "text" ? bp.data : "";
    const seg: TextSegment = {
      __isTextSegment: true,
      parentNode: el,
      nodeType: bp.kind === "comment" ? 8 : 3,
      nextSibling: null,
      get data() {
        return val;
      },
      set data(next: string) {
        const s = String(next ?? "");
        if (s !== val) {
          val = s;
          sync();
        }
      },
    };
    segments.push(seg);
  }
  for (let i = 0; i < segments.length - 1; i++) {
    segments[i].nextSibling = segments[i + 1];
  }
  void dirtyScheduled;
  sync();

  // Expose segment list for template traversal (`firstChild` / `nextSibling`)
  // while keeping `el.children` containing only the single native backing text node.
  const anyEl = el as unknown as Record<string, any>;
  Object.defineProperty(anyEl, "firstChild", {
    configurable: true,
    get() {
      return segments[0] ?? el.children[0] ?? null;
    },
  });
  const origInsertBefore = anyEl.insertBefore;
  anyEl.insertBefore = (child: any, anchor: any) => {
    if (anchor && anchor.__isTextSegment) {
      return origInsertBefore(child, null);
    }
    return origInsertBefore(child, anchor);
  };
  const origReplaceChild = anyEl.replaceChild;
  anyEl.replaceChild = (next: any, current: any) => {
    if (current && current.__isTextSegment) {
      const idx = segments.indexOf(current);
      if (idx >= 0) {
        const nextText = typeof next?.data === "string" ? next.data : "";
        current.data = nextText;
        return current;
      }
    }
    return origReplaceChild(next, current);
  };
}

function instantiateBlueprint(bp: BlueprintNode): NodeMirror {
  if (bp.kind === "text") {
    return patchNodeForFragment(createTextNode(bp.data));
  }
  if (bp.kind === "comment") {
    return patchNodeForFragment(createCommentNode(bp.data));
  }
  const el = patchNodeForFragment(createElement(bp.tag));
  for (let i = 0; i < bp.attrs.length; i++) {
    const [name, val] = bp.attrs[i];
    setPocketAttr(el, name, val, undefined);
  }
  if (
    bp.tag === "text" &&
    bp.children.length > 1 &&
    bp.children.every((c) => c.kind === "text" || c.kind === "comment")
  ) {
    attachCoalescedTextSegments(el, bp.children);
    return el;
  }
  for (let i = 0; i < bp.children.length; i++) {
    insertNode(el, instantiateBlueprint(bp.children[i]));
  }
  return el;
}

/**
 * Compile a Rezor HTML template string into a fast factory that directly
 * instantiates live PocketJS native nodes (zero throwaway template nodes).
 */
export function createPocketTemplate(html: string, flags: number): () => NodeMirror | PocketFragment {
  let blueprint: BlueprintNode[] | null = null;
  const multiRoot = (flags & 1) !== 0;

  return () => {
    if (blueprint === null) {
      blueprint = parseBlueprintHtml(html);
    }
    if (multiRoot || blueprint.length !== 1) {
      const frag = new PocketFragment();
      for (let i = 0; i < blueprint.length; i++) {
        frag.appendChild(instantiateBlueprint(blueprint[i]));
      }
      return frag;
    }
    return instantiateBlueprint(blueprint[0]);
  };
}

// ---------- PocketJS Attribute / Class / Style Helpers ----------

function flattenClassValue(value: unknown, out: string[]): void {
  if (!value) return;
  if (typeof value !== "object") {
    if (value !== true) out.push(String(value));
    return;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) flattenClassValue(value[i], out);
    return;
  }
  for (const k in value as Record<string, unknown>) {
    if ((value as Record<string, unknown>)[k]) out.push(k);
  }
}

export function normalizeClass(value: unknown): string | undefined {
  if (value == null || value === false) return undefined;
  if (typeof value === "string") return value;
  const parts: string[] = [];
  flattenClassValue(value, parts);
  return parts.length > 0 ? parts.join(" ") : undefined;
}

export function setPocketClass(el: NodeMirror, value: unknown): void {
  const cls = normalizeClass(value);
  setProp(el, "class", cls, el.domAttrs?.class);
}

export function setPocketStyleProp(el: NodeMirror, prop: string, value: unknown): void {
  if (value == null || value === false) return;
  setProp(el, "style", { [prop]: value as number | string }, undefined);
}

export function setPocketStyleObject(el: NodeMirror, next: unknown, prev: unknown): void {
  if (next == null || next === false || typeof next !== "object") return;
  const cleaned: Record<string, number | string> = {};
  for (const k in next as Record<string, unknown>) {
    const v = (next as Record<string, unknown>)[k];
    if (v != null && v !== false) {
      cleaned[k] = v as number | string;
    }
  }
  setProp(el, "style", cleaned, typeof prev === "object" && prev ? (prev as Record<string, number | string>) : undefined);
}

export function setPocketAttr(el: NodeMirror, rawName: string, next: unknown, prev: unknown): void {
  const name = normalizeAttrName(rawName);
  if (name === "class") {
    setPocketClass(el, next);
    return;
  }
  if (name === "style") {
    setPocketStyleObject(el, next, prev);
    return;
  }
  if (name === "focusable") {
    setProp(el, "focusable", next === "" ? true : Boolean(next), prev);
    return;
  }
  if (name === "onPress") {
    setProp(el, "onPress", typeof next === "function" ? (next as () => void) : undefined, prev);
    return;
  }
  if (name === "nodeRef") {
    if (typeof next === "function") (next as (n: NodeMirror | null) => void)(el);
    else if (next && typeof next === "object") (next as { current: NodeMirror | null }).current = el;
    return;
  }
  if (name === "ref" || name === "key" || name === "children") return;
  if (KNOWN_POCKET_ATTRS.has(name)) {
    setProp(el, name, next, prev);
  }
}

export function installRezorDom(): void {
  const g = globalThis as unknown as Record<string, any>;
  if (!g.window) g.window = globalThis;
  g.document = {
    createElement(tag: string) {
      return patchNodeForFragment(createElement(tag.toLowerCase()));
    },
    createElementNS(_ns: string, tag: string) {
      return patchNodeForFragment(createElement(tag.toLowerCase()));
    },
    createTextNode(value = "") {
      return patchNodeForFragment(createTextNode(String(value)));
    },
    createComment(value = "") {
      return patchNodeForFragment(createCommentNode(String(value)));
    },
    createDocumentFragment() {
      return new PocketFragment();
    },
    addEventListener() {},
    removeEventListener() {},
  };
  if (typeof g.Node !== "function") {
    g.Node = class {
      static [Symbol.hasInstance](v: unknown) {
        return isNativeNode(v) || isPocketFragment(v);
      }
    };
  }
}
