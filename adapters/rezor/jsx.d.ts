// JSX intrinsic element & fragment types for PocketJS + @rezor/web.

import type { NodeMirror } from "@pocketjs/framework/adapter";

type RezorRef<T = NodeMirror> = ((node: T | null) => void) | { current: T | null };
type RezorStyleValue = Record<string, number | string | undefined | false | null>;
type RezorClassValue =
  | string
  | false
  | null
  | undefined
  | RezorClassValue[]
  | Record<string, unknown>;

declare global {
  namespace JSX {
    type Element = unknown;
    type Children = unknown;
    interface ElementChildrenAttribute {
      children: {};
    }
    interface IntrinsicAttributes {
      key?: string | number | null;
    }
    interface IntrinsicElements {
      view: {
        class?: RezorClassValue;
        className?: RezorClassValue;
        style?: RezorStyleValue;
        onPress?: () => void;
        focusable?: boolean;
        debugName?: string;
        ref?: RezorRef<NodeMirror>;
        nodeRef?: RezorRef<NodeMirror>;
        key?: string | number | null;
        children?: unknown;
      };
      text: {
        class?: RezorClassValue;
        className?: RezorClassValue;
        style?: RezorStyleValue;
        debugName?: string;
        ref?: RezorRef<NodeMirror>;
        nodeRef?: RezorRef<NodeMirror>;
        key?: string | number | null;
        children?: unknown;
      };
      image: {
        class?: RezorClassValue;
        className?: RezorClassValue;
        src?: string;
        sprite?: string;
        frameStep?: number;
        style?: RezorStyleValue;
        debugName?: string;
        ref?: RezorRef<NodeMirror>;
        nodeRef?: RezorRef<NodeMirror>;
        key?: string | number | null;
      };
    }
  }
}

export {};
