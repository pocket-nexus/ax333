// Octane universal host driver over `@pocketjs/framework/adapter`.

export * from "octane/universal/native";

import { profiler } from "octane/profiling";
import {
  createUniversalRoot,
  type UniversalComponent,
  type UniversalHostDriver,
  type UniversalHostParent,
  type UniversalRoot,
} from "octane/universal/native";
import {
  applyProps,
  createElement,
  createTextNode,
  ENUMS,
  getOverlayRoot,
  insertNode,
  removeNode,
  replaceText,
  SCREEN_H,
  SCREEN_W,
  setProp,
  type HostProps,
  type NodeMirror,
} from "@pocketjs/framework/adapter";

export const OCTANE_RENDERER_ID = "pocket";

const OVERLAY_TARGET = Symbol.for("pocketjs.octane.overlay-target");

export interface OverlayPortalTarget {
  readonly [OVERLAY_TARGET]: true;
}

export function overlayPortalTarget(): OverlayPortalTarget {
  return { [OVERLAY_TARGET]: true } as OverlayPortalTarget;
}

function isOverlayTarget(value: unknown): value is OverlayPortalTarget {
  return (
    !!value &&
    typeof value === "object" &&
    (value as Record<symbol, unknown>)[OVERLAY_TARGET] === true
  );
}

function isNodeMirrorTarget(value: unknown): value is NodeMirror {
  return (
    !!value &&
    typeof value === "object" &&
    typeof (value as NodeMirror).id === "number" &&
    Array.isArray((value as NodeMirror).children)
  );
}

interface PocketContainer {
  root: NodeMirror;
  mirrors: Map<number, NodeMirror>;
  committedProps: Map<number, HostProps>;
  portalHosts: Map<string | number, NodeMirror>;
}

let portalTargetSeq = 0;

function textValue(props: Readonly<Record<string, unknown>>): string {
  const value = props.value;
  return value == null ? "" : String(value);
}

function createPocketDriver(): UniversalHostDriver<PocketContainer, NodeMirror> {
  return {
    id: OCTANE_RENDERER_ID,
    capabilities: { text: "host" },
    portals: {
      prepareTarget(context) {
        const container = context.container;
        const target = context.target;
        if (context.transported) {
          throw new Error("PocketJS: octane portal targets never cross a transport");
        }
        let host: NodeMirror;
        let owned = false;
        if (isOverlayTarget(target)) {
          host = createElement("view");
          setProp(
            host,
            "style",
            {
              width: SCREEN_W,
              height: SCREEN_H,
              posType: ENUMS.PosType.Absolute,
              insetT: 0,
              insetR: 0,
              insetB: 0,
              insetL: 0,
              zIndex: 1000,
            },
            undefined,
          );
          insertNode(getOverlayRoot(), host);
          owned = true;
        } else if (isNodeMirrorTarget(target)) {
          host = target;
        } else {
          throw new Error("PocketJS: octane portal target must be overlayPortalTarget() or a NodeMirror");
        }
        const id = ++portalTargetSeq;
        const handle = context.createPortalTargetHandle(id);
        container.portalHosts.set(id, host);
        return {
          handle,
          release() {
            container.portalHosts.delete(id);
            if (owned && host.parent) removeNode(host.parent, host);
          },
        };
      },
    },
    prepareBatch(container, batch) {
      if (batch.renderer !== OCTANE_RENDERER_ID) {
        throw new Error(`PocketJS: octane driver renderer mismatch (${JSON.stringify(batch.renderer)})`);
      }
      const { mirrors, committedProps, portalHosts } = container;
      const resolveParent = (parent: UniversalHostParent): NodeMirror => {
        if (parent === null) return container.root;
        if (typeof parent === "number") {
          const mirror = mirrors.get(parent);
          if (!mirror) throw new Error(`PocketJS: octane driver unknown parent ${parent}`);
          return mirror;
        }
        const host = portalHosts.get(parent.id);
        if (!host) throw new Error(`PocketJS: octane driver unknown portal target ${String(parent.id)}`);
        return host;
      };
      const resolve = (id: number): NodeMirror => {
        const mirror = mirrors.get(id);
        if (!mirror) throw new Error(`PocketJS: octane driver unknown node ${id}`);
        return mirror;
      };
      let applied = false;
      return {
        apply() {
          if (applied) return;
          applied = true;
          for (const command of batch.commands) {
            switch (command.op) {
              case "create": {
                let mirror: NodeMirror;
                if (command.type === "#text") {
                  mirror = createTextNode(textValue(command.props));
                } else {
                  mirror = createElement(command.type);
                  applyProps(mirror, command.props as HostProps);
                }
                mirrors.set(command.id, mirror);
                committedProps.set(command.id, command.props as HostProps);
                break;
              }
              case "update": {
                const mirror = resolve(command.id);
                const prev = committedProps.get(command.id) ?? {};
                if (mirror.domTag === "#text") {
                  const next = textValue(command.props);
                  if (next !== mirror.text) replaceText(mirror, next);
                } else {
                  applyProps(mirror, command.props as HostProps, prev);
                }
                committedProps.set(command.id, command.props as HostProps);
                break;
              }
              case "insert":
              case "move": {
                const parent = resolveParent(command.parent);
                const before = command.before === null ? null : resolve(command.before);
                insertNode(parent, resolve(command.id), before);
                break;
              }
              case "remove": {
                removeNode(resolveParent(command.parent), resolve(command.id));
                break;
              }
              case "destroy": {
                mirrors.delete(command.id);
                committedProps.delete(command.id);
                break;
              }
            }
          }
        },
        abort() {},
      };
    },
    getPublicInstance(container, id) {
      return container.mirrors.get(id) ?? null;
    },
  };
}

export type OctaneRenderRoot = UniversalComponent<Record<string, never>> | (() => unknown);

let activeRoot: UniversalRoot | null = null;

export function getActiveOctaneRoot(): UniversalRoot | null {
  return activeRoot;
}

export function render(code: OctaneRenderRoot, root: NodeMirror): () => void {
  profiler.stop();
  profiler.clear();
  const container: PocketContainer = {
    root,
    mirrors: new Map(),
    committedProps: new Map(),
    portalHosts: new Map(),
  };
  const universalRoot = createUniversalRoot<PocketContainer, NodeMirror>(
    container,
    createPocketDriver(),
  );
  activeRoot = universalRoot;
  const attempt = universalRoot.render(code as UniversalComponent<Record<string, never>>, {});
  if (attempt.status === "suspended") {
    attempt.abort();
    throw new Error("PocketJS: octane render() suspended at mount");
  }
  return () => {
    if (activeRoot === universalRoot) activeRoot = null;
    universalRoot.unmount();
  };
}
