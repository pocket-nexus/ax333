// Public PocketJS runtime bindings for @rezor/web apps.
// Runs the authentic @rezor/web compiled-template + React-hooks runtime
// directly over `@pocketjs/framework/adapter`.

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
import { installRezorDom, patchNodeForFragment } from "./dom.ts";
import {
  component as rawComponent,
  Fragment as rawFragment,
  flushSync as rawFlushSync,
  isPure as rawIsPure,
  mount as rawMount,
  pure as rawPure,
  useCallback as rawUseCallback,
  useEffect as rawUseEffect,
  useEffectEvent as rawUseEffectEvent,
  useLayoutEffect as rawUseLayoutEffect,
  useMemo as rawUseMemo,
  useReducer as rawUseReducer,
  useRef as rawUseRef,
  useState as rawUseState,
} from "./runtime.js";

installRezorDom();

export type RezorComponent<Props extends Record<string, any> = Record<string, never>> = {
  readonly __rezorComponent?: Props;
  (props: Props): unknown;
};

export interface RefObject<T> {
  current: T;
}

export function component<
  Props extends Record<string, any> = Record<string, never>,
  State extends Record<string, any> = Record<string, never>,
>(
  render: (props: Props) => State,
  view: ($: State & { readonly props: Props }) => unknown,
): RezorComponent<Props> {
  return rawComponent(render, view) as RezorComponent<Props>;
}

export function Fragment(props: { key?: string | number | null; children?: unknown }): unknown {
  return rawFragment(props);
}

export function pure<T extends (...args: any[]) => any>(fn: T): T {
  return rawPure(fn) as T;
}

export function isPure(value: unknown): boolean {
  return rawIsPure(value);
}

export function flushSync<T>(fn?: () => T): T {
  return rawFlushSync(fn) as T;
}

export function useState<T>(initial: T | (() => T)): [T, (next: T | ((prev: T) => T)) => void] {
  return rawUseState(initial) as [T, (next: T | ((prev: T) => T)) => void];
}

export function useReducer<S, A>(
  reducer: (state: S, action: A) => S,
  initialArg: S,
): [S, (action: A) => void];
export function useReducer<S, A, I>(
  reducer: (state: S, action: A) => S,
  initialArg: I,
  init: (arg: I) => S,
): [S, (action: A) => void];
export function useReducer(reducer: any, initialArg: any, init?: any): [any, (action: any) => void] {
  return rawUseReducer(reducer, initialArg, init) as [any, (action: any) => void];
}

export function useRef<T>(initial: T): RefObject<T> {
  return rawUseRef(initial) as RefObject<T>;
}

export function useMemo<T>(factory: () => T, deps: readonly unknown[]): T {
  return rawUseMemo(factory, deps) as T;
}

export function useCallback<T extends (...args: any[]) => any>(fn: T, deps: readonly unknown[]): T {
  return rawUseCallback(fn, deps) as T;
}

export function useEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void {
  rawUseEffect(effect, deps);
}

export function useLayoutEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void {
  rawUseLayoutEffect(effect, deps);
}

export function useEffectEvent<T extends (...args: any[]) => any>(fn: T): T {
  return rawUseEffectEvent(fn) as T;
}

export function mount<Props extends Record<string, any> = Record<string, never>>(
  Comp: RezorComponent<Props>,
  props?: Props,
  opts: AdapterMountOptions = {},
): () => void {
  return mountAdapter(
    (appRoot) => {
      installRezorDom();
      patchNodeForFragment(appRoot);
      const handle = rawMount(Comp, appRoot, props ?? {});
      rawFlushSync();
      return () => {
        handle.unmount();
        rawFlushSync();
      };
    },
    {
      ...opts,
      framework: "Rezor",
      flush(run) {
        run();
        rawFlushSync();
      },
    },
  );
}

/** Register a per-frame callback whose closure stays fresh across Rezor re-renders. */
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
  attachGesture as createGesture,
  BTN,
  cancelAnim,
  createJumpBatch,
  ENUMS,
  hostViewport,
  jump,
  onAdapterFrame as onFrame,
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
