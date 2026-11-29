// Authentic distilled legacy React + LiveData + BlockSuite source slice from
// `https://github.com/toeverything/AFFiNE` (`packages/common/infra/src/livedata/`
// & `packages/frontend/core/src/modules/{workbench,editor}/`) provided read-only
// in `legacy-affine/` as the identical brownfield migration input across all 8 frameworks.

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

  "legacy-affine/modules/workbench/workbench.ts": `// Legacy Workbench entity distilled from toeverything/AFFiNE
// packages/frontend/core/src/modules/workbench/entities/workbench.ts
import { LiveData } from "../../infra/livedata.ts";

export type DocMode = "page" | "edgeless";

export interface WorkbenchViewState {
  docId: string;
  mode: DocMode;
}

export class Workbench {
  readonly sidebarOpen$ = new LiveData<boolean>(true);
  readonly favoritesOnly$ = new LiveData<boolean>(false);
  readonly activeDocId$ = new LiveData<string>("doc-1");
  readonly splitOpen$ = new LiveData<boolean>(false);
  readonly splitView$ = new LiveData<WorkbenchViewState>({ docId: "doc-2", mode: "page" });
  readonly commentDrawerOpen$ = new LiveData<boolean>(false);

  toggleSidebar(): void {
    this.sidebarOpen$.next(!this.sidebarOpen$.value);
  }

  toggleFavoritesOnly(): void {
    this.favoritesOnly$.next(!this.favoritesOnly$.value);
  }

  openDoc(docId: string): void {
    this.activeDocId$.next(docId);
  }

  toggleSplit(): void {
    this.splitOpen$.next(!this.splitOpen$.value);
  }
}
`,

  "legacy-affine/modules/editor/editor.ts": `// Legacy Editor entity distilled from toeverything/AFFiNE
// packages/frontend/core/src/modules/editor/entities/editor.ts
import { LiveData } from "../../infra/livedata.ts";
import type { DocMode } from "../workbench/workbench.ts";

export interface EdgelessViewport {
  centerX: number;
  centerY: number;
  zoom: number;
}

export class Editor {
  readonly mode$ = new LiveData<DocMode>("page");
  readonly readOnlyMode$ = new LiveData<boolean>(false);
  readonly selectedBlockId$ = new LiveData<string | null>(null);
  readonly viewport$ = new LiveData<EdgelessViewport>({ centerX: 0, centerY: 0, zoom: 1 });

  toggleMode(): void {
    this.mode$.next(this.mode$.value === "page" ? "edgeless" : "page");
  }

  toggleReadOnly(): void {
    this.readOnlyMode$.next(!this.readOnlyMode$.value);
  }
}
`,

  "legacy-affine/components/affine-workbench.tsx": `// Legacy React + useLiveData dual-mode workbench distilled from toeverything/AFFiNE
// packages/frontend/core/src/desktop/pages/workspace/detail-page/detail-page.tsx
import React from "react";
import { useLiveData } from "../infra/livedata.ts";
import type { AffineStore } from "../../src/domain/affine-store.ts";

export function AffineWorkbench({ store }: { store: AffineStore }) {
  const docs = useLiveData(store.docs$);
  const activeDocId = useLiveData(store.activeDocId$);
  const sidebarOpen = useLiveData(store.sidebarOpen$);
  const favoritesOnly = useLiveData(store.favoritesOnly$);
  const syncStatus = useLiveData(store.syncStatus$);
  const readOnly = useLiveData(store.readOnly$);
  const view = store.getDocView(activeDocId);
  const doc = docs.find((d) => d.id === activeDocId) ?? docs[0];

  const visibleDocs = favoritesOnly ? docs.filter((d) => d.favorite) : docs;

  return (
    <div className="affine-workbench">
      {sidebarOpen && (
        <aside>
          <button onClick={() => store.toggleFavoritesOnly()}>
            {favoritesOnly ? "Favorites" : "All Docs"}
          </button>
          {visibleDocs.map((d) => (
            <div key={d.id} onClick={() => store.setActiveDoc(d.id)}>
              {d.favorite ? "*" : " "} {d.title} ({d.blocks.length})
            </div>
          ))}
        </aside>
      )}
      <main>
        <header>
          <span>{doc.title}</span>
          <button onClick={() => store.toggleDocMode(doc.id)}>
            {view.mode === "page" ? "Page" : "Edgeless"}
          </button>
          <button onClick={() => store.triggerSync()}>{syncStatus}</button>
        </header>
        {view.mode === "page" ? (
          <section className="page-blocks">
            {doc.blocks.map((b) => (
              <div key={b.id} style={{ paddingLeft: b.depth * 14 }}>
                {b.kind === "checklist" ? (b.checked ? "[x] " : "[ ] ") : b.kind === "heading" ? "# " : "- "}
                {b.text}
              </div>
            ))}
          </section>
        ) : (
          <section className="edgeless-surface">
            <span>{Math.round(view.zoom * 100)}%</span>
            {doc.cards.map((c) => (
              <div key={c.id} style={{ left: c.x, top: c.y }}>
                {c.text}
              </div>
            ))}
          </section>
        )}
        <footer>
          <button disabled={readOnly} onClick={() => store.addBlock(doc.id)}>+ Block</button>
          <button onClick={() => store.undo()}>Undo</button>
          <button onClick={() => store.redo()}>Redo</button>
        </footer>
      </main>
    </div>
  );
}
`,
};
