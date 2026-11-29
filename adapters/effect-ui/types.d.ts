// Clean declaration boundary for `@pocketjs/effect-ui-adapter` so app projects
// compiled with `exactOptionalPropertyTypes: true` (required by `@effect/ui`)
// get full strict typing without type-checking PocketJS internal `.ts` files.

import type * as Command from "@effect/ui/Command";
import type * as Component from "@effect/ui/Component";
import type * as Renderer from "@effect/ui/Renderer";
import type * as Subscription from "@effect/ui/Subscription";
import type * as View from "@effect/ui/View";
import type * as Context from "effect/Context";
import type * as Layer from "effect/Layer";

export interface NodeMirror {
  id: number;
  type: number;
  parent: NodeMirror | null;
  children: NodeMirror[];
  text?: string | undefined;
}

export type StyleObject = Readonly<Record<string, number | string>>;

export type EasingName = "linear" | "in" | "out" | "inOut" | "spring";

export interface AnimateOptions {
  readonly dur?: number | undefined;
  readonly delay?: number | undefined;
  readonly easing?: EasingName | undefined;
}

export interface GestureContact {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly startX: number;
  readonly startY: number;
  readonly dx: number;
  readonly dy: number;
  readonly fdx: number;
  readonly fdy: number;
  readonly vx: number;
  readonly vy: number;
  readonly downFrame: number;
  readonly hit?: number | undefined;
  readonly frames: number;
}

export interface GesturePinch {
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
  readonly cx: number;
  readonly cy: number;
  readonly span: number;
  readonly startSpan: number;
  readonly dspan: number;
  readonly fdspan: number;
}

export interface GestureRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface GestureRegion {
  readonly node?: (() => NodeMirror | null | undefined) | undefined;
  readonly rect?: (() => GestureRect | null | undefined) | undefined;
}

export interface GestureOptions {
  readonly axis?: "x" | "y" | "any" | undefined;
  readonly longPressSeconds?: number | undefined;
  readonly region?: GestureRegion | undefined;
  readonly onDown?: ((c: GestureContact) => void) | undefined;
  readonly onMove?: ((c: GestureContact) => void) | undefined;
  readonly onUp?: ((c: GestureContact) => void) | undefined;
  readonly onCancel?: ((c: GestureContact) => void) | undefined;
  readonly onTap?: ((c: GestureContact) => void) | undefined;
  readonly onLongPress?: ((c: GestureContact) => void) | undefined;
  readonly onPanStart?: ((c: GestureContact) => void) | undefined;
  readonly onPanMove?: ((c: GestureContact) => void) | undefined;
  readonly onPanEnd?: ((c: GestureContact) => void) | undefined;
  readonly onPinchStart?: ((p: GesturePinch) => void) | undefined;
  readonly onPinchMove?: ((p: GesturePinch) => void) | undefined;
  readonly onPinchEnd?: ((p: GesturePinch) => void) | undefined;
}

export interface GestureHandle {
  dispose(): void;
}

export interface ScrollerOptions {
  readonly max: () => number;
  readonly extent?: (() => number) | undefined;
  readonly initial?: number | undefined;
  readonly overscroll?: number | undefined;
  readonly decay?: ("normal" | "fast") | undefined;
  readonly onSettle?: ((offset: number) => void) | undefined;
}

export interface Scroller {
  offset(): number;
  velocity(): number;
  beginDrag(): void;
  drag(deltaPx: number): void;
  endDrag(releaseVelocity: number): void;
  scrollTo(to: number, opts?: { durMs?: number } | { immediate: true }): void;
  scrollBy(delta: number, opts?: { durMs?: number } | { immediate: true }): void;
  stop(): void;
  step(): void;
}

export interface PocketEvents {
  readonly press: undefined;
}

export type PocketTag = "view" | "text" | "image";

