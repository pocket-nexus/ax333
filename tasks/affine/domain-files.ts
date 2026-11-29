// Shared framework-agnostic domain files copied into every AFFiNE workspace:
//   - src/domain/affine-metrics.ts
//   - src/domain/affine-store.ts

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export const AFFINE_METRICS_TS = readFileSync(resolve(import.meta.dir, "metrics-ref.ts"), "utf8").replace(
  "// Mirrored verbatim into every trial workspace at `src/domain/affine-metrics.ts`.\n",
  "",
);

export const AFFINE_STORE_TS = `// Deterministic local-first LiveData + BlockSuite + Edgeless store distilled
// from toeverything/AFFiNE (@toeverything/infra LiveData + BlockSuite Doc + Workbench).
// Pure TypeScript, zero browser DOM or external RxJS dependencies — safe for PSP 333MHz.

export type DocMode = "page" | "edgeless";
export type BlockKind = "heading" | "checklist" | "paragraph" | "callout";
export type SyncStatus = "Synced" | "Dirty" | "Syncing";

export interface AffineBlock {
  id: string;
  kind: BlockKind;
  text: string;
  checked: boolean;
  depth: number;
  origin: "local" | "peer";
}

export interface EdgelessCard {
  id: string;
  blockId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

export interface AffineComment {
  id: string;
  author: string;
  text: string;
}

export interface AffineDoc {
  id: string;
  title: string;
  favorite: boolean;
  blocks: AffineBlock[];
  cards: EdgelessCard[];
  comments: AffineComment[];
}

export interface DocViewState {
  mode: DocMode;
  selectedBlockId: string | null;
  centerX: number;
  centerY: number;
  zoom: number;
}

export interface SplitViewState {
  open: boolean;
  docId: string;
  mode: DocMode;
}

export class LiveData<T> {
  private _value: T;
  private listeners = new Set<(v: T) => void>();

  constructor(initial: T) {
    this._value = initial;
  }

  get value(): T {
    return this._value;
  }

  next(value: T): void {
    if (Object.is(this._value, value)) return;
    this._value = value;
    for (const fn of this.listeners) fn(value);
  }

  subscribe(fn: (v: T) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
}

export type AfterFn = (seconds: number, cb: () => void) => () => void;

interface LocalUndoEntry {
  docId: string;
  localBlocks: AffineBlock[];
  cards: EdgelessCard[];
}

function cloneBlock(b: AffineBlock): AffineBlock {
  return { ...b };
}

function cloneCard(c: EdgelessCard): EdgelessCard {
  return { ...c };
}

function cloneDoc(d: AffineDoc): AffineDoc {
  return {
    id: d.id,
    title: d.title,
    favorite: d.favorite,
    blocks: d.blocks.map(cloneBlock),
    cards: d.cards.map(cloneCard),
    comments: d.comments.map((cm) => ({ ...cm })),
  };
}

export function seedAffineDocs(): AffineDoc[] {
  return [
    {
      id: "doc-1",
      title: "Q4 Roadmap",
      favorite: true,
      blocks: [
        { id: "b-1", kind: "heading", text: "Q4 Launch Plan", checked: false, depth: 0, origin: "local" },
        { id: "b-2", kind: "checklist", text: "Ship PSP 60fps", checked: false, depth: 0, origin: "local" },
        { id: "b-3", kind: "checklist", text: "Freeze SDK API", checked: true, depth: 0, origin: "local" },
        { id: "b-4", kind: "paragraph", text: "Target 333MHz", checked: false, depth: 0, origin: "local" },
        { id: "b-5", kind: "paragraph", text: "Audit arena heap", checked: false, depth: 1, origin: "local" },
      ],
      cards: [
        { id: "c-1", blockId: "b-2", x: 16, y: 18, w: 112, h: 44, color: "#1e3a5f" },
        { id: "c-2", blockId: "b-5", x: 152, y: 64, w: 112, h: 44, color: "#3b2f5c" },
      ],
      comments: [
        { id: "cm-1", author: "Evan", text: "Verify 8MB PSP cap" },
      ],
    },
    {
      id: "doc-2",
      title: "Arch RFC",
      favorite: false,
      blocks: [
        { id: "b-20", kind: "heading", text: "CRDT Sync Layer", checked: false, depth: 0, origin: "local" },
        { id: "b-21", kind: "checklist", text: "Delta merge test", checked: false, depth: 0, origin: "local" },
        { id: "b-22", kind: "paragraph", text: "Offline queue", checked: false, depth: 1, origin: "local" },
      ],
      cards: [
        { id: "c-20", blockId: "b-20", x: 24, y: 24, w: 112, h: 44, color: "#1f4d3a" },
      ],
      comments: [],
    },
    {
      id: "doc-3",
      title: "Design Tokens",
      favorite: true,
      blocks: [
        { id: "b-30", kind: "heading", text: "Palette Ramp", checked: false, depth: 0, origin: "local" },
        { id: "b-31", kind: "checklist", text: "High contrast text", checked: true, depth: 0, origin: "local" },
        { id: "b-32", kind: "paragraph", text: "480x272 layout", checked: false, depth: 0, origin: "local" },
      ],
      cards: [
        { id: "c-30", blockId: "b-30", x: 30, y: 30, w: 112, h: 44, color: "#4d351f" },
      ],
      comments: [],
    },
  ];
}

export function cardDisplayText(doc: AffineDoc, card: EdgelessCard): string {
  const b = doc.blocks.find((x) => x.id === card.blockId);
  if (!b) return card.id;
  if (b.kind === "checklist") return (b.checked ? "[x] " : "[ ] ") + b.text;
  return b.text;
}

export function blockDisplayPrefix(block: AffineBlock): string {
  if (block.kind === "checklist") return block.checked ? "[x] " : "[ ] ";
  if (block.kind === "heading") return "# ";
  if (block.kind === "callout") return "! ";
  return "- ";
}

export function formatZoomPercent(zoom: number): string {
  return Math.round(zoom * 100) + "%";
}

export interface AffineStore {
  readonly docs$: LiveData<AffineDoc[]>;
  readonly activeDocId$: LiveData<string>;
  readonly sidebarOpen$: LiveData<boolean>;
  readonly favoritesOnly$: LiveData<boolean>;
  readonly readOnly$: LiveData<boolean>;
  readonly syncStatus$: LiveData<SyncStatus>;
  readonly splitView$: LiveData<SplitViewState>;
  readonly commentDrawerOpen$: LiveData<boolean>;
  readonly docViews$: LiveData<Record<string, DocViewState>>;
  readonly rev$: LiveData<number>;

  subscribe(fn: () => void): () => void;
  getVisibleDocs(): AffineDoc[];
  getActiveDoc(): AffineDoc;
  getDoc(docId: string): AffineDoc | undefined;
  getDocView(docId: string): DocViewState;

  setActiveDoc(docId: string): void;
  stepActiveDoc(delta: -1 | 1): void;
  toggleSidebar(): void;
  toggleFavoritesOnly(): void;
  toggleReadOnly(): void;
  toggleCommentDrawer(): void;
  toggleDocMode(docId?: string): void;
  selectBlock(docId: string, blockId: string | null): void;

  createDoc(): AffineDoc | null;
  toggleBlockCheck(docId: string, blockId: string): boolean;
  addBlock(docId: string, text?: string): AffineBlock | null;
  indentSelectedBlock(docId: string): boolean;

  addEdgelessNote(docId: string, text?: string): EdgelessCard | null;
  moveCard(docId: string, cardId: string, dx: number, dy: number): boolean;
  panViewport(docId: string, dx: number, dy: number): void;
  zoomBy(docId: string, delta: number): void;

  toggleSplit(): void;
  cycleSplitDoc(): void;
  toggleSplitMode(): void;

  addComment(docId: string, text?: string): AffineComment | null;

  undo(docId?: string): boolean;
  redo(docId?: string): boolean;
  triggerSync(): void;
  pullRemotePeerPatch(docId?: string): AffineBlock | null;
}

const DEFAULT_VIEW = (): DocViewState => ({
  mode: "page",
  selectedBlockId: null,
  centerX: 0,
  centerY: 0,
  zoom: 1,
});

export function createAffineStore(after: AfterFn): AffineStore {
  const initialDocs = seedAffineDocs();
  const docs$ = new LiveData<AffineDoc[]>(initialDocs);
  const activeDocId$ = new LiveData<string>("doc-1");
  const sidebarOpen$ = new LiveData<boolean>(true);
  const favoritesOnly$ = new LiveData<boolean>(false);
  const readOnly$ = new LiveData<boolean>(false);
  const syncStatus$ = new LiveData<SyncStatus>("Synced");
  const splitView$ = new LiveData<SplitViewState>({ open: false, docId: "doc-2", mode: "page" });
  const commentDrawerOpen$ = new LiveData<boolean>(false);
  const docViews$ = new LiveData<Record<string, DocViewState>>({
    "doc-1": { ...DEFAULT_VIEW(), selectedBlockId: "b-2" },
    "doc-2": { ...DEFAULT_VIEW(), selectedBlockId: "b-20" },
    "doc-3": { ...DEFAULT_VIEW(), selectedBlockId: "b-30" },
  });
  const rev$ = new LiveData<number>(0);

  const anyListeners = new Set<() => void>();
  const bump = () => {
    rev$.next(rev$.value + 1);
    for (const fn of anyListeners) fn();
  };

  let nextId = 100;
  let newDocSeq = 1;
  let newBlockSeq = 1;
  let newNoteSeq = 1;
  let newCommentSeq = 1;
  let peerPatchSeq = 0;
  let cancelSyncTimer: (() => void) | null = null;

  const undoStacks = new Map<string, LocalUndoEntry[]>();
  const redoStacks = new Map<string, LocalUndoEntry[]>();

  const getDoc = (docId: string): AffineDoc | undefined =>
    docs$.value.find((d) => d.id === docId);

  const getActiveDoc = (): AffineDoc =>
    getDoc(activeDocId$.value) ?? docs$.value[0]!;

  const getVisibleDocs = (): AffineDoc[] =>
    favoritesOnly$.value ? docs$.value.filter((d) => d.favorite) : docs$.value;

  const getDocView = (docId: string): DocViewState =>
    docViews$.value[docId] ?? DEFAULT_VIEW();

  const updateView = (docId: string, patch: Partial<DocViewState>) => {
    const cur = getDocView(docId);
    docViews$.next({
      ...docViews$.value,
      [docId]: { ...cur, ...patch },
    });
    bump();
  };

  const pushUndo = (doc: AffineDoc) => {
    const stack = undoStacks.get(doc.id) ?? [];
    stack.push({
      docId: doc.id,
      localBlocks: doc.blocks.filter((b) => b.origin === "local").map(cloneBlock),
      cards: doc.cards.map(cloneCard),
    });
    if (stack.length > 20) stack.shift();
    undoStacks.set(doc.id, stack);
    redoStacks.set(doc.id, []);
  };

  const replaceDoc = (updated: AffineDoc, markDirty = true) => {
    docs$.next(docs$.value.map((d) => (d.id === updated.id ? updated : d)));
    if (markDirty && syncStatus$.value !== "Syncing") {
      syncStatus$.next("Dirty");
    }
    bump();
  };

  return {
    docs$,
    activeDocId$,
    sidebarOpen$,
    favoritesOnly$,
    readOnly$,
    syncStatus$,
    splitView$,
    commentDrawerOpen$,
    docViews$,
    rev$,

    subscribe(fn) {
      anyListeners.add(fn);
      return () => {
        anyListeners.delete(fn);
      };
    },

    getVisibleDocs,
    getActiveDoc,
    getDoc,
    getDocView,

    setActiveDoc(docId) {
      if (!getDoc(docId)) return;
      activeDocId$.next(docId);
      bump();
    },

    stepActiveDoc(delta) {
      const visible = getVisibleDocs();
      if (visible.length === 0) return;
      const idx = visible.findIndex((d) => d.id === activeDocId$.value);
      const nextIdx =
        idx < 0 ? 0 : (idx + delta + visible.length) % visible.length;
      activeDocId$.next(visible[nextIdx]!.id);
      bump();
    },

    toggleSidebar() {
      sidebarOpen$.next(!sidebarOpen$.value);
      bump();
    },

    toggleFavoritesOnly() {
      const next = !favoritesOnly$.value;
      favoritesOnly$.next(next);
      const visible = next ? docs$.value.filter((d) => d.favorite) : docs$.value;
      if (visible.length > 0 && !visible.some((d) => d.id === activeDocId$.value)) {
        activeDocId$.next(visible[0]!.id);
      }
      bump();
    },

    toggleReadOnly() {
      readOnly$.next(!readOnly$.value);
      bump();
    },

    toggleCommentDrawer() {
      commentDrawerOpen$.next(!commentDrawerOpen$.value);
      bump();
    },

    toggleDocMode(docId) {
      const id = docId ?? activeDocId$.value;
      const cur = getDocView(id);
      updateView(id, { mode: cur.mode === "page" ? "edgeless" : "page" });
    },

    selectBlock(docId, blockId) {
      updateView(docId, { selectedBlockId: blockId });
    },

    createDoc() {
      if (readOnly$.value) return null;
      const num = newDocSeq++;
      const id = "doc-new-" + num;
      const blockId = "b-new-" + nextId++;
      const doc: AffineDoc = {
        id,
        title: "Untitled " + num,
        favorite: false,
        blocks: [
          { id: blockId, kind: "heading", text: "Untitled " + num, checked: false, depth: 0, origin: "local" },
        ],
        cards: [
          { id: "c-new-" + nextId++, blockId, x: 24, y: 24, w: 112, h: 44, color: "#2b3a55" },
        ],
        comments: [],
      };
      docs$.next([...docs$.value, doc]);
      docViews$.next({ ...docViews$.value, [id]: { ...DEFAULT_VIEW(), selectedBlockId: blockId } });
      activeDocId$.next(id);
      if (syncStatus$.value !== "Syncing") syncStatus$.next("Dirty");
      bump();
      return doc;
    },

    toggleBlockCheck(docId, blockId) {
      if (readOnly$.value) return false;
      const doc = getDoc(docId);
      if (!doc) return false;
      const target = doc.blocks.find((b) => b.id === blockId);
      if (!target || target.kind !== "checklist") return false;
      pushUndo(doc);
      const nextDoc = cloneDoc(doc);
      const nb = nextDoc.blocks.find((b) => b.id === blockId)!;
      nb.checked = !nb.checked;
      replaceDoc(nextDoc);
      return true;
    },

    addBlock(docId, text) {
      if (readOnly$.value) return null;
      const doc = getDoc(docId);
      if (!doc) return null;
      pushUndo(doc);
      const nextDoc = cloneDoc(doc);
      const seq = newBlockSeq++;
      const block: AffineBlock = {
        id: "b-add-" + nextId++,
        kind: "checklist",
        text: text ?? "Draft task " + seq,
        checked: false,
        depth: 0,
        origin: "local",
      };
      nextDoc.blocks.push(block);
      replaceDoc(nextDoc);
      updateView(docId, { selectedBlockId: block.id });
      return block;
    },

    indentSelectedBlock(docId) {
      if (readOnly$.value) return false;
      const doc = getDoc(docId);
      if (!doc) return false;
      const view = getDocView(docId);
      const targetId = view.selectedBlockId ?? doc.blocks[doc.blocks.length - 1]?.id ?? null;
      if (!targetId) return false;
      const idx = doc.blocks.findIndex((b) => b.id === targetId);
      if (idx < 0) return false;
      pushUndo(doc);
      const nextDoc = cloneDoc(doc);
      const blk = nextDoc.blocks[idx]!;
      blk.depth = blk.depth >= 2 ? 0 : blk.depth + 1;
      replaceDoc(nextDoc);
      return true;
    },

    addEdgelessNote(docId, text) {
      if (readOnly$.value) return null;
      const doc = getDoc(docId);
      if (!doc) return null;
      pushUndo(doc);
      const nextDoc = cloneDoc(doc);
      const seq = newNoteSeq++;
      const block: AffineBlock = {
        id: "b-sticky-" + nextId++,
        kind: "callout",
        text: text ?? "Sticky Note " + seq,
        checked: false,
        depth: 0,
        origin: "local",
      };
      const card: EdgelessCard = {
        id: "c-sticky-" + nextId++,
        blockId: block.id,
        x: 36 + (seq % 3) * 70,
        y: 88 + (seq % 2) * 34,
        w: 112,
        h: 44,
        color: "#4a3c1d",
      };
      nextDoc.blocks.push(block);
      nextDoc.cards.push(card);
      replaceDoc(nextDoc);
      return card;
    },

    moveCard(docId, cardId, dx, dy) {
      if (readOnly$.value) return false;
      const doc = getDoc(docId);
      if (!doc) return false;
      const card = doc.cards.find((c) => c.id === cardId);
      if (!card) return false;
      pushUndo(doc);
      const nextDoc = cloneDoc(doc);
      const nc = nextDoc.cards.find((c) => c.id === cardId)!;
      nc.x = Math.round(nc.x + dx);
      nc.y = Math.round(nc.y + dy);
      replaceDoc(nextDoc);
      return true;
    },

    panViewport(docId, dx, dy) {
      const cur = getDocView(docId);
      updateView(docId, {
        centerX: Math.round(cur.centerX - dx),
        centerY: Math.round(cur.centerY - dy),
      });
    },

    zoomBy(docId, delta) {
      const cur = getDocView(docId);
      const nextZoom = Math.max(0.5, Math.min(2.0, Math.round((cur.zoom + delta) * 100) / 100));
      updateView(docId, { zoom: nextZoom });
    },

    toggleSplit() {
      const cur = splitView$.value;
      const nextOpen = !cur.open;
      let docId = cur.docId;
      if (!getDoc(docId)) {
        docId = docs$.value[1]?.id ?? docs$.value[0]!.id;
      }
      splitView$.next({ ...cur, open: nextOpen, docId });
      bump();
    },

    cycleSplitDoc() {
      const cur = splitView$.value;
      const all = docs$.value;
      if (all.length === 0) return;
      const idx = all.findIndex((d) => d.id === cur.docId);
      const nextDoc = all[(idx + 1) % all.length]!;
      splitView$.next({ ...cur, docId: nextDoc.id });
      bump();
    },

    toggleSplitMode() {
      const cur = splitView$.value;
      splitView$.next({ ...cur, mode: cur.mode === "page" ? "edgeless" : "page" });
      bump();
    },

    addComment(docId, text) {
      const doc = getDoc(docId);
      if (!doc) return null;
      const nextDoc = cloneDoc(doc);
      const seq = newCommentSeq++;
      const cm: AffineComment = {
        id: "cm-add-" + nextId++,
        author: "You",
        text: text ?? "Review note " + seq,
      };
      nextDoc.comments.push(cm);
      replaceDoc(nextDoc);
      return cm;
    },

    undo(docId) {
      const id = docId ?? activeDocId$.value;
      const doc = getDoc(id);
      if (!doc) return false;
      const stack = undoStacks.get(id);
      if (!stack || stack.length === 0) return false;
      const prev = stack.pop()!;
      const rStack = redoStacks.get(id) ?? [];
      rStack.push({
        docId: id,
        localBlocks: doc.blocks.filter((b) => b.origin === "local").map(cloneBlock),
        cards: doc.cards.map(cloneCard),
      });
      redoStacks.set(id, rStack);

      // CRDT-safe local undo: restore local blocks while preserving remote peer blocks!
      const peerBlocks = doc.blocks.filter((b) => b.origin === "peer").map(cloneBlock);
      const nextDoc = cloneDoc(doc);
      nextDoc.blocks = [...prev.localBlocks.map(cloneBlock), ...peerBlocks];
      const peerCards = doc.cards.filter((c) => peerBlocks.some((pb) => pb.id === c.blockId)).map(cloneCard);
      nextDoc.cards = [
        ...prev.cards.filter((c) => !peerCards.some((pc) => pc.id === c.id)).map(cloneCard),
        ...peerCards,
      ];
      replaceDoc(nextDoc);
      return true;
    },

    redo(docId) {
      const id = docId ?? activeDocId$.value;
      const doc = getDoc(id);
      if (!doc) return false;
      const rStack = redoStacks.get(id);
      if (!rStack || rStack.length === 0) return false;
      const nextEntry = rStack.pop()!;
      const uStack = undoStacks.get(id) ?? [];
      uStack.push({
        docId: id,
        localBlocks: doc.blocks.filter((b) => b.origin === "local").map(cloneBlock),
        cards: doc.cards.map(cloneCard),
      });
      undoStacks.set(id, uStack);

      const peerBlocks = doc.blocks.filter((b) => b.origin === "peer").map(cloneBlock);
      const nextDoc = cloneDoc(doc);
      nextDoc.blocks = [...nextEntry.localBlocks.map(cloneBlock), ...peerBlocks];
      const peerCards = doc.cards.filter((c) => peerBlocks.some((pb) => pb.id === c.blockId)).map(cloneCard);
      nextDoc.cards = [
        ...nextEntry.cards.filter((c) => !peerCards.some((pc) => pc.id === c.id)).map(cloneCard),
        ...peerCards,
      ];
      replaceDoc(nextDoc);
      return true;
    },

    triggerSync() {
      if (cancelSyncTimer) {
        cancelSyncTimer();
        cancelSyncTimer = null;
      }
      syncStatus$.next("Syncing");
      bump();
      cancelSyncTimer = after(0.25, () => {
        cancelSyncTimer = null;
        syncStatus$.next("Synced");
        bump();
      });
    },

    pullRemotePeerPatch(docId) {
      const id = docId ?? activeDocId$.value;
      const doc = getDoc(id);
      if (!doc) return null;
      peerPatchSeq += 1;
      const nextDoc = cloneDoc(doc);
      const peerBlock: AffineBlock = {
        id: "b-peer-" + peerPatchSeq,
        kind: "callout",
        text: peerPatchSeq === 1 ? "Peer: Benchmark 333MHz" : "Peer: Patch " + peerPatchSeq,
        checked: false,
        depth: 0,
        origin: "peer",
      };
      nextDoc.blocks.push(peerBlock);
      nextDoc.cards.push({
        id: "c-peer-" + peerPatchSeq,
        blockId: peerBlock.id,
        x: 68 + (peerPatchSeq % 2) * 80,
        y: 124,
        w: 112,
        h: 44,
        color: "#1e4b52",
      });
      // Do NOT push onto local undo stack: peer CRDT ops remain intact across local Undo!
      replaceDoc(nextDoc, false);
      return peerBlock;
    },
  };
}
`;
