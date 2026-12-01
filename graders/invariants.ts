// Shared AX333 deterministic quality, geometry, theme, motion, and leak assertions.
// Used uniformly across all 4 benchmark graders (clear, linear, lody, affine).

import { fnv1a, type EvalSimWorld } from "../lib/sim-runner.ts";

export interface TreeNode {
  i?: number;
  t?: string;
  c?: string;
  x?: string;
  k?: TreeNode[];
}

export interface ScreenBox {
  nodeId: number;
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
}

export function collectClassStrings(node: unknown, out: string[] = []): string[] {
  if (!node || typeof node !== "object") return out;
  const n = node as TreeNode;
  if (typeof n.c === "string" && n.c.length > 0) out.push(n.c);
  if (Array.isArray(n.k)) {
    for (const child of n.k) collectClassStrings(child, out);
  }
  return out;
}

/** Average perceptual luminance (0..255) of an RGBA framebuffer (optionally cropped). */
export function averageLuminance(
  rgba: Uint8Array,
  width: number,
  height: number,
  rect?: { x: number; y: number; w: number; h: number },
): number {
  const x0 = Math.max(0, rect ? rect.x : 0);
  const y0 = Math.max(0, rect ? rect.y : 0);
  const x1 = Math.min(width, rect ? rect.x + rect.w : width);
  const y1 = Math.min(height, rect ? rect.y + rect.h : height);
  let sum = 0;
  let count = 0;
  for (let y = y0; y < y1; y += 2) {
    for (let x = x0; x < x1; x += 2) {
      const idx = (y * width + x) * 4;
      const r = rgba[idx] ?? 0;
      const g = rgba[idx + 1] ?? 0;
      const b = rgba[idx + 2] ?? 0;
      sum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
      count++;
    }
  }
  return count > 0 ? sum / count : 0;
}

/** Verify Windows 98 Classic theme compliance (light silver #c0c0c0 chrome + bevel-*). */
export function assertWin98Theme(world: EvalSimWorld, width: number, height: number): void {
  const classes = collectClassStrings(world.getTree()).join(" ");
  const hasBevel = /bevel-/.test(classes);
  const hasWin98Color = /#c0c0c0|#000080|#dfdfdf|#ffffe1/i.test(classes);
  if (!hasBevel || !hasWin98Color) {
    throw new Error(
      `Win98 theme non-compliant: missing WIN98 style tokens (hasBevel=${hasBevel}, hasWin98Color=${hasWin98Color})`,
    );
  }
  const rgba = world.render();
  const lum = averageLuminance(rgba, width, height);
  if (lum < 115) {
    throw new Error(
      `Win98 theme non-compliant: rendered viewport is too dark (avgLuminance=${lum.toFixed(1)}, expected >= 115 for #c0c0c0 chrome)`,
    );
  }
}

/** Verify Mac OS X Aqua light theme compliance (light studio/Finder surface + Aqua tokens). */
export function assertAquaTheme(world: EvalSimWorld, width: number, height: number): void {
  const classes = collectClassStrings(world.getTree()).join(" ");
  const hasAquaToken = /#e6edf5|#eef2f7|#ececec|#f5f7fa|#d4deea|#cbd6e2|bg-gradient-to-b/i.test(classes);
  if (!hasAquaToken) {
    throw new Error("Aqua theme non-compliant: missing Mac OS X Aqua light surface / gradient tokens");
  }
  const rgba = world.render();
  const lum = averageLuminance(rgba, width, height);
  if (lum < 135) {
    throw new Error(
      `Aqua theme non-compliant: rendered viewport is too dark (avgLuminance=${lum.toFixed(1)}, expected >= 135 for light Aqua surface)`,
    );
  }
}

