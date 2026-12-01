// Authentic distilled legacy React + LiveData + BlockSuite Edgeless surface slice from
// `https://github.com/toeverything/AFFiNE` (`packages/common/infra/src/livedata/`
// & `packages/frontend/core/src/blocksuite/edgeless/`) provided read-only in
// `legacy-affine/` as the identical brownfield migration input across all 8 frameworks.

export const LEGACY_AFFINE_FILES: Record<string, string> = {
  "legacy-affine/infra/livedata.ts": `// Legacy LiveData reactive primitive distilled from toeverything/AFFiNE
// packages/common/infra/src/livedata/livedata.ts & react.ts
import { useSyncExternalStore } from "react";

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

export function useLiveData<T>(liveData$: LiveData<T>): T {
  return useSyncExternalStore(
    (cb) => liveData$.subscribe(cb),
    () => liveData$.value,
  );
}
`,

  "legacy-affine/edgeless/gfx-controller.ts": `// Legacy BlockSuite GfxController distilled from toeverything/AFFiNE
// blocksuite/affine/std/gfx/viewport.ts & tool-controller.ts
import { LiveData } from "../infra/livedata.ts";

export type EdgelessTool = "select" | "hand" | "link";

export interface EdgelessCamera {
  cx: number;
  cy: number;
  zoom: number;
}

export class GfxViewportController {
  readonly camera$ = new LiveData<EdgelessCamera>({ cx: 0, cy: 0, zoom: 1.0 });
  readonly activeTool$ = new LiveData<EdgelessTool>("select");
  readonly selectedIds$ = new LiveData<string[]>([]);

  panBy(dxScreen: number, dyScreen: number): void {
    const c = this.camera$.value;
    this.camera$.next({
      cx: Math.round(c.cx - dxScreen / c.zoom),
      cy: Math.round(c.cy - dyScreen / c.zoom),
      zoom: c.zoom,
    });
  }

  setZoom(nextZoom: number): void {
    const c = this.camera$.value;
    const clamped = Math.max(0.25, Math.min(2.0, Math.round(nextZoom * 100) / 100));
    this.camera$.next({ ...c, zoom: clamped });
  }
}
`,

  "legacy-affine/edgeless/edgeless-canvas.tsx": `// Legacy React + BlockSuite Edgeless surface distilled from toeverything/AFFiNE
// packages/frontend/core/src/blocksuite/block-suite-editor/edgeless-editor.tsx
import React from "react";
import { useLiveData } from "../infra/livedata.ts";
import type { GfxViewportController } from "./gfx-controller.ts";
import type { EdgelessCamera, EdgelessScene } from "../../src/domain/edgeless-model.ts";

// Legacy reference sketch — implement exact projection, culling, hit-testing,
// and orthogonal connector routing in your workspace's framework!
function project(x: number, y: number, cam: EdgelessCamera) {
  return { x: Math.round((x - cam.cx) * cam.zoom), y: Math.round((y - cam.cy) * cam.zoom) };
}

export function EdgelessCanvas({
  scene,
  gfx,
}: {
  scene: EdgelessScene;
  gfx: GfxViewportController;
}) {
  const cam = useLiveData(gfx.camera$);
  const selectedIds = useLiveData(gfx.selectedIds$);

  return (
    <div className="affine-edgeless-root">
      {scene.frames.map((f) => {
        const p = project(f.x, f.y, cam);
        return (
          <div key={f.id} style={{ left: p.x, top: p.y, width: f.w * cam.zoom, height: f.h * cam.zoom }}>
            <span>{f.title}</span>
          </div>
        );
      })}
      {scene.nodes.map((n) => {
        const p = project(n.x, n.y, cam);
        return (
          <div key={n.id} data-selected={selectedIds.includes(n.id)} style={{ left: p.x, top: p.y }}>
            <span>{n.locked ? "[L] " : ""}{n.title}</span>
            <span>{n.tag}</span>
          </div>
        );
      })}
    </div>
  );
}
`,
};
