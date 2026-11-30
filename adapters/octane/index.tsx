// Public PocketJS runtime bindings for Octane apps.
// Built on `@pocketjs/framework/adapter` and Octane's universal compiler/driver.

import { useEffect, useRef } from "octane";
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
import {
  defineUniversalComponent,
  flushUniversalSync,
  OCTANE_RENDERER_ID,
  render as renderOctane,
  universalPlan,
  universalValue,
  type OctaneRenderRoot,
} from "./renderer.ts";

const RENDERER_MODULE = "@pocketjs/octane-adapter/renderer";

type StyleObject = Record<string, number | string>;
type NodeRef = ((node: NodeMirror | null) => void) | { current: NodeMirror | null } | undefined;

export interface ViewProps {
  class?: string;
  className?: string;
  style?: StyleObject;
  onPress?: () => void;
  focusable?: boolean;
  debugName?: string;
  nodeRef?: NodeRef;
  key?: string | number;
  children?: any;
}

export interface TextProps {
  class?: string;
  className?: string;
  style?: StyleObject;
  debugName?: string;
  nodeRef?: NodeRef;
  key?: string | number;
  children?: any;
}

export interface ImageProps {
  class?: string;
  className?: string;
  src?: string;
  style?: StyleObject;
  debugName?: string;
  nodeRef?: NodeRef;
  key?: string | number;
}

function normalizeClassValue(value: unknown): unknown {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return Object.entries(value)
      .filter(([, active]) => !!active)
      .map(([name]) => name)
      .join(" ");
  }
  if (!Array.isArray(value)) return value;
  return value
    .map((part) => normalizeClassValue(part))
    .filter((part): part is string => typeof part === "string" && part.length > 0)
    .join(" ");
}

function hostProps(props: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(props)) {
    if (key === "children" || key === "key") continue;
    const value = props[key];
    if (value === undefined) continue;
    if (key === "className") {
      if (out.class === undefined) out.class = normalizeClassValue(value);
    } else if (key === "class") {
      out.class = normalizeClassValue(value);
    } else if (key === "nodeRef") {
      if (out.ref === undefined) out.ref = value;
    } else {
      out[key] = value;
    }
  }
  return out;
}

function primitive<P extends object>(tag: "view" | "text" | "image"): (props: P) => any {
  const plan = universalPlan(OCTANE_RENDERER_ID, {
    kind: "host",
    type: tag,
    propsSlot: 0,
    children: [{ kind: "slot", slot: 1 }],
  });
  return defineUniversalComponent(
    OCTANE_RENDERER_ID,
    (props: Record<string, unknown>) => universalValue(plan, [hostProps(props), props.children]),
    { module: RENDERER_MODULE },
  ) as unknown as (props: P) => any;
}

export const View = primitive<ViewProps>("view");
export const Text = primitive<TextProps>("text");
export const Image = primitive<ImageProps>("image");

export function mount(code: OctaneRenderRoot, opts: AdapterMountOptions = {}): () => void {
  return mountAdapter(
    (appRoot) => {
      let dispose: (() => void) | undefined;
      flushUniversalSync(() => {
        dispose = renderOctane(code, appRoot);
      });
      return () => dispose?.();
    },
    {
      ...opts,
      framework: "Octane",
      flush(run) {
        flushUniversalSync(run);
      },
    },
  );
}

/** Register a per-frame callback whose closure stays fresh across Octane re-renders. */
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
      surface: initial.surface,
      axis: initial.axis,
      tapSlop: initial.tapSlop,
      panSlop: initial.panSlop,
      pinchSlop: initial.pinchSlop,
      longPressSeconds: initial.longPressSeconds,
      allowWhenBlocked: initial.allowWhenBlocked,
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

export function createGesture(opts: GestureOptions): GestureHandle {
  return attachGesture(opts);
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
  type OctaneRenderRoot,
  type Scroller,
  type ScrollerOptions,
  type ScrollerState,
};