/** Walk the entire rendered tree and compute screen-space bounding boxes for every node. */
export function collectScreenBoxes(
  world: EvalSimWorld,
  filter?: (node: TreeNode, box: ScreenBox) => boolean,
): ScreenBox[] {
  const tree = world.getTree() as TreeNode | null;
  if (!tree) return [];
  const out: ScreenBox[] = [];

  const walk = (node: TreeNode, ox: number, oy: number) => {
    let sx = ox;
    let sy = oy;
    let w = 0;
    let h = 0;
    if (typeof node.i === "number") {
      const b = world.getLayoutOf(node.i);
      if (b) {
        sx = ox + b[0];
        sy = oy + b[1];
        w = b[2];
        h = b[3];
        const sb: ScreenBox = {
          nodeId: node.i,
          x: sx,
          y: sy,
          w,
          h,
          ...(typeof node.x === "string" ? { text: node.x } : {}),
        };
        if (!filter || filter(node, sb)) out.push(sb);
      }
    }
    if (Array.isArray(node.k)) {
      for (const child of node.k) walk(child, sx, sy);
    }
  };
  walk(tree, 0, 0);
  return out;
}

/**
 * Find the screen-space layout box of the first text node containing `substr`
 * by summing parent-relative `getLayoutOf(id)` along its ancestor path.
 */
export function findTextScreenLayout(world: EvalSimWorld, substr: string): ScreenBox | null {
  const hits = collectScreenBoxes(
    world,
    (node) => typeof node.x === "string" && node.x.includes(substr),
  );
  return hits[0] ?? null;
}

/**
 * Find the screen-space bounding box of the smallest ancestor container (`w >= minW && h >= minH`)
 * wrapping the text node containing `substr` (e.g. a card, row, or button box).
 */
export function findAncestorBoxForText(
  world: EvalSimWorld,
  substr: string,
  minW = 40,
  minH = 18,
): ScreenBox | null {
  const tree = world.getTree() as TreeNode | null;
  if (!tree) return null;

  const findPath = (node: TreeNode, path: TreeNode[]): TreeNode[] | null => {
    const next = [...path, node];
    if (typeof node.x === "string" && node.x.includes(substr)) return next;
    if (Array.isArray(node.k)) {
      for (const child of node.k) {
        const hit = findPath(child, next);
        if (hit) return hit;
      }
    }
    return null;
  };

  const path = findPath(tree, []);
  if (!path) return null;

  let sx = 0;
  let sy = 0;
  const boxes: ScreenBox[] = [];
  for (const node of path) {
    if (typeof node.i !== "number") continue;
    const b = world.getLayoutOf(node.i);
    if (!b) continue;
    sx += b[0];
    sy += b[1];
    boxes.push({ nodeId: node.i, x: sx, y: sy, w: b[2], h: b[3] });
  }
  // Walk upward from the text node's parent to find the first card/row-sized box.
  for (let i = boxes.length - 2; i >= 0; i--) {
    const b = boxes[i]!;
    if (b.w >= minW && b.h >= minH) return b;
  }
  return boxes[boxes.length - 1] ?? null;
}

/** Count how many text nodes in the tree contain `substr`. */
export function countTextOccurrences(world: EvalSimWorld, substr: string): number {
  return collectScreenBoxes(
    world,
    (node) => typeof node.x === "string" && node.x.includes(substr),
  ).length;
}

/** Assert two bounding boxes do not overlap beyond `tolPx` pixels. */
export function assertBoxesDisjoint(
  a: ScreenBox,
  b: ScreenBox,
  label: string,
  tolPx = 1,
): void {
  const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (overlapX > tolPx && overlapY > tolPx) {
    throw new Error(
      `geometry overlap (${label}): boxA=(${a.x.toFixed(0)},${a.y.toFixed(0)},${a.w.toFixed(0)}x${a.h.toFixed(0)}) overlaps boxB=(${b.x.toFixed(0)},${b.y.toFixed(0)},${b.w.toFixed(0)}x${b.h.toFixed(0)}) by ${overlapX.toFixed(1)}x${overlapY.toFixed(1)}px`,
    );
  }
}

