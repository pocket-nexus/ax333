// PocketJS element vocabulary for `@effect/ui`.
//
// Defines the typed PocketJS native-tree elements (`h.view`, `h.text`, `h.image`),
// the `Pocket.Host` service marker, `Pocket.component`, and `Pocket.ref`
// following the exact pattern of `@effect/ui/html` and `@effect/ui-opentui`.

import * as Component from "@effect/ui/Component";
import * as Renderer from "@effect/ui/Renderer";
import * as View from "@effect/ui/View";
import * as Context from "effect/Context";
import type { AnimateOptions, NodeMirror } from "@pocketjs/framework/adapter";

export type StyleObject = Readonly<Record<string, number | string>>;

export interface PocketEvents {
  readonly press: undefined;
}

export type PocketTag = "view" | "text" | "image";

export class Host extends Context.Service<
  Host,
  {
    readonly animate: (
      node: NodeMirror,
      prop: string,
      to: number | string,
      opts?: AnimateOptions,
    ) => void;
    readonly jump: (node: NodeMirror, prop: string, to: number | string) => void;
    readonly setTextContent: (node: NodeMirror, text: string) => void;
  }
>()("@pocketjs/effect-ui-adapter/Pocket/Host") {}

declare module "@effect/ui/Command" {
  interface FrameworkServices {
    readonly PocketHost: Host;
  }
}

export class PocketElement<
  out Msg,
  out R = never,
  out Tag extends PocketTag = PocketTag,
> extends View.ContainerBuilder<Msg, R, PocketEvents, NodeMirror, Tag> {
  declare readonly "~With"?: PocketElement<Msg, R | this["~Add"], Tag>;

  /** Set a compiled Tailwind utility class string on this native node. */
  class(value: string | undefined): this {
    return this.attr("class", value);
  }

  /** Set inline PocketJS style props (translateX, translateY, opacity, gradFrom, gradTo, height, scale, scaleX, rotateX, perspective, zIndex, bgColor, ...). */
  style(value: StyleObject | undefined): this {
    return this.prop("style", value);
  }

  /** Mark this node focusable for button/d-pad navigation. */
  focusable(value = true): this {
    return this.prop("focusable", value);
  }

  /** Set DevTools semantic name on this node. */
  debugName(name: string | undefined): this {
    return this.attr("debugName", name);
  }

  /** Image texture key (`<image src="...">`). */
  src(value: string | undefined): this {
    return this.attr("src", value);
  }

  /** Direct callback ref receiving the underlying PocketJS NodeMirror. */
  nodeRef(fn: ((node: NodeMirror | null) => void) | undefined): this {
    return this.prop("nodeRef", fn);
  }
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

export const Elements: Elements | undefined = undefined;

export const name = "pocket";

const makeTags = (): Readonly<Record<string, any>> => ({
  view: View.shorthand(new PocketElement<any, never, "view">("view")),
  text: View.shorthand(new PocketElement<any, never, "text">("text")),
  image: View.shorthand(new PocketElement<any, never, "image">("image")),
});

export const tags: Readonly<Record<string, any>> = makeTags();

export const vocabulary: View.Vocabulary<Elements> = {
  name,
  tags,
  textParents: ["text"],
};

/** Define an `@effect/ui` component using PocketJS native-tree elements (`h.view`, `h.text`, `h.image`). */
export const component: Component.Define<Elements> = Component.withElements(vocabulary);

/** Declare a typed ref to a PocketJS native NodeMirror for use with `PocketCommand` / `Renderer.Refs`. */
export const ref = <K extends PocketTag = "view">(
  refName: string,
  _tag?: K,
): Renderer.Ref<NodeMirror> => Renderer.ref<NodeMirror>(refName);
