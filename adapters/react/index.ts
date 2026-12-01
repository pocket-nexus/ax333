// Public PocketJS runtime bindings for React 19 apps.
// Uses real React 19 + react-reconciler over `@pocketjs/framework/adapter`.

import React, { useEffect, useRef } from "react";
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
import { pocketReconciler } from "./renderer.ts";

export interface PocketViewProps {
  class?: string;
  className?: string;
  style?: Record<string, number | string>;
  onPress?: () => void;
  focusable?: boolean;
  debugName?: string;
  nodeRef?: (node: NodeMirror | null) => void;
  children?: React.ReactNode;
}

export interface PocketTextProps {
  class?: string;
  className?: string;
  style?: Record<string, number | string>;
  debugName?: string;
  nodeRef?: (node: NodeMirror | null) => void;
  children?: React.ReactNode;
}

export interface PocketImageProps {
  class?: string;
  className?: string;
  src?: string;
  style?: Record<string, number | string>;
  debugName?: string;
  nodeRef?: (node: NodeMirror | null) => void;
}

export function View(props: PocketViewProps) {
  return React.createElement("view" as any, props);
}

export function Text(props: PocketTextProps) {
  return React.createElement("text" as any, props);
}

export function Image(props: PocketImageProps) {
  return React.createElement("image" as any, props);
}

function drainReconciler(): void {
  const rec = pocketReconciler as any;
  for (let i = 0; i < 6; i++) {
    rec.flushSyncWork();
    const ranPassive = Boolean(rec.flushPassiveEffects());
    rec.flushSyncWork();
    if (!ranPassive) break;
  }
}

export function mount(element: React.ReactElement | (() => React.ReactElement), opts: AdapterMountOptions = {}): () => void {
  return mountAdapter(
    (appRoot) => {
      const container = (pocketReconciler as any).createContainer(
        appRoot,
        0, // LegacyRoot for deterministic synchronous updates
        null,
        false,
        null,
        "",
        (err: unknown) => {
          console.error("React PocketJS recoverable error:", err);
        },
        null,
      );
      const tree = typeof element === "function" ? React.createElement(element) : element;
      (pocketReconciler as any).flushSyncFromReconciler(() => {
        (pocketReconciler as any).updateContainerSync(tree, container, null, null);
      });
      drainReconciler();
      return () => {
        (pocketReconciler as any).flushSyncFromReconciler(() => {
          (pocketReconciler as any).updateContainerSync(null, container, null, null);
        });
        drainReconciler();
      };
    },
    {
      ...opts,
      framework: "React 19",
      flush(run) {
        (pocketReconciler as any).flushSyncFromReconciler(run);
        drainReconciler();
      },
    },
  );
}

/** Register a per-frame callback whose closure stays fresh across React re-renders. */
export function useFrame(callback: (buttons: number) => void): void {
  const latest = useRef(callback);
  latest.current = callback;
  useEffect(() => onAdapterFrame((buttons) => latest.current(buttons)), []);
}

/** Register a PocketJS gesture recognizer scoped to the component lifetime. */
export function useGesture(opts: GestureOptions): void {
  const latest = useRef(opts);
  latest.current = opts;
  useEffect(() => {
    const initial = latest.current;
    const forwarded: GestureOptions = {
      ...(initial.axis !== undefined ? { axis: initial.axis } : {}),
      ...(initial.longPressSeconds !== undefined ? { longPressSeconds: initial.longPressSeconds } : {}),
      ...(initial.region
        ? {
            region: {
              ...(initial.region.node ? { node: () => latest.current.region?.node?.() } : {}),
              ...(initial.region.rect ? { rect: () => latest.current.region?.rect?.() } : {}),
            },
          }
        : {}),
      ...(initial.onDown ? { onDown: (c) => latest.current.onDown?.(c) } : {}),
      ...(initial.onMove ? { onMove: (c) => latest.current.onMove?.(c) } : {}),
      ...(initial.onUp ? { onUp: (c) => latest.current.onUp?.(c) } : {}),
      ...(initial.onCancel ? { onCancel: (c) => latest.current.onCancel?.(c) } : {}),
      ...(initial.onTap ? { onTap: (c) => latest.current.onTap?.(c) } : {}),
      ...(initial.onLongPress ? { onLongPress: (c) => latest.current.onLongPress?.(c) } : {}),
      ...(initial.onPanStart ? { onPanStart: (c) => latest.current.onPanStart?.(c) } : {}),
      ...(initial.onPanMove ? { onPanMove: (c) => latest.current.onPanMove?.(c) } : {}),
      ...(initial.onPanEnd ? { onPanEnd: (c) => latest.current.onPanEnd?.(c) } : {}),
      ...(initial.onPinchStart ? { onPinchStart: (p) => latest.current.onPinchStart?.(p) } : {}),
      ...(initial.onPinchMove ? { onPinchMove: (p) => latest.current.onPinchMove?.(p) } : {}),
      ...(initial.onPinchEnd ? { onPinchEnd: (p) => latest.current.onPinchEnd?.(p) } : {}),
    };
    const handle = attachGesture(forwarded);
    return () => handle.dispose();
  }, []);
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
