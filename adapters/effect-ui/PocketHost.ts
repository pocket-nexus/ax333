// PocketJS native-tree Host, Subscriptions, and Commands for `@effect/ui`.
//
// Bridges `@effect/ui`'s Renderer.Host<NodeMirror> directly onto PocketJS's
// public `@pocketjs/framework/adapter` (zero DOM, zero virtual DOM bridge hacks).

import * as Command from "@effect/ui/Command";
import * as Component from "@effect/ui/Component";
import * as Renderer from "@effect/ui/Renderer";
import * as Subscription from "@effect/ui/Subscription";
import type * as View from "@effect/ui/View";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Scheduler from "effect/Scheduler";
import * as Schema from "effect/Schema";
import * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";
import {
  after,
  animate,
  attachGesture,
  createElement,
  createScrollerWith,
  createTextNode,
  getNextSibling,
  getParentNode,
  insertNode,
  jump,
  mountAdapter,
  onAdapterFrame,
  registerPress,
  removeNode,
  replaceText,
  setProp,
  setTextContent,
  type AdapterMountOptions,
  type AnimateOptions,
  type GestureContact,
  type GestureOptions,
  type GesturePinch,
  type GestureRegion,
  type NodeMirror,
  type Scroller,
  type ScrollerOptions,
} from "@pocketjs/framework/adapter";
import * as Pocket from "./Pocket.ts";

/**
 * Create an `@effect/ui` `Renderer.Host<NodeMirror>` backed by PocketJS's
 * native tree.
 */
export function makeHost(): Renderer.Host<NodeMirror> {
  const nodeRefCallbacks = new WeakMap<NodeMirror, (node: NodeMirror | null) => void>();
  const prevProps = new WeakMap<NodeMirror, Record<string, unknown>>();

  const getPrev = (node: NodeMirror): Record<string, unknown> => {
    let rec = prevProps.get(node);
    if (!rec) {
      rec = {};
      prevProps.set(node, rec);
    }
    return rec;
  };

  return {
    createElement(tag: string): NodeMirror {
      return createElement(tag);
    },

    createText(text: string): NodeMirror {
      return createTextNode(text);
    },

    setText(node: NodeMirror, text: string): void {
      replaceText(node, text);
    },

    setAttr(node: NodeMirror, name: string, value: string | undefined): void {
      const prev = getPrev(node);
      if (name === "class" || name === "className" || name === "src" || name === "debugName" || name === "sprite") {
        setProp(node, name, value, prev[name]);
        prev[name] = value;
      }
    },

    setProp(node: NodeMirror, name: string, value: unknown): void {
      const prev = getPrev(node);
      if (name === "nodeRef") {
        const fn = typeof value === "function" ? (value as (n: NodeMirror | null) => void) : undefined;
        const old = nodeRefCallbacks.get(node);
        if (old !== fn) {
          if (fn) {
            nodeRefCallbacks.set(node, fn);
            fn(node);
          } else {
            nodeRefCallbacks.delete(node);
          }
        }
        return;
      }
      if (name === "style" || name === "focusable" || name === "class" || name === "src" || name === "frameStep" || name === "debugName") {
        setProp(node, name, value, prev[name]);
        prev[name] = value;
      }
    },

    insertBefore(parent: NodeMirror, node: NodeMirror, ref: NodeMirror | undefined): void {
      insertNode(parent, node, ref ?? null);
    },

    remove(node: NodeMirror): void {
      const cb = nodeRefCallbacks.get(node);
      if (cb) {
        cb(null);
        nodeRefCallbacks.delete(node);
      }
      if (node.parent) removeNode(node.parent, node);
    },

    parentOf(node: NodeMirror): NodeMirror | undefined {
      return getParentNode(node);
    },

    nextOf(node: NodeMirror): NodeMirror | undefined {
      return getNextSibling(node);
    },

    setEvents(
      node: NodeMirror,
      handlers: Readonly<Record<string, View.Handler<unknown, any>>>,
      dispatch: Renderer.Dispatch,
      _options: Readonly<Record<string, View.EventOptions>>,
    ): void {
      const pressHandler = handlers.press;
      if (pressHandler !== undefined) {
        registerPress(node, () => {
          dispatch("press", pressHandler, undefined);
        });
      } else {
        registerPress(node, undefined);
      }
    },

    elements: [Pocket.name],
    controlled: new Set<string>(),
    runsMounts: true,
  };
}

export const pocketHostService = {
  animate: (node: NodeMirror, prop: string, to: number | string, opts?: AnimateOptions) =>
    animate(node, prop as never, to, opts),
  jump: (node: NodeMirror, prop: string, to: number | string) =>
    jump(node, prop as never, to),
  setTextContent: (node: NodeMirror, text: string) => setTextContent(node, text),
};

