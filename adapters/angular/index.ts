// Public PocketJS runtime bindings for Angular 22 (Zoneless + Signals + JIT).
//
// Uses real `@angular/core` + `@angular/compiler` + custom `PocketRendererFactory2`
// targeting `@pocketjs/framework/adapter` directly (zero browser DOM, zero Zone.js).

import "@angular/compiler";
import {
  ApplicationModule,
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  DOCUMENT,
  destroyPlatform,
  effect,
  ErrorHandler,
  importProvidersFrom,
  inject,
  NgZone,
  provideZonelessChangeDetection,
  RendererFactory2,
  Sanitizer,
  signal,
  computed,
  ɵINJECTOR_SCOPE,
  ɵINTERNAL_APPLICATION_ERROR_HANDLER,
  ɵinternalCreateApplication,
  ɵNoopNgZone,
  type Type,
} from "@angular/core";
import {
  after,
  animate,
  attachGesture,
  BTN,
  cancelAnim,
  createElement,
  createJumpBatch,
  createScrollerWith,
  ENUMS,
  getOps,
  hostViewport,
  insertNode,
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
  type NodeMirror,
  type Scroller,
  type ScrollerOptions,
  type ScrollerState,
} from "@pocketjs/framework/adapter";
import {
  createPocketDocument,
  PocketRendererFactory2,
  PocketSanitizer,
} from "./renderer.ts";

let activeAppRef: ApplicationRef | null = null;

/** Trigger synchronous change detection (also flushed automatically every PocketJS frame). */
export function flushAngular(): void {
  activeAppRef?.tick();
}

/**
 * Mount a standalone Angular 22 component onto PocketJS's native tree &
 * deterministic frame loop using zoneless signals + custom `RendererFactory2`.
 */
export function mount<T>(
  AppComponent: Type<T>,
  opts: AdapterMountOptions = {},
): () => void {
  return mountAdapter(
    (appRoot) => {
      const vp = hostViewport(getOps());
      const hostEl = createElement("view");
      setProp(hostEl, "style", { width: vp?.w ?? SCREEN_W, height: vp?.h ?? SCREEN_H }, undefined);
      insertNode(appRoot, hostEl);

      const pocketDoc = createPocketDocument(hostEl);
      let disposed = false;

      ɵinternalCreateApplication({
        rootComponent: AppComponent,
        appProviders: [
          { provide: ɵINJECTOR_SCOPE, useValue: "root" },
          provideZonelessChangeDetection(),
          { provide: NgZone, useClass: ɵNoopNgZone },
          { provide: ErrorHandler, useClass: ErrorHandler },
          {
            provide: ɵINTERNAL_APPLICATION_ERROR_HANDLER,
            useValue: (err: unknown) => {
              console.error("Angular 22 PocketJS error:", err);
            },
          },
          { provide: DOCUMENT, useValue: pocketDoc },
          { provide: RendererFactory2, useClass: PocketRendererFactory2 },
          { provide: Sanitizer, useClass: PocketSanitizer },
        ],
      })
        .then((appRef) => {
          if (disposed) {
            appRef.destroy();
            return;
          }
          activeAppRef = appRef;
          appRef.tick();
        })
        .catch((err) => {
          console.error("Angular 22 PocketJS bootstrap error:", err);
        });

      return () => {
        disposed = true;
        activeAppRef?.destroy();
        activeAppRef = null;
        try {
          destroyPlatform();
        } catch {}
      };
    },
    {
      ...opts,
      framework: "Angular 22",
      flush(run) {
        run();
        activeAppRef?.tick();
      },
    },
  );
}

/** Register a per-frame callback; auto-disposes when called inside an Angular injection context. */
export function onFrame(cb: (buttons: number) => void): () => void {
  const dispose = onAdapterFrame(cb);
  try {
    inject(DestroyRef).onDestroy(dispose);
  } catch {}
  return dispose;
}

/** Attach a PocketJS gesture recognizer; auto-disposes when called inside an Angular injection context. */
export function createGesture(opts: GestureOptions): GestureHandle {
  const handle = attachGesture(opts);
  try {
    inject(DestroyRef).onDestroy(() => handle.dispose());
  } catch {}
  return handle;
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
  attachGesture,
  BTN,
  cancelAnim,
  ChangeDetectionStrategy,
  Component,
  computed,
  createJumpBatch,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  ENUMS,
  getOps,
  hostViewport,
  inject,
  jump,
  PROP,
  pushTouchBlock,
  reportAppAction,
  SCREEN_H,
  SCREEN_W,
  setProp,
  setTextContent,
  signal,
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
