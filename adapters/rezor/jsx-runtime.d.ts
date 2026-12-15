// JSX runtime types for PocketJS + @rezor/web (used via tsconfig jsxImportSource).

import type { NodeMirror } from "@pocketjs/framework/adapter";

export type RezorRef<T = NodeMirror> = ((node: T | null) => void) | { current: T | null };
export type RezorStyleValue = Record<string, number | string | undefined | false | null>;
export type RezorClassValue =
  | string
  | false
  | null
  | undefined
  | RezorClassValue[]
  | Record<string, unknown>;

export namespace JSX {
  export type Element = unknown;
  export type Children = unknown;
  export interface ElementChildrenAttribute {
    children: {};
  }
  export interface IntrinsicAttributes {
    key?: string | number | null;
  }
  export interface IntrinsicElements {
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

export function jsx(type: unknown, props: unknown, key?: unknown): JSX.Element;
export function jsxs(type: unknown, props: unknown, key?: unknown): JSX.Element;
export function Fragment(props: { key?: string | number | null; children?: unknown }): JSX.Element;
