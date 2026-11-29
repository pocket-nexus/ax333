// Public PocketJS runtime bindings for Svelte 5 apps.
//
// Built exclusively on top of `@pocketjs/framework/adapter` and Svelte 5's
// official custom renderer (`svelte/renderer`).

import { flushSync, mount as svelteMount, onDestroy, unmount as svelteUnmount } from "svelte";
import type { Component } from "svelte";
import pocketRenderer from "./renderer.ts";
import {
  after,
  animate,
  attachGesture,
  BTN,
  cancelAnim,
  createJumpBatch,
  createScrollerWith,
  ENUMS,
  hostViewport,
  jump,
  mountAdapter,
  onAdapterFrame,
  PROP,
  pushTouchBlock,
  reportAppAction,
  SCREEN_H,
  SCREEN_W,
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

export function mount<P extends Record<string, any> = Record<string, never>>(
  App: Component<P>,
  props?: P,
  opts: AdapterMountOptions = {},
): () => void {
  return mountAdapter(
    (appRoot) => {
      const instance = svelteMount(App, {
        target: appRoot as unknown as Element,
        props: (props ?? {}) as P,
        renderer: pocketRenderer,
      } as any);
      flushSync();
      return () => {
        svelteUnmount(instance);
      };
    },
    {
      ...opts,
      framework: "Svelte 5",
      flush(run) {
        run();
        flushSync();
      },
    },
  );
}

/** Register a per-frame callback; auto-disposes when called inside a Svelte component. */
export function onFrame(cb: (buttons: number) => void): () => void {
  const dispose = onAdapterFrame(cb);
  try {
    onDestroy(dispose);
  } catch {
    // Called outside component init; caller owns disposal or reset happens on unmount.
  }
  return dispose;
}

/** Attach a PocketJS gesture recognizer; auto-disposes when called inside a Svelte component. */
export function createGesture(opts: GestureOptions): GestureHandle {
  const handle = attachGesture(opts);
  try {
    onDestroy(() => handle.dispose());
  } catch {
    // Outside component init
  }
  return handle;
}

/** Create a PocketJS kinetic scroller (call scroller.step() inside onFrame). */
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
  createJumpBatch,
  ENUMS,
  hostViewport,
  jump,
  PROP,
  pushTouchBlock,
  reportAppAction,
  SCREEN_H,
  SCREEN_W,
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
  type NodeMirror,
  type Scroller,
  type ScrollerOptions,
  type ScrollerState,
};