export const layer = (): Layer.Layer<Renderer.Renderer | Pocket.Host> =>
  Layer.mergeAll(
    Renderer.layer(makeHost()),
    Layer.succeed(Pocket.Host, pocketHostService),
    Layer.succeed(Scheduler.Scheduler, new Scheduler.MixedScheduler("sync")),
  );

/**
 * Mount a PocketJS `@effect/ui` root component onto PocketJS's deterministic
 * runtime (`mountAdapter`).
 */
export function mount<
  Name extends string,
  Props,
  Model,
  Msg,
  Events,
  V extends View.Elements,
>(
  component: Component.Members<Name, Props, Model, Msg, Events, Pocket.Host | never, V, any>,
  props: Props,
  opts: AdapterMountOptions = {},
): () => void {
  const syncScheduler = new Scheduler.MixedScheduler("sync");
  return mountAdapter(
    (appRoot) => {
      const scope = Effect.runSync(Scope.make());
      const hostLayer = Layer.mergeAll(
        Renderer.layer(makeHost()),
        Layer.succeed(Pocket.Host, pocketHostService),
        Layer.succeed(Scheduler.Scheduler, syncScheduler),
      );
      const mountProgram = Renderer.mount(component as any, props, appRoot).pipe(
        Effect.provide(hostLayer),
        Scope.provide(scope),
      );
      const fiber = Effect.runFork(mountProgram as Effect.Effect<any, never, never>);
      return () => {
        Effect.runFork(Fiber.interrupt(fiber));
        Effect.runFork(Scope.close(scope, undefined as any));
      };
    },
    {
      ...opts,
      framework: "Effect UI",
    },
  );
}

// ---------------------------------------------------------------------------
// Effect UI Subscriptions over PocketJS's deterministic frame & gesture loop
// ---------------------------------------------------------------------------

export interface PocketGestureSubscriptionOptions<Msg> {
  readonly axis?: "x" | "y" | "any" | undefined;
  readonly longPressSeconds?: number | undefined;
  readonly region?: GestureRegion | undefined;
  readonly onDown?: ((c: GestureContact) => Msg | undefined) | undefined;
  readonly onMove?: ((c: GestureContact) => Msg | undefined) | undefined;
  readonly onUp?: ((c: GestureContact) => Msg | undefined) | undefined;
  readonly onCancel?: ((c: GestureContact) => Msg | undefined) | undefined;
  readonly onTap?: ((c: GestureContact) => Msg | undefined) | undefined;
  readonly onLongPress?: ((c: GestureContact) => Msg | undefined) | undefined;
  readonly onPanStart?: ((c: GestureContact) => Msg | undefined) | undefined;
  readonly onPanMove?: ((c: GestureContact) => Msg | undefined) | undefined;
  readonly onPanEnd?: ((c: GestureContact) => Msg | undefined) | undefined;
  readonly onPinchStart?: ((p: GesturePinch) => Msg | undefined) | undefined;
  readonly onPinchMove?: ((p: GesturePinch) => Msg | undefined) | undefined;
  readonly onPinchEnd?: ((p: GesturePinch) => Msg | undefined) | undefined;
}