/** Assert a screen box lies inside viewport `(0..width, 0..height)` within `tolPx`. */
export function assertInsideViewport(
  box: ScreenBox,
  width: number,
  height: number,
  label: string,
  tolPx = 2,
): void {
  if (
    box.x < -tolPx ||
    box.y < -tolPx ||
    box.x + box.w > width + tolPx ||
    box.y + box.h > height + tolPx
  ) {
    throw new Error(
      `viewport clip (${label}): box=(${box.x.toFixed(0)},${box.y.toFixed(0)},${box.w.toFixed(0)}x${box.h.toFixed(0)}) outside ${width}x${height}`,
    );
  }
}

/**
 * Verify that thin orthogonal connector segments (`w <= 5` or `h <= 5`, length >= 6)
 * have at least one segment endpoint within `tolPx` of `cardBox`'s perimeter.
 */
export function assertConnectorTouchesBox(
  world: EvalSimWorld,
  cardBox: ScreenBox,
  label: string,
  tolPx = 14,
): void {
  const segs = collectScreenBoxes(
    world,
    (node, b) =>
      !node.x &&
      ((b.w >= 1 && b.w <= 5 && b.h >= 6) || (b.h >= 1 && b.h <= 5 && b.w >= 6)),
  );
  const nearBox = (px: number, py: number): boolean => {
    const cx = Math.max(cardBox.x, Math.min(px, cardBox.x + cardBox.w));
    const cy = Math.max(cardBox.y, Math.min(py, cardBox.y + cardBox.h));
    const dist = Math.hypot(px - cx, py - cy);
    return dist <= tolPx;
  };
  const touched = segs.some((s) => {
    const p1x = s.x;
    const p1y = s.y;
    const p2x = s.x + s.w;
    const p2y = s.y + s.h;
    return nearBox(p1x, p1y) || nearBox(p2x, p2y);
  });
  if (!touched) {
    throw new Error(
      `connector geometry invariant (${label}): no orthogonal connector segment touches card (${cardBox.x.toFixed(0)},${cardBox.y.toFixed(0)},${cardBox.w.toFixed(0)}x${cardBox.h.toFixed(0)}) within ${tolPx}px (found ${segs.length} thin segments)`,
    );
  }
}

/**
 * Verify zero timer/subscription/effect leaks: after settling, `frames` consecutive
 * idle frames must emit `<= maxOpsPerFrame` average HostOps.
 */
export async function assertIdleLeakFree(
  world: EvalSimWorld,
  idle: (frames: number) => Promise<void>,
  label: string,
  frames = 20,
  maxOpsPerFrame = 1,
): Promise<void> {
  await idle(6);
  world.resetOpCounts();
  await idle(frames);
  const counts = world.getOpCounts();
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const avg = total / frames;
  if (avg > maxOpsPerFrame) {
    throw new Error(
      `idle leak detected (${label}): ${avg.toFixed(2)} HostOps/f over ${frames} idle frames (limit ${maxOpsPerFrame}/f, ops=${JSON.stringify(counts)})`,
    );
  }
}

/**
 * Verify that an interaction produces real multi-frame animation rather than a
 * 1-frame snap (`immediate: true` / instant swap).
 */
export async function assertAnimatedTransition(
  world: EvalSimWorld,
  stepOneFrame: () => Promise<void>,
  trigger: () => Promise<void>,
  label: string,
  settleFrames = 22,
): Promise<void> {
  const preHash = fnv1a(world.render());
  world.resetOpCounts();
  await trigger();

  const distinctHashes = new Set<string>([String(preHash)]);
  let usedNativeAnimate = (world.getOpCounts().animate ?? 0) > 0;

  for (let f = 1; f <= settleFrames; f++) {
    await stepOneFrame();
    if ((world.getOpCounts().animate ?? 0) > 0) usedNativeAnimate = true;
    if (f === 1 || f === 3 || f === 6 || f === 10 || f === settleFrames) {
      distinctHashes.add(String(fnv1a(world.render())));
    }
  }

  if (!usedNativeAnimate && distinctHashes.size < 3) {
    throw new Error(
      `missing smooth animation for "${label}": neither native animate() was called nor >=3 distinct frames rendered (distinctFrames=${distinctHashes.size})`,
    );
  }
}
