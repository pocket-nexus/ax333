// Shared framework-agnostic domain files copied into every AFFiNE Edgeless workspace:
//   - src/domain/edgeless-metrics.ts
//   - src/domain/edgeless-model.ts

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export const AFFINE_METRICS_TS = readFileSync(resolve(import.meta.dir, "metrics-ref.ts"), "utf8").replace(
  "// Mirrored verbatim into every trial workspace at `src/domain/edgeless-metrics.ts`.\n",
  "",
);

export const AFFINE_MODEL_TS = `// Pure geometry, seed scene, and LiveData primitive for toeverything/AFFiNE Edgeless.
// Framework implementations own all interactive state (camera, selection, drag, marquee,
// frame parenting, live connectors, undo/redo) — zero pre-built store logic here!

import { FRAME_HEADER_H, SCREEN_H, SCREEN_W, type Rect } from "./edgeless-metrics.ts";

export type EdgelessTool = "select" | "hand" | "link";

export interface EdgelessCamera {
  cx: number;
  cy: number;
  zoom: number;
}

export interface NodeColorPreset {
  id: string;
  bg: string;
  border: string;
  accent: string;
  tagBg: string;
  titleClass: string;
  tagTextClass: string;
}

export const NODE_COLORS: readonly NodeColorPreset[] = [
  {
    id: "amber",
    bg: "#fffbeb",
    border: "#d97706",
    accent: "#f59e0b",
    tagBg: "#fef3c7",
    titleClass: "text-[10px] font-bold text-[#451a03] px-1.5 pt-1",
    tagTextClass: "text-[10px] font-bold text-[#451a03]",
  },
  {
    id: "indigo",
    bg: "#eef4ff",
    border: "#3b82f6",
    accent: "#2563eb",
    tagBg: "#dbeafe",
    titleClass: "text-[10px] font-bold text-[#172554] px-1.5 pt-1",
    tagTextClass: "text-[10px] font-bold text-[#172554]",
  },
  {
    id: "emerald",
    bg: "#ecfdf5",
    border: "#059669",
    accent: "#10b981",
    tagBg: "#d1fae5",
    titleClass: "text-[10px] font-bold text-[#064e3b] px-1.5 pt-1",
    tagTextClass: "text-[10px] font-bold text-[#064e3b]",
  },
  {
    id: "rose",
    bg: "#fff1f2",
    border: "#e11d48",
    accent: "#f43f5e",
    tagBg: "#ffe4e6",
    titleClass: "text-[10px] font-bold text-[#4c0519] px-1.5 pt-1",
    tagTextClass: "text-[10px] font-bold text-[#4c0519]",
  },
  {
    id: "cyan",
    bg: "#ecfeff",
    border: "#0891b2",
    accent: "#06b6d4",
    tagBg: "#cffafe",
    titleClass: "text-[10px] font-bold text-[#164e63] px-1.5 pt-1",
    tagTextClass: "text-[10px] font-bold text-[#164e63]",
  },
];

export interface EdgelessFrame {
  id: string;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  tint: string;
  border: string;
}

export interface EdgelessNode {
  id: string;
  title: string;
  tag: string;
  x: number;
  y: number;
  w: number;
  h: number;
  colorIndex: number;
  frameId: string | null;
  locked: boolean;
  zOrder: number;
}

export interface EdgelessEdge {
  id: string;
  fromId: string;
  toId: string;
}

export interface EdgelessScene {
  frames: EdgelessFrame[];
  nodes: EdgelessNode[];
  edges: EdgelessEdge[];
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

export function seedEdgelessScene(): EdgelessScene {
  const frames: EdgelessFrame[] = [
    {
      id: "f-1",
      title: "Core Pipeline",
      x: 18,
      y: 38,
      w: 214,
      h: 94,
      tint: "#ffffff",
      border: "#3b82f6",
    },
    {
      id: "f-2",
      title: "PSP 333MHz",
      x: 252,
      y: 56,
      w: 204,
      h: 140,
      tint: "#ffffff",
      border: "#10b981",
    },
    {
      id: "f-3",
      title: "Archive Cluster",
      x: 520,
      y: 40,
      w: 250,
      h: 180,
      tint: "#ffffff",
      border: "#a855f7",
    },
  ];

  const nodes: EdgelessNode[] = [
    // Inside Frame 1 ("Core Pipeline")
    { id: "n-1", title: "LiveData", tag: "RX", x: 28, y: 66, w: 90, h: 46, colorIndex: 0, frameId: "f-1", locked: false, zOrder: 1 },
    { id: "n-2", title: "BlockSuite", tag: "DOC", x: 132, y: 66, w: 90, h: 46, colorIndex: 1, frameId: "f-1", locked: false, zOrder: 2 },
    // Inside Frame 2 ("PSP 333MHz")
    { id: "n-3", title: "QuickJS 8MB", tag: "VM", x: 264, y: 84, w: 96, h: 44, colorIndex: 2, frameId: "f-2", locked: false, zOrder: 3 },
    { id: "n-4", title: "60fps Gate", tag: "GPU", x: 348, y: 140, w: 96, h: 44, colorIndex: 3, frameId: "f-2", locked: false, zOrder: 4 },
    // Standalone in-viewport cards (ideal for marquee selection & dynamic reparenting!)
    { id: "n-5", title: "Sync Engine", tag: "CRDT", x: 28, y: 150, w: 94, h: 44, colorIndex: 4, frameId: null, locked: false, zOrder: 5 },
    { id: "n-6", title: "Delta Merge", tag: "OPS", x: 136, y: 150, w: 94, h: 44, colorIndex: 1, frameId: null, locked: false, zOrder: 6 },
    // Off-screen world cards (culled at initial camera cx=0, cy=0, zoom=1.0)
    { id: "n-7", title: "Offscreen Telemetry", tag: "LOG", x: 540, y: 74, w: 110, h: 44, colorIndex: 0, frameId: "f-3", locked: false, zOrder: 7 },
    { id: "n-8", title: "Font Atlas", tag: "PAK", x: 662, y: 74, w: 94, h: 44, colorIndex: 2, frameId: "f-3", locked: false, zOrder: 8 },
    { id: "n-9", title: "Style Table", tag: "CSS", x: 540, y: 136, w: 94, h: 44, colorIndex: 3, frameId: "f-3", locked: false, zOrder: 9 },
    { id: "n-10", title: "Arena Heap", tag: "MEM", x: 662, y: 136, w: 94, h: 44, colorIndex: 4, frameId: "f-3", locked: false, zOrder: 10 },
    { id: "n-11", title: "Touch HitTest", tag: "INP", x: 540, y: 244, w: 98, h: 44, colorIndex: 1, frameId: null, locked: false, zOrder: 11 },
    { id: "n-12", title: "Spring Kinetic", tag: "PHY", x: 662, y: 244, w: 98, h: 44, colorIndex: 0, frameId: null, locked: false, zOrder: 12 },
    { id: "n-13", title: "Snapshot Diff", tag: "GIT", x: 800, y: 74, w: 98, h: 44, colorIndex: 2, frameId: null, locked: false, zOrder: 13 },
    { id: "n-14", title: "HostOps Meter", tag: "PRF", x: 800, y: 136, w: 98, h: 44, colorIndex: 3, frameId: null, locked: false, zOrder: 14 },
    { id: "n-15", title: "WASM Core", tag: "SIM", x: 800, y: 244, w: 98, h: 44, colorIndex: 4, frameId: null, locked: false, zOrder: 15 },
    { id: "n-16", title: "EBOOT Runner", tag: "PSP", x: 540, y: 310, w: 98, h: 44, colorIndex: 1, frameId: null, locked: false, zOrder: 16 },
  ];

  const edges: EdgelessEdge[] = [
    { id: "e-1", fromId: "n-1", toId: "n-2" },
    { id: "e-2", fromId: "n-2", toId: "n-3" },
    { id: "e-3", fromId: "n-3", toId: "n-4" },
    { id: "e-4", fromId: "n-5", toId: "n-6" },
  ];

  return { frames, nodes, edges };
}

export function cloneScene(scene: EdgelessScene): EdgelessScene {
  return {
    frames: scene.frames.map((f) => ({ ...f })),
    nodes: scene.nodes.map((n) => ({ ...n })),
    edges: scene.edges.map((e) => ({ ...e })),
  };
}

export function worldToScreen(wx: number, wy: number, cam: EdgelessCamera): { x: number; y: number } {
  return {
    x: Math.round((wx - cam.cx) * cam.zoom),
    y: Math.round((wy - cam.cy) * cam.zoom),
  };
}

export function screenToWorld(sx: number, sy: number, cam: EdgelessCamera): { x: number; y: number } {
  return {
    x: Math.round(sx / cam.zoom + cam.cx),
    y: Math.round(sy / cam.zoom + cam.cy),
  };
}

export function worldRectToScreen(
  r: { x: number; y: number; w: number; h: number },
  cam: EdgelessCamera,
): Rect {
  const tl = worldToScreen(r.x, r.y, cam);
  return {
    x: tl.x,
    y: tl.y,
    w: Math.max(8, Math.round(r.w * cam.zoom)),
    h: Math.max(8, Math.round(r.h * cam.zoom)),
  };
}

export function rectIntersects(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function isVisibleInViewport(
  r: { x: number; y: number; w: number; h: number },
  cam: EdgelessCamera,
  vw = SCREEN_W,
  vh = SCREEN_H,
): boolean {
  const sr = worldRectToScreen(r, cam);
  return rectIntersects(sr, { x: -12, y: -12, w: vw + 24, h: vh + 24 });
}

/** Orthogonal 3-segment elbow connector in screen coordinates (2px thick horizontal/vertical bars). */
export function computeConnectorSegments(
  nodes: readonly EdgelessNode[],
  edge: EdgelessEdge,
  cam: EdgelessCamera,
): Rect[] {
  const from = nodes.find((n) => n.id === edge.fromId);
  const to = nodes.find((n) => n.id === edge.toId);
  if (!from || !to) return [];
  const a = worldToScreen(from.x + from.w, from.y + from.h / 2, cam);
  const b = worldToScreen(to.x, to.y + to.h / 2, cam);
  // Skip completely off-screen connectors
  const minX = Math.min(a.x, b.x);
  const maxX = Math.max(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxY = Math.max(a.y, b.y);
  if (maxX < -10 || minX > SCREEN_W + 10 || maxY < -10 || minY > SCREEN_H + 10) return [];

  const midX = Math.round((a.x + b.x) / 2);
  const segs: Rect[] = [];
  // Segment 1: horizontal from a.x to midX at y = a.y
  const x1 = Math.min(a.x, midX);
  const w1 = Math.max(2, Math.abs(midX - a.x));
  segs.push({ x: x1, y: a.y - 1, w: w1, h: 2 });
  // Segment 2: vertical at x = midX from a.y to b.y
  const y2 = Math.min(a.y, b.y);
  const h2 = Math.max(2, Math.abs(b.y - a.y));
  segs.push({ x: midX - 1, y: y2, w: 2, h: h2 });
  // Segment 3: horizontal from midX to b.x at y = b.y
  const x3 = Math.min(midX, b.x);
  const w3 = Math.max(2, Math.abs(b.x - midX));
  segs.push({ x: x3, y: b.y - 1, w: w3, h: 2 });
  return segs;
}

export function hitTestNode(
  nodes: readonly EdgelessNode[],
  sx: number,
  sy: number,
  cam: EdgelessCamera,
): EdgelessNode | null {
  const sorted = [...nodes].sort((a, b) => b.zOrder - a.zOrder);
  for (const n of sorted) {
    const r = worldRectToScreen(n, cam);
    if (sx >= r.x && sx < r.x + r.w && sy >= r.y && sy < r.y + r.h) return n;
  }
  return null;
}

export function hitTestFrameHeader(
  frames: readonly EdgelessFrame[],
  sx: number,
  sy: number,
  cam: EdgelessCamera,
): EdgelessFrame | null {
  for (let i = frames.length - 1; i >= 0; i--) {
    const f = frames[i]!;
    const r = worldRectToScreen(f, cam);
    const hdrH = Math.max(16, Math.round(FRAME_HEADER_H * cam.zoom));
    if (sx >= r.x && sx < r.x + r.w && sy >= r.y && sy < r.y + hdrH) return f;
  }
  return null;
}

export function findContainingFrame(
  frames: readonly EdgelessFrame[],
  node: { x: number; y: number; w: number; h: number },
): EdgelessFrame | null {
  const cx = node.x + node.w / 2;
  const cy = node.y + node.h / 2;
  for (let i = frames.length - 1; i >= 0; i--) {
    const f = frames[i]!;
    if (cx >= f.x && cx <= f.x + f.w && cy >= f.y && cy <= f.y + f.h) return f;
  }
  return null;
}

export function computeFitCamera(scene: EdgelessScene): EdgelessCamera {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const f of scene.frames) {
    minX = Math.min(minX, f.x);
    minY = Math.min(minY, f.y);
    maxX = Math.max(maxX, f.x + f.w);
    maxY = Math.max(maxY, f.y + f.h);
  }
  for (const n of scene.nodes) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + n.w);
    maxY = Math.max(maxY, n.y + n.h);
  }
  if (!Number.isFinite(minX)) return { cx: 0, cy: 0, zoom: 1.0 };
  const padX = 20;
  const padTop = 34;
  const padBottom = 42;
  const availW = SCREEN_W - padX * 2;
  const availH = SCREEN_H - padTop - padBottom;
  const rawZoom = Math.min(availW / Math.max(1, maxX - minX), availH / Math.max(1, maxY - minY));
  const zoom = Math.max(0.25, Math.min(1.0, Math.floor(rawZoom * 20) / 20));
  const cx = Math.round(minX - padX / zoom);
  const cy = Math.round(minY - padTop / zoom);
  return { cx, cy, zoom };
}

export function formatZoomPercent(zoom: number): string {
  return Math.round(zoom * 100) + "%";
}
`;