export const PocketSubscription = {
  /** Subscribe to every PocketJS virtual frame (`onAdapterFrame`). Return `undefined` to skip emitting a message on quiet frames. */
  onFrame<Msg>(
    key: string,
    handler: (buttons: number) => Msg | undefined,
  ): Subscription.Subscription<Msg> {
    const stream = Stream.callback<Msg>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          onAdapterFrame((buttons) => {
            const msg = handler(buttons);
            if (msg !== undefined) Queue.offerUnsafe(queue, msg);
          }),
        ),
        (dispose) => Effect.sync(dispose),
      ),
    );
    return Subscription.make(key, stream);
  },

  /** Subscribe to a PocketJS gesture recognizer (`attachGesture`), emitting messages into `update`. */
  gesture<Msg>(
    key: string,
    opts: PocketGestureSubscriptionOptions<Msg>,
  ): Subscription.Subscription<Msg> {
    const stream = Stream.callback<Msg>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const emit = (msg: Msg | undefined) => {
            if (msg !== undefined) Queue.offerUnsafe(queue, msg);
          };
          const gOpts: GestureOptions = {
            ...(opts.axis !== undefined ? { axis: opts.axis } : {}),
            ...(opts.longPressSeconds !== undefined ? { longPressSeconds: opts.longPressSeconds } : {}),
            ...(opts.region !== undefined ? { region: opts.region } : {}),
            ...(opts.onDown ? { onDown: (c) => emit(opts.onDown!(c)) } : {}),
            ...(opts.onMove ? { onMove: (c) => emit(opts.onMove!(c)) } : {}),
            ...(opts.onUp ? { onUp: (c) => emit(opts.onUp!(c)) } : {}),
            ...(opts.onCancel ? { onCancel: (c) => emit(opts.onCancel!(c)) } : {}),
            ...(opts.onTap ? { onTap: (c) => emit(opts.onTap!(c)) } : {}),
            ...(opts.onLongPress ? { onLongPress: (c) => emit(opts.onLongPress!(c)) } : {}),
            ...(opts.onPanStart ? { onPanStart: (c) => emit(opts.onPanStart!(c)) } : {}),
            ...(opts.onPanMove ? { onPanMove: (c) => emit(opts.onPanMove!(c)) } : {}),
            ...(opts.onPanEnd ? { onPanEnd: (c) => emit(opts.onPanEnd!(c)) } : {}),
            ...(opts.onPinchStart ? { onPinchStart: (p) => emit(opts.onPinchStart!(p)) } : {}),
            ...(opts.onPinchMove ? { onPinchMove: (p) => emit(opts.onPinchMove!(p)) } : {}),
            ...(opts.onPinchEnd ? { onPinchEnd: (p) => emit(opts.onPinchEnd!(p)) } : {}),
          };
          return attachGesture(gOpts);
        }),
        (handle) => Effect.sync(() => handle.dispose()),
      ),
    );
    return Subscription.make(key, stream);
  },
};

// ---------------------------------------------------------------------------
// Effect UI Commands over PocketJS's deterministic virtual clock & animations
// ---------------------------------------------------------------------------

const AfterCommand = Command.make(
  "pocket/After",
  { args: { seconds: Schema.Number } },
  ({ seconds }) =>
    Effect.callback<void>((resume) => {
      const cancel = after(seconds, () => resume(Effect.void));
      return Effect.sync(cancel);
    }),
);

const JumpRefCommand = Command.make(
  "pocket/JumpRef",
  {
    args: {
      ref: Renderer.Ref,
      prop: Schema.String,
      value: Schema.Union([Schema.Number, Schema.String]),
    },
  },
  ({ ref, prop, value }) =>
    Effect.gen(function* () {
      const refs = yield* Renderer.Refs;
      const node = yield* refs.lookup(ref as Renderer.Ref<NodeMirror>);
      if (Option.isSome(node)) {
        jump(node.value, prop as never, value);
      }
      return Component.noop;
    }),
);

const AnimateRefCommand = Command.make(
  "pocket/AnimateRef",
  {
    args: {
      ref: Renderer.Ref,
      prop: Schema.String,
      value: Schema.Union([Schema.Number, Schema.String]),
      dur: Schema.Number,
      easing: Schema.String,
    },
  },
  ({ ref, prop, value, dur, easing }) =>
    Effect.gen(function* () {
      const refs = yield* Renderer.Refs;
      const node = yield* refs.lookup(ref as Renderer.Ref<NodeMirror>);
      if (Option.isSome(node)) {
        animate(node.value, prop as never, value, { dur, easing: easing as any });
      }
      return Component.noop;
    }),
);

export const PocketCommand = {
  /** Schedule a message after `seconds` of PocketJS deterministic virtual time (`clock.ts after()`). */
  after<Msg>(seconds: number, message: Msg) {
    return Command.map(AfterCommand.make({ seconds }), () => message);
  },

  /** Jump a native property on a ref'd node immediately (zero re-render). */
  jump(ref: Renderer.Ref<NodeMirror>, prop: string, value: number | string) {
    return JumpRefCommand.make({ ref: ref as Renderer.Ref<any>, prop, value });
  },

  /** Animate a native property on a ref'd node via PocketJS's Rust animator. */
  animate(
    ref: Renderer.Ref<NodeMirror>,
    prop: string,
    value: number | string,
    opts?: { dur?: number; easing?: string },
  ) {
    return AnimateRefCommand.make({
      ref: ref as Renderer.Ref<any>,
      prop,
      value,
      dur: opts?.dur ?? 220,
      easing: opts?.easing ?? "out",
    });
  },
};

/** Create a PocketJS kinetic scroller (framework-neutral helper). */
export function createScroller(opts: ScrollerOptions): Scroller {
  return createScrollerWith((initial) => {
    let value = initial;
    return [() => value, (next) => { value = next; }] as const;
  }, opts);
}