export declare namespace Pocket {
  export class Host extends Context.Service<
    Host,
    {
      readonly animate: (node: NodeMirror, prop: string, to: number | string, opts?: AnimateOptions) => void;
      readonly jump: (node: NodeMirror, prop: string, to: number | string) => void;
      readonly setTextContent: (node: NodeMirror, text: string) => void;
    }
  >() {}

  export class PocketElement<
    out Msg,
    out R = never,
    out Tag extends PocketTag = PocketTag,
  > extends View.ContainerBuilder<Msg, R, PocketEvents, NodeMirror, Tag> {
    declare readonly "~With"?: PocketElement<Msg, R | this["~Add"], Tag>;
    class(value: string | undefined): this;
    style(value: StyleObject | undefined): this;
    focusable(value?: boolean): this;
    debugName(name: string | undefined): this;
    src(value: string | undefined): this;
    nodeRef(fn: ((node: NodeMirror | null) => void) | undefined): this;
  }

  export interface Tags<Msg> {
    readonly view: View.Shorthand<PocketElement<Msg, never, "view">>;
    readonly text: View.Shorthand<PocketElement<Msg, never, "text">>;
    readonly image: View.Shorthand<PocketElement<Msg, never, "image">>;
  }

  export interface Elements extends View.Elements {
    readonly Tags: Tags<this["Msg"]>;
    readonly Host: Host;
  }

  export type H<Msg> = View.WithTags<Msg, unknown, Elements>;
  export const name: "pocket";
  export const vocabulary: View.Vocabulary<Elements>;
  export const component: Component.Define<Elements>;
  export function ref<K extends PocketTag = "view">(refName: string, _tag?: K): Renderer.Ref<NodeMirror>;
}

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

export declare const PocketSubscription: {
  onFrame<Msg>(key: string, handler: (buttons: number) => Msg | undefined): Subscription.Subscription<Msg>;
  gesture<Msg>(key: string, opts: PocketGestureSubscriptionOptions<Msg>): Subscription.Subscription<Msg>;
};

export declare const PocketCommand: {
  after<Msg>(seconds: number, message: Msg): Command.Command<Msg, never>;
  jump(ref: Renderer.Ref<NodeMirror>, prop: string, value: number | string): Command.Command<Component.Noop, never>;
  animate(ref: Renderer.Ref<NodeMirror>, prop: string, value: number | string, opts?: AnimateOptions): Command.Command<Component.Noop, never>;
};

export declare function mount<
  Name extends string,
  Props,
  Model,
  Msg,
  Events,
  V extends View.Elements,
>(
  component: Component.Members<Name, Props, Model, Msg, Events, Pocket.Host | never, V, any>,
  props: Props,
): () => void;

export declare function makeHost(): Renderer.Host<NodeMirror>;
export declare function layer(): Layer.Layer<Renderer.Renderer | Pocket.Host>;
export declare function createScroller(opts: ScrollerOptions): Scroller;
export declare function attachGesture(opts: GestureOptions): GestureHandle;
export declare function onFrame(cb: (buttons: number) => void): () => void;
export declare function animate(node: NodeMirror, prop: string, to: number | string, opts?: AnimateOptions): void;
export declare function jump(node: NodeMirror, prop: string, to: number | string): void;
export declare function cancelAnim(node: NodeMirror, prop?: string): void;
export declare function after(seconds: number, cb: () => void): () => void;
export declare function setTextContent(node: NodeMirror, text: string): void;
export declare function virtualFrame(): number;
export declare function virtualNow(): number;
export declare const SCREEN_W: number;
export declare const SCREEN_H: number;
export declare const BTN: {
  readonly SELECT: number;
  readonly START: number;
  readonly UP: number;
  readonly RIGHT: number;
  readonly DOWN: number;
  readonly LEFT: number;
  readonly LTRIGGER: number;
  readonly RTRIGGER: number;
  readonly TRIANGLE: number;
  readonly CIRCLE: number;
  readonly CROSS: number;
  readonly SQUARE: number;
};