export const AFFINE_THEME_TS = `// Mac OS X Aqua studio visual tokens for AFFiNE Edgeless (pure static PocketJS Tailwind
// classes, zero PocketUI runtime overhead). Do not use single-side border-b/border-t/border-l.

export const AQUA_CANVAS = {
  root: "w-full h-full bg-[#eef2f7] overflow-hidden",
  frame: "absolute flex-col rounded-[7px] border border-[#b4bfd0] bg-[#ffffff] shadow overflow-hidden",
  frameHeader: "w-full flex-row items-center px-2 bg-gradient-to-b from-[#f2f2f2] via-[#dfdfdf] to-[#cacaca]",
  frameTitle: "text-[10px] font-bold text-[#141414]",
  card: "absolute flex-col rounded-[6px] border border-[#b4bfd0] shadow overflow-hidden items-start",
  cardSelected: "absolute flex-col rounded-[6px] border-2 border-[#2a5fb8] shadow-md overflow-hidden items-start",
  cardLinkSource: "absolute flex-col rounded-[6px] border-2 border-[#3b8ce6] shadow-md overflow-hidden items-start",
  cardLocked: "absolute flex-col rounded-[6px] border border-[#d97706] shadow overflow-hidden items-start",
  cardTagBox: "ml-1.5 mt-0.5 px-1 rounded-[3px]",
  marquee: "absolute rounded-[2px] bg-[#3b8ce6] border border-[#2a5fb8]",
  titlePill: "absolute rounded-[10px] border border-[#9a9a9a] bg-gradient-to-b from-[#f4f4f4] via-[#dcdcdc] to-[#c4c4c4] shadow flex-row items-center px-2",
  hudBar: "absolute rounded-[10px] border border-[#9a9a9a] bg-gradient-to-b from-[#f4f4f4] via-[#dcdcdc] to-[#c4c4c4] shadow-md",
  dockBar: "absolute rounded-[11px] border border-[#9a9a9a] bg-gradient-to-b from-[#f4f4f4] via-[#dcdcdc] to-[#c4c4c4] shadow-md",
  minimap: "absolute rounded-[6px] bg-[#e6edf5] border border-[#9aa8ba] shadow overflow-hidden",
  minimapViewport: "absolute rounded-[3px] bg-gradient-to-b from-[#9ccdf8] to-[#3b8ce6] border border-[#2b58a4]",
  pillGlass: "absolute rounded-[10px] border border-[#8c8c8c] bg-gradient-to-b from-[#fbfbfb] via-[#dcdcdc] to-[#ececec] items-center justify-center",
  pillGlassShadow: "absolute rounded-[10px] border border-[#8c8c8c] bg-gradient-to-b from-[#fbfbfb] via-[#dcdcdc] to-[#ececec] shadow items-center justify-center",
  pillBlue: "absolute rounded-[10px] border border-[#2b58a4] bg-gradient-to-b from-[#9ccdf8] via-[#3b8ce6] to-[#58a8f0] shadow items-center justify-center",
  pillNote: "absolute rounded-[10px] border border-[#5d9ae6] bg-gradient-to-b from-[#e4f2ff] via-[#c7e1ff] to-[#d8ebff] items-center justify-center",
  pillFrame: "absolute rounded-[10px] border border-[#9682e0] bg-gradient-to-b from-[#f3efff] via-[#dfd6ff] to-[#eae4ff] items-center justify-center",
  pillWarn: "absolute rounded-[10px] border border-[#b4690e] bg-gradient-to-b from-[#fde68a] via-[#f59e0b] to-[#d97706] items-center justify-center",
  zoomWell: "absolute rounded-[10px] bg-[#ffffff] border border-[#a8a8a8] items-center justify-center",
  textBold: "text-[10px] font-bold text-[#141414]",
  textSymbol: "text-xs font-bold text-[#141414]",
  textOnBlue: "text-[10px] font-bold text-white",
  textAccent: "text-[10px] font-bold text-[#1e5cb3]",
  textFrameAccent: "text-[10px] font-bold text-[#4c1d95]",
  textDanger: "text-[10px] font-bold text-[#c8281c]",
  connectorColor: "#7a8da6",
  connectorHighlight: "#2a5fb8",
  connectorDot: "#5a718f",
  connectorDotHighlight: "#3b8ce6",
} as const;
`;
