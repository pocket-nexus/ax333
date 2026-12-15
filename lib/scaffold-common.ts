// Shared 8-framework workspace scaffolding utilities (tsconfig, balanced
// FRAMEWORK_GUIDE.md, starter entry files, host config, package.json) used by
// all benchmark tasks (Clear, Pocket Linear, Lody Migration).
//
// Fairness rule: every framework receives strictly equivalent API documentation
// depth and identical verification scripts (`check`, `build`, `sim`).

import { join } from "node:path";
import type { FrameworkId } from "../adapters/registry.ts";
import type { ScaffoldingLevel } from "./difficulty.ts";
import { AX333_ROOT, POCKETJS_ROOT } from "./pocket-root.ts";

export const REPO_ROOT = POCKETJS_ROOT;
export const EVAL_ROOT = AX333_ROOT;

export interface GuideOptions {
  viewportWidth: number;
  viewportHeight: number;
  scaffolding: ScaffoldingLevel;
  includeButtons?: boolean;
}

function sharedPocketConcepts(opts: GuideOptions): string {
  const buttonsNote = opts.includeButtons
    ? `- **Hardware Buttons (\`BTN\`)**: \`onFrame((buttons) => ...)\` / \`useFrame((buttons) => ...)\` receives a bitmask every 60 Hz frame. Edge-detect with \`const down = buttons & ~prev; prev = buttons;\`. Common bits: \`BTN.UP\`, \`BTN.DOWN\`, \`BTN.LEFT\`, \`BTN.RIGHT\`, \`BTN.CIRCLE\` (confirm/toggle), \`BTN.CROSS\` (back/cancel), \`BTN.SQUARE\`, \`BTN.TRIANGLE\`, \`BTN.LTRIGGER\`, \`BTN.RTRIGGER\`, \`BTN.START\`, \`BTN.SELECT\`.\n`
    : "";

  if (opts.scaffolding === "minimal") {
    return `## PocketJS Native Tree & Runtime Rules

- Native Rust layout + pixel engine (NOT browser DOM). Default viewport: \`${opts.viewportWidth}x${opts.viewportHeight}\` px (call \`hostViewport()\` when supporting responsive viewports such as PSP \`480x272\`).
- Host tags: \`View\`/\`view\`, \`Text\`/\`text\`, \`Image\`/\`image\`. \`View\` defaults to \`flex-row\`; add \`flex-col\` for vertical stacks.
- **\`<Text>\` padding rule (IMPORTANT)**: Taffy ignores \`p-*\`/\`px-*\`/\`pl-*\`/\`pr-*\` on leaf \`<Text>\` nodes! Always put padding on a wrapping \`<View class="flex-row items-center pl-3 pr-3 ..."><Text>...</Text></View>\` so text never collides with borders or focus bars.
- \`class\` MUST be a static string literal (or ternary between static literals / \`src/domain/theme.ts\` static tokens). Never combine \`bevel-*\` with \`rounded*\`, and avoid single-side \`border-b\`/\`border-t\`/\`border-l\` (use \`border\` or \`bevel-*\`). Dynamic values go in inline \`style\` (\`width\`, \`height\`, \`translateX\`, \`translateY\`, \`scale\`, \`scaleX\`, \`scaleY\`, \`rotateX\`, \`perspective\`, \`originY\`, \`opacity\`, \`zIndex\`, \`bgColor\`, \`gradFrom\`, \`gradTo\`, \`radius\`, \`insetT/R/B/L\` — note: prop is \`radius\`, NOT \`borderRadius\`; \`zIndex\` is valid in \`style\`/\`jump()\` but NOT animatable).
- **Native smooth motion**: Use \`animate(node, prop, to, { dur?: ms, easing?: "linear"|"in"|"out"|"inOut" })\` (\`dur\` is in **milliseconds**, default \`200\`) / \`spring()\` / kinetic \`createScroller\` (NOT \`immediate: true\` snaps) for view transitions, list reflows, button scrolls, modals, and camera moves.
- **Gestures & Scroller quick reference**: Last registered gesture wins; return \`null\` from \`region.rect()\` when inactive. \`GestureContact\` fields: \`x, y, startX, startY, dx, dy, fdx, fdy, vx, vy, downFrame, id\`. \`GesturePinch\` fields: \`ax, ay, bx, by, cx, cy, span, startSpan, dspan, fdspan\`. \`Scroller\` methods: \`offset(), velocity(), state(), beginDrag(), drag(deltaPx), endDrag(releaseVel), scrollTo(to, opts?), scrollBy(delta, opts?), stop(), nudge(delta), chaseTo(to), step()\`.
${buttonsNote}- **Gamepad-only a11y & zero modal deadlock**: Hardware buttons (\`BTN.*\`) MUST operate every primary action and modal dialog (including confirming/cancelling modals without touch). Never swallow all buttons inside an open modal!
- Virtual clock: use \`after(seconds, cb)\`, NEVER \`setTimeout\` / \`Date.now()\`.
- Performance & PSP 333MHz gate: keep idle frames at 0 HostOps, active interaction ops \`<= 25/f\`, live nodes \`<= 145\`, and interactive peak frames lean (\`<= 45 ms\` on 333MHz PSP). For windowed lists, **reuse a fixed pool of visible row slots in place** instead of destroying and remounting all rows on view/tab switches.
- Commands: \`bun run check\`, \`bun run build\`, \`bun run sim\`.
`;
  }

  return `## PocketJS Native Tree & Styling Rules (Important)

- PocketJS renders onto a native Rust layout + pixel engine (NOT a browser DOM).
- Logical viewport is \`${opts.viewportWidth}x${opts.viewportHeight}\` px.
- Only 3 host element types exist: \`View\` / \`view\`, \`Text\` / \`text\`, \`Image\` / \`image\`. \`View\` defaults to \`flex-row\`; add \`flex-col\` for vertical stacks and \`flex-row items-center\` for left-aligned vertical centering.
- **Tailwind \`class\` strings are compiled at build time**:
  - Every \`class\` value MUST be a static string literal (or a ternary between static literals or static constants from \`src/domain/theme.ts\`). Never build class strings dynamically with template interpolation!
  - Native styling rules: \`bevel-[#ol,#od,#il,#id]\` is square-only (never combine with \`rounded*\`); use \`border\` (not single-side \`border-b\`/\`border-t\`/\`border-l\`); 3-stop gradients (\`bg-gradient-to-b from-[#a] via-[#b] to-[#c]\`) and \`shadow\` / \`shadow-md\` compile natively with zero extra nodes.
  - Common working utilities: \`w-full h-full flex-1 absolute inset-0 left-0 right-0 top-0 bottom-0 flex-row flex-col items-center justify-center justify-between gap-1 gap-2 overflow-hidden bg-[#000000] bg-[#0f1117] bg-[#161922] bg-[#1e222e] bg-[#2c2c2e] bg-[#0a84ff] bg-gradient-to-b from-[#f50018] to-[#e00016] rounded rounded-md rounded-lg p-1 p-2 p-3 px-2 px-3 py-1 pl-3 pr-3 text-xs text-sm text-base text-lg text-xl font-bold text-white text-[#9ca3af] text-[#666666]\`.
- **Dynamic geometry, colors, and motion go through inline \`style\` OR imperative \`jump()\` / \`animate()\` on a \`NodeMirror\`**:
  - Supported inline \`style\` & \`jump\`/\`animate\` properties: \`width\`, \`height\`, \`translateX\`, \`translateY\`, \`scale\`, \`scaleX\`, \`scaleY\`, \`rotateX\`, \`perspective\`, \`originY\`, \`opacity\`, \`zIndex\` (not animatable), \`bgColor\`, \`gradFrom\`, \`gradTo\`, \`radius\` (NOT \`borderRadius\`), \`insetT\`, \`insetR\`, \`insetB\`, \`insetL\`.
  - Color props (\`bgColor\`, \`gradFrom\`, \`gradTo\`) accept \`"#rrggbb"\` hex strings.
  - Vertical gradients: put \`bg-gradient-to-b from-[#f50018] to-[#e00016]\` in \`class\` (sets gradient direction), then override \`gradFrom\` and \`gradTo\` in \`style\` or \`jump(node, "gradFrom", hex)\` / \`animate(node, "gradFrom", hex, { dur: 220, easing: "out" })\`.
  - **Do not** fight in-flight \`animate()\` tweens with reactive \`style\` re-renders on the same property.
- **Gestures (\`GestureOptions\`)**:
  - Priority: **last registered wins**! Register modal/overlay controls AFTER background list gestures so they claim taps first!
  - \`region: { rect: () => ({ x, y, w, h } | null) }\`: return \`null\` when a recognizer is inactive.
  - \`axis: "x"\` locks horizontal pan; \`axis: "y"\` locks vertical pan or vertical pinch.
  - \`longPressSeconds: 0.45\` fires \`onLongPress(c)\` after 0.45 virtual seconds of hold; subsequent \`onMove(c)\` and \`onUp(c)\` receive the drag contact.
  - \`onPinchStart(p)\`, \`onPinchMove(p)\`, \`onPinchEnd()\` report two-finger centroid \`p.cy\` and vertical spread delta \`p.dspan\`.
${buttonsNote}- **Virtual Clock**:
  - NEVER use \`setTimeout\` / \`Date.now()\`! Always use \`after(seconds, cb)\` (returns a cancel function). PocketJS runs on a deterministic 60 Hz virtual clock.
- **Performance & Real PSP 333MHz Target**:
  - Your bundle may be graded on HostOps/frame (idle & active), live node count (window long lists!), and real Sony PSP 333MHz QuickJS emulation (8MB arena, 16.67ms/frame budget).
- **Verification commands** (run inside this workspace):
  - \`bun run check\` — TypeScript / template type-check
  - \`bun run build\` — Compiles the PocketJS bundle (\`.js\` + \`.pak\`)
  - \`bun run sim\` — Boots your built bundle on PocketJS's deterministic WASM simulator, steps 10 frames, prints the live UI text tree, node count, idle HostOps, and rendered pixel check.
`;
}

export function frameworkGuide(fw: FrameworkId, opts: GuideOptions): string {
  const shared = sharedPocketConcepts(opts);
  const w = opts.viewportWidth;
  const h = opts.viewportHeight;

  switch (fw) {
    case "solid":
      return `# PocketJS + SolidJS Guide

${shared}

## SolidJS Specifics

1. **Mount entry** (\`src/main.tsx\`):
\`\`\`tsx
import { mount } from "@pocketjs/framework";
import App from "./App.tsx";
mount(() => <App />);
\`\`\`

2. **Host Components & Refs** (\`@pocketjs/framework/components\`):
\`\`\`tsx
import { View, Text, type NodeMirror } from "@pocketjs/framework/components";
let box: NodeMirror | null = null;
<View nodeRef={(el) => { box = el ?? null; }} class="w-full h-full bg-[#0f1117]" style={{ height: 48 }}>
  <Text class="text-sm font-bold text-white">{title()}</Text>
</View>
\`\`\`

3. **Reactivity & Keyed Lists** (\`solid-js\`):
- Use \`createSignal\`, \`createMemo\`, \`For\`, \`Show\`, \`onMount\`, \`onCleanup\` from \`"solid-js"\`.
- Component bodies run **once**. Read signals inside JSX expressions (\`{count()}\`), \`createMemo\`, or callbacks.
- Use \`<For each={items()}>{(item, i) => ...}</For>\` for keyed lists.

4. **Frame Loop, Buttons, Gestures, Scroller, Animation, Clock**:
\`\`\`tsx
import { BTN } from "@pocketjs/framework/input";
import { onFrame } from "@pocketjs/framework/lifecycle";
import { createGesture } from "@pocketjs/framework/gesture";
import { createScroller } from "@pocketjs/framework/kinetics";
import { animate, jump } from "@pocketjs/framework/animation";
import { after } from "@pocketjs/framework/clock";
\`\`\`
- Call \`scroller.step()\` inside \`onFrame((buttons) => { ... })\`.
- \`createGesture\` registers inside the component scope and auto-cleans up on unmount.
`;

    case "vue-vapor":
      return `# PocketJS + Vue Vapor Guide

${shared}

## Vue Vapor Specifics

1. **Mount entry** (\`src/main.tsx\`):
\`\`\`tsx
import { mount } from "@pocketjs/vue-vapor-adapter";
import App from "./App.tsx";
mount(() => <App />);
\`\`\`

2. **Host Components & Refs** (\`@pocketjs/vue-vapor-adapter\`):
\`\`\`tsx
import { View, Text, type NodeMirror } from "@pocketjs/vue-vapor-adapter";
let box: NodeMirror | null = null;
<View nodeRef={(el) => { box = el ?? null; }} class="w-full h-full bg-[#0f1117]" style={{ height: 48 }}>
  <Text class="text-sm font-bold text-white">{title.value}</Text>
</View>
\`\`\`

3. **Reactivity & Lists** (\`vue\`):
- Use \`ref\`, \`shallowRef\`, \`computed\`, \`onMounted\`, \`onUnmounted\` from \`"vue"\`.
- Component functions run **once** (setup). Read \`.value\` directly inside JSX expressions (\`{count.value}\`, \`{items.value.map((item) => <View key={item.id}>...</View>)}\`).
- Reassign arrays (\`items.value = [...next]\`) to trigger reliable reactive list updates.

4. **Frame Loop, Buttons, Gestures, Scroller, Animation, Clock**:
\`\`\`tsx
import { BTN, onFrame, createGesture, createScroller, animate, jump, after } from "@pocketjs/vue-vapor-adapter";
\`\`\`
- Call \`scroller.step()\` inside \`onFrame((buttons) => { ... })\`.
- \`createGesture\` registers inside the Vue effect scope and auto-cleans up on unmount.
`;

    case "octane":
      return `# PocketJS + Octane Guide

${shared}

## Octane Specifics

1. **Mount entry** (\`src/main.tsx\`):
\`\`\`tsx
import { mount } from "@pocketjs/octane-adapter";
import App from "./App.tsx";
mount(App); // Pass the component function directly, NOT () => <App />
\`\`\`

2. **Host Components & Refs** (\`@pocketjs/octane-adapter\`):
\`\`\`tsx
import { View, Text, type NodeMirror } from "@pocketjs/octane-adapter";
<View nodeRef={(el) => { boxRef.current = el; }} class="w-full h-full bg-[#0f1117]" style={{ height: 48 }}>
  <Text class="text-sm font-bold text-white">{title}</Text>
</View>
\`\`\`

3. **Reactivity & Hooks** (\`octane\`):
- Use \`useState\`, \`useRef\`, \`useEffect\`, \`useMemo\` imported from \`"octane"\`.
- Components re-render on \`useState\` updates. Keep mutable per-frame values (scrollers, drag state, \`NodeMirror\` maps) in \`useRef\` so idle/drag frames don't trigger full re-renders!
- Always pass a stable \`key={item.id}\` on mapped JSX children.

4. **Frame Loop, Buttons, Gestures, Scroller, Animation, Clock**:
\`\`\`tsx
import { BTN, useFrame, useGesture, createScroller, animate, jump, after } from "@pocketjs/octane-adapter";
\`\`\`
- \`useFrame\` and \`useGesture\` keep closures fresh across re-renders (Rules of Hooks apply: call unconditionally at top level; return \`null\` from \`region.rect()\` when inactive).
`;

    case "svelte":
      return `# PocketJS + Svelte 5 Guide

${shared}

## Svelte 5 Specifics

1. **Mount entry** (\`src/main.ts\`):
\`\`\`ts
import { mount } from "@pocketjs/svelte-adapter";
import App from "./App.svelte";
mount(App);
\`\`\`

2. **Host Elements & Refs** (in \`.svelte\` files):
- Use lowercase \`<view>\`, \`<text>\`, \`<image>\` compiled via Svelte 5's native \`customRenderer\`.
- Capture \`NodeMirror\` refs via \`nodeRef={(el) => { box = el; }}\` OR \`bind:this={box}\`:
\`\`\`svelte
<view nodeRef={(el) => { box = el; }} class="w-full h-full bg-[#0f1117]" style={{ height: 48 }}>
  <text class="text-sm font-bold text-white">{title}</text>
</view>
\`\`\`
- \`style\` takes a **JS object** \`style={{ height: 48, translateY: y }}\` (NOT a CSS string).

3. **Reactivity & Keyed Lists** (Svelte 5 Runes):
- Use \`$state(...)\`, \`$derived(...)\`, \`$derived.by(() => ...)\`, \`$effect(() => { ... })\` inside \`<script lang="ts">\`.
- Use \`{#each items as item, i (item.id)} ... {/each}\` for keyed lists and \`{#if cond} ... {/if}\` for conditionals.

4. **Frame Loop, Buttons, Gestures, Scroller, Animation, Clock**:
\`\`\`ts
import { BTN, onFrame, createGesture, createScroller, animate, jump, after, type NodeMirror } from "@pocketjs/svelte-adapter";
\`\`\`
- \`onFrame\` and \`createGesture\` called during component init auto-dispose on unmount.
`;

    case "effect-ui":
      return `# PocketJS + Effect UI Guide

${shared}

## Effect UI Specifics

1. **Mount entry** (\`src/main.ts\`):
\`\`\`ts
import { mount } from "@pocketjs/effect-ui-adapter";
import { App } from "./App.ts";
mount(App, {});
\`\`\`

2. **Component Architecture** (\`@effect/ui\` + \`effect\` + \`@pocketjs/effect-ui-adapter\`):
\`\`\`ts
import { UiSchema } from "@effect/ui";
import { Schema } from "effect";
import { Pocket, PocketCommand, PocketSubscription, BTN, type NodeMirror } from "@pocketjs/effect-ui-adapter";

const Model = Schema.Struct({ count: Schema.Number });
const Message = UiSchema.TaggedEnum({ Tapped: {}, TimerFired: {} });

export const App = Pocket.component({ name: "App", model: Model, message: Message }).make({
  init: () => ({ count: 0 }),
  update: {
    Tapped: ($) => $.evolve({ count: (n) => n + 1 }).run(PocketCommand.after(0.5, Message.TimerFired())),
    TimerFired: ($) => $.model,
  },
  subscriptions: () => [
    PocketSubscription.gesture("tap", {
      region: { rect: () => ({ x: 0, y: 0, w: ${w}, h: ${h} }) },
      onTap: () => Message.Tapped(),
    }),
  ],
  view: (h, model) =>
    h.view.class("w-full h-full bg-[#0f1117]").children(
      h.text.class("text-sm font-bold text-white").children("Count: " + model.count),
    ),
});
\`\`\`

3. **View Builder Rules (IMPORTANT)**:
- Chain \`.class("...")\`, \`.style({ ... })\`, \`.key(String(id))\`, \`.nodeRef((n) => ...)\`, \`.children(...nodes)\` on \`h.view\`, \`h.text\`, \`h.image\`.
- **IMPORTANT**: After \`.class(...)\` or \`.style(...)\`, ALWAYS use \`.children(...)\` — never call \`h.text.class("...")("hi")\` as a function!
- TypeScript runs with \`strict: true\` and \`exactOptionalPropertyTypes: true\`.

4. **Subscriptions, Commands, Scroller, Animation, Virtual Clock**:
- \`PocketSubscription.gesture(key, opts)\` — keep stable \`key\` across updates so active drags are not torn down.
- \`PocketSubscription.onFrame(key, (buttons) => Msg | undefined)\` — return \`undefined\` on quiet frames to keep idle HostOps at 0!
- \`PocketCommand.after(seconds, msg)\`, \`PocketCommand.jump(...)\`, \`PocketCommand.animate(...)\`, plus direct \`animate\`, \`jump\`, \`after\`, \`createScroller\`, \`BTN\` from \`@pocketjs/effect-ui-adapter\`.
`;

    case "vanilla":
      return `# PocketJS + Vanilla TypeScript Guide

${shared}

## Vanilla Native-Tree Specifics

1. **Mount entry** (\`src/main.ts\`):
\`\`\`ts
import { mount } from "@pocketjs/vanilla-adapter";
import { mountApp } from "./App.ts";
mount(mountApp);
\`\`\`

2. **Direct Native-Tree Primitives** (\`@pocketjs/vanilla-adapter\`):
\`\`\`ts
import { el, text, insertNode, removeNode, replaceText, setChildren, setProp, applyProps, type NodeMirror } from "@pocketjs/vanilla-adapter";

export function mountApp(root: NodeMirror) {
  const titleNode = text("Hello");
  const card = el("view", { class: "w-full h-full bg-[#0f1117] flex-col p-2" },
    el("text", { class: "text-sm font-bold text-white" }, titleNode),
  );
  insertNode(root, card);
  // Targeted mutation with zero full-tree rebuilds:
  replaceText(titleNode, "Updated");
  setProp(card, "style", { translateY: 12 }, undefined);
  return () => { /* dispose gestures & frame hooks */ };
}
\`\`\`

3. **Targeted Updates & Node Pooling**:
- Prefer mutating existing \`NodeMirror\` text nodes (\`replaceText\`) and style props (\`setProp\` / \`jump\`) over calling \`setChildren\` on large subtrees every frame — this keeps idle HostOps at 0 and active updates minimal!
- \`el(tag, props, ...children)\` creates and attaches native \`view\` / \`text\` / \`image\` nodes cleanly.

4. **Frame Loop, Buttons, Gestures, Scroller, Animation, Clock**:
\`\`\`ts
import { BTN, onFrame, createGesture, createScroller, animate, jump, after } from "@pocketjs/vanilla-adapter";
\`\`\`
- Return a cleanup function from \`mountApp\` that disposes \`onFrame\` and \`createGesture\` handles.
`;

    case "react":
      return `# PocketJS + React 19 Guide

${shared}

## React 19 Specifics

1. **Mount entry** (\`src/main.tsx\`):
\`\`\`tsx
import { mount } from "@pocketjs/react-adapter";
import App from "./App.tsx";
mount(App);
\`\`\`

2. **Host Components & Refs** (\`@pocketjs/react-adapter\`):
\`\`\`tsx
import { View, Text, type NodeMirror } from "@pocketjs/react-adapter";
<View nodeRef={(el) => { boxRef.current = el; }} class="w-full h-full bg-[#0f1117]" style={{ height: 48 }}>
  <Text class="text-sm font-bold text-white">{title}</Text>
</View>
\`\`\`
- Both \`class\` and \`className\` are accepted (prefer static string literals so PocketJS compiles all Tailwind classes!).

3. **Reactivity & Hooks** (\`react\`):
- Use standard React 19 hooks: \`useState\`, \`useReducer\`, \`useRef\`, \`useMemo\`, \`useCallback\`, \`useEffect\` from \`"react"\`.
- Keep high-frequency drag/scroll state and \`NodeMirror\` maps in \`useRef\` + \`jump()\`/\`animate()\` so idle/drag frames do not trigger React re-renders!
- Always pass a stable \`key={item.id}\` on mapped lists.

4. **Frame Loop, Buttons, Gestures, Scroller, Animation, Clock**:
\`\`\`tsx
import { BTN, useFrame, useGesture, createScroller, animate, jump, after } from "@pocketjs/react-adapter";
\`\`\`
- \`useFrame\` and \`useGesture\` automatically keep closures fresh across re-renders (call unconditionally at top level; return \`null\` from \`region.rect()\` when inactive).
`;

    case "angular":
      return `# PocketJS + Angular 22 (Zoneless + Signals) Guide

${shared}

## Angular 22 Specifics

1. **Mount entry** (\`src/main.ts\`):
\`\`\`ts
import { mount } from "@pocketjs/angular-adapter";
import { AppComponent } from "./App.ts";
mount(AppComponent);
\`\`\`

2. **Standalone Component & PocketJS Host Elements** (\`@pocketjs/angular-adapter\`):
\`\`\`ts
import {
  Component,
  ChangeDetectionStrategy,
  CUSTOM_ELEMENTS_SCHEMA,
  signal,
  computed,
  effect,
  onFrame,
  createGesture,
  createScroller,
  animate,
  jump,
  after,
  BTN,
  type NodeMirror,
} from "@pocketjs/angular-adapter";

@Component({
  selector: "app-root",
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: \`
    <view class="w-full h-full bg-[#0f1117] flex-col p-2">
      <text class="text-sm font-bold text-white">{{ title() }}</text>
      @for (item of items(); track item.id) {
        <view class="flex-row px-2 py-1" [style]="{ height: 32, translateY: item.y }">
          <text class="text-xs text-white">{{ item.label }}</text>
        </view>
      }
    </view>
  \`,
})
export class AppComponent {
  readonly title = signal("App");
  readonly items = signal([{ id: 1, label: "Row", y: 0 }]);
}
\`\`\`
- Always include \`standalone: true\`, \`changeDetection: ChangeDetectionStrategy.OnPush\`, and \`schemas: [CUSTOM_ELEMENTS_SCHEMA]\`.
- Use lowercase \`<view>\`, \`<text>\`, \`<image>\` in templates.
- Static Tailwind classes go in \`class="..."\`. Dynamic Tailwind classes use \`[class]="cond() ? 'literal-a' : 'literal-b'"\` (both branches MUST be full static literals!).
- Inline styles use \`[style]="{ height: 48, translateY: y() }"\` (object binding!).
- Capture \`NodeMirror\` refs via \`[nodeRef]="captureRef"\` (where \`captureRef = (el: NodeMirror | null) => { ... }\`).

3. **Reactivity & Control Flow**:
- Use Angular Signals (\`signal\`, \`computed\`, \`effect\`) and built-in \`@if\`, \`@for (x of xs(); track x.id)\`.
- PocketJS runs Angular zoneless and calls \`appRef.tick()\` at the end of every frame. Because of \`OnPush\`, only components whose signals changed re-evaluate!

4. **Frame Loop, Buttons, Gestures, Scroller, Animation, Clock**:
- Call \`onFrame((buttons) => ...)\` and \`createGesture({ ... })\` inside \`constructor()\` so they auto-dispose via \`DestroyRef\`.
`;

    case "rezor":
      return `# PocketJS + Rezor (\`@rezor/web\`) Guide

${shared}

## Rezor (\`@rezor/web\`) Specifics

1. **Mount entry** (\`src/main.tsx\`):
\`\`\`tsx
import { mount } from "@pocketjs/rezor-adapter";
import { App } from "./App.tsx";
mount(App);
\`\`\`

2. **Two-Function Components & PocketJS Host Elements** (\`@pocketjs/rezor-adapter\` or \`@rezor/web\`):
Rezor splits every component into **two functions** passed to \`component(render, view)\`: \`render(props)\` runs React-style hooks and returns a plain object, and \`view\` is a compiled template arrow function whose single parameter is literally \`$\`.
\`\`\`tsx
import {
  component,
  Fragment,
  pure,
  useState,
  useMemo,
  useRef,
  useEffect,
  useFrame,
  useGesture,
  createScroller,
  animate,
  jump,
  after,
  BTN,
  type NodeMirror,
} from "@pocketjs/rezor-adapter";

const Row = component(
  (props: { label: string; active: boolean }) => ({}),
  ($) => (
    <view
      class={$.props.active ? "flex-row px-2 py-1 bg-[#1e3a8a]" : "flex-row px-2 py-1 bg-[#1f2937]"}
    >
      <text class="text-xs text-white">{$.props.label}</text>
    </view>
  ),
);

export const App = component(
  () => {
    const [count, setCount] = useState(0);
    const [items, setItems] = useState([{ id: 1, label: "First", y: 0 }]);
    const boxRef = useRef<NodeMirror | null>(null);
    useGesture({
      region: { rect: () => ({ x: 0, y: 0, w: ${w}, h: ${h} }) },
      onTap: () => setCount((c) => c + 1),
    });
    return {
      count,
      items,
      boxRef,
      open: count > 0,
    };
  },
  ($) => (
    <view ref={$.boxRef} class="w-full h-full bg-[#0f1117] flex-col p-2">
      <text class="text-sm font-bold text-white">Count: {$.count}</text>
      {$.open ? <text class="text-xs text-gray-300">Active</text> : null}
      {$.items.map((item) => (
        <view key={item.id} class="flex-row" style={{ height: 32, translateY: item.y }}>
          <text class="text-xs text-white">{item.label}</text>
        </view>
      ))}
    </view>
  ),
);
\`\`\`

3. **Strict Rezor Compiler Rules (IMPORTANT)**:
- **Exact \`$\` parameter**: The view function MUST be an inline arrow function \`($) => (...)\` with parameter literally named \`$\`. Never destructure \`({ count }) => ...\`, and never declare variables/statements inside the view body (compute all derived values in \`render\` and return them in the object).
- **Never return a \`props\` key from \`render\`**: \`$.props\` is reserved for reading component props inside the view.
- **JSX ONLY inside \`view\`**: Never write JSX inside \`render\` or pass JSX to helper functions.
- **Ternaries ONLY for conditionals**: Always write \`{$.cond ? <view>...</view> : null}\`. Logical \`&&\` with JSX (\`{$.cond && <view />}\`) is a **compile error**.
- **Keyed lists with \`.map\`**: Always use \`{$.items.map((item) => <view key={item.id}>...</view>)}\` (or \`<Fragment key={item.id}>...</Fragment>\`).
- **Functions in templates**: Unmarked functions on \`$\` are event handlers and are NOT tracked if called inside JSX. Either precompute derived values in \`render\`, or wrap helper functions with \`useMemo(() => pure((x) => ...), [deps])\`.
- **Host elements**: Use lowercase \`<view>\`, \`<text>\`, \`<image>\`. Capture \`NodeMirror\` refs via \`ref={$.myRef}\` or \`ref={(el) => { ... }}\`. Dynamic Tailwind \`class\` must be a ternary of full static literals.
- **Auto-memoized children**: Child components only re-render when a non-function prop changes; passing inline callbacks never triggers child re-renders.

4. **Frame Loop, Buttons, Gestures, Scroller, Animation, Clock**:
- Use \`useFrame((buttons) => ...)\` and \`useGesture({ ... })\` inside \`render\` (they keep closures fresh across re-renders).
- Keep high-frequency drag/scroll state and \`NodeMirror\` maps in \`useRef\` + \`jump()\`/\`animate()\` so idle/drag frames emit 0 idle HostOps!
`;
  }
}

export function tsconfigFor(fw: FrameworkId): Record<string, unknown> {
  const basePaths: Record<string, string[]> = {
    "@pocketjs/framework": [join(REPO_ROOT, "framework/src/index.ts")],
    "@pocketjs/framework/*": [join(REPO_ROOT, "framework/src/*.ts")],
    "@pocketjs/framework/components": [join(REPO_ROOT, "framework/src/components.ts")],
    "@pocketjs/framework/lifecycle": [join(REPO_ROOT, "framework/src/lifecycle.ts")],
    "@pocketjs/framework/gesture": [join(REPO_ROOT, "framework/src/gesture.ts")],
    "@pocketjs/framework/kinetics": [join(REPO_ROOT, "framework/src/kinetics.ts")],
    "@pocketjs/framework/animation": [join(REPO_ROOT, "framework/src/animation.ts")],
    "@pocketjs/framework/clock": [join(REPO_ROOT, "framework/src/clock.ts")],
    "@pocketjs/framework/input": [join(REPO_ROOT, "framework/src/input-api.ts")],
    "@pocketjs/framework/host": [join(REPO_ROOT, "framework/src/host.ts")],
    "@pocketjs/framework/host-config": [join(REPO_ROOT, "framework/src/host-config.ts")],
    "@pocketjs/framework/adapter": [join(REPO_ROOT, "framework/src/adapter.ts")],
    "@pocketjs/framework/native-tree": [join(REPO_ROOT, "framework/src/native-tree.ts")],
    "solid-js": [join(REPO_ROOT, "node_modules/solid-js/types/index.d.ts")],
    "vue": [join(EVAL_ROOT, "node_modules/vue/dist/vue.d.ts")],
    "octane": [join(EVAL_ROOT, "node_modules/octane/dist/index.d.ts")],
    "svelte": [join(EVAL_ROOT, "node_modules/svelte/types/index.d.ts")],
    "effect": [join(EVAL_ROOT, "node_modules/effect/dist/index.d.ts")],
    "effect/*": [join(EVAL_ROOT, "node_modules/effect/dist/*.d.ts")],
    "@effect/ui": [join(EVAL_ROOT, "node_modules/@effect/ui/dist/index.d.ts")],
    "@effect/ui/*": [join(EVAL_ROOT, "node_modules/@effect/ui/dist/*.d.ts")],
    "react": [join(EVAL_ROOT, "node_modules/@types/react/index.d.ts")],
    "react/jsx-runtime": [join(EVAL_ROOT, "node_modules/@types/react/jsx-runtime.d.ts")],
    "@angular/core": [join(EVAL_ROOT, "node_modules/@angular/core/types/core.d.ts")],
    "@pocketjs/vue-vapor-adapter": [join(EVAL_ROOT, "adapters/vue-vapor/index.ts")],
    "@pocketjs/octane-adapter": [join(EVAL_ROOT, "adapters/octane/index.tsx")],
    "@pocketjs/svelte-adapter": [join(EVAL_ROOT, "adapters/svelte/index.ts")],
    "@pocketjs/effect-ui-adapter": [join(EVAL_ROOT, "adapters/effect-ui/types.d.ts")],
    "@pocketjs/vanilla-adapter": [join(EVAL_ROOT, "adapters/vanilla/index.ts")],
    "@pocketjs/react-adapter": [join(EVAL_ROOT, "adapters/react/index.ts")],
    "@pocketjs/angular-adapter": [join(EVAL_ROOT, "adapters/angular/index.ts")],
    "@pocketjs/rezor-adapter": [join(EVAL_ROOT, "adapters/rezor/index.ts")],
    "@pocketjs/rezor-adapter/jsx-runtime": [join(EVAL_ROOT, "adapters/rezor/jsx-runtime.d.ts")],
    "@rezor/web": [join(EVAL_ROOT, "adapters/rezor/index.ts")],
  };

  return {
    compilerOptions: {
      target: "ES2022",
      module: "ESNext",
      moduleResolution: "bundler",
      strict: true,
      ...(fw === "effect-ui" ? { exactOptionalPropertyTypes: true } : {}),
      ...(fw === "angular" ? { experimentalDecorators: true } : {}),
      noEmit: true,
      skipLibCheck: true,
      allowImportingTsExtensions: true,
      ...(fw === "solid" || fw === "vue-vapor" || fw === "octane"
        ? { jsx: "preserve", jsxImportSource: "solid-js" }
        : fw === "react"
          ? { jsx: "react-jsx", jsxImportSource: "react" }
          : fw === "rezor"
            ? { jsx: "preserve", jsxImportSource: "@pocketjs/rezor-adapter", types: [] }
            : {}),
      paths: basePaths,
    },
    include: [
      "src/**/*.ts",
      "src/**/*.tsx",
      ...(fw === "solid" || fw === "vue-vapor" || fw === "octane"
        ? [join(REPO_ROOT, "framework/src/jsx.d.ts")]
        : []),
    ],
  };
}

export function starterFilesFor(fw: FrameworkId, title: string): Record<string, string> {
  if (fw === "solid") {
    return {
      "src/App.tsx": `import { View, Text } from "@pocketjs/framework/components";

export default function App() {
  return (
    <View class="w-full h-full bg-[#0f1117] items-center justify-center">
      <Text class="text-base font-bold text-white">${title}</Text>
    </View>
  );
}
`,
      "src/main.tsx": `import { mount } from "@pocketjs/framework";
import App from "./App.tsx";

mount(() => <App />);
`,
    };
  }
  if (fw === "vue-vapor") {
    return {
      "src/App.tsx": `import { View, Text } from "@pocketjs/vue-vapor-adapter";

export default function App() {
  return (
    <View class="w-full h-full bg-[#0f1117] items-center justify-center">
      <Text class="text-base font-bold text-white">${title}</Text>
    </View>
  );
}
`,
      "src/main.tsx": `import { mount } from "@pocketjs/vue-vapor-adapter";
import App from "./App.tsx";

mount(() => <App />);
`,
    };
  }
  if (fw === "octane") {
    return {
      "src/App.tsx": `import { View, Text } from "@pocketjs/octane-adapter";

export default function App() {
  return (
    <View class="w-full h-full bg-[#0f1117] items-center justify-center">
      <Text class="text-base font-bold text-white">${title}</Text>
    </View>
  );
}
`,
      "src/main.tsx": `import { mount } from "@pocketjs/octane-adapter";
import App from "./App.tsx";

mount(App);
`,
    };
  }
  if (fw === "svelte") {
    return {
      "src/svelte.d.ts": `declare module "*.svelte" {
  import type { Component } from "svelte";
  const component: Component<any>;
  export default component;
}
`,
      "src/App.svelte": `<script lang="ts">
  // Starter Svelte 5 component
</script>

<view class="w-full h-full bg-[#0f1117] items-center justify-center">
  <text class="text-base font-bold text-white">${title}</text>
</view>
`,
      "src/main.ts": `import { mount } from "@pocketjs/svelte-adapter";
import App from "./App.svelte";

mount(App);
`,
    };
  }
  if (fw === "effect-ui") {
    return {
      "src/App.ts": `import { UiSchema } from "@effect/ui";
import { Schema } from "effect";
import { Pocket } from "@pocketjs/effect-ui-adapter";

const Model = Schema.Struct({});
const Message = UiSchema.TaggedEnum({});

export const App = Pocket.component({
  name: "StarterApp",
  model: Model,
  message: Message,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.view.class("w-full h-full bg-[#0f1117] items-center justify-center").children(
      h.text.class("text-base font-bold text-white").children("${title}"),
    ),
});
`,
      "src/main.ts": `import { mount } from "@pocketjs/effect-ui-adapter";
import { App } from "./App.ts";

mount(App, {});
`,
    };
  }
  if (fw === "vanilla") {
    return {
      "src/App.ts": `import { el, insertNode, type NodeMirror } from "@pocketjs/vanilla-adapter";

export function mountApp(root: NodeMirror): () => void {
  const box = el(
    "view",
    { class: "w-full h-full bg-[#0f1117] items-center justify-center" },
    el("text", { class: "text-base font-bold text-white" }, "${title}"),
  );
  insertNode(root, box);
  return () => {};
}
`,
      "src/main.ts": `import { mount } from "@pocketjs/vanilla-adapter";
import { mountApp } from "./App.ts";

mount(mountApp);
`,
    };
  }
  if (fw === "react") {
    return {
      "src/App.tsx": `import { View, Text } from "@pocketjs/react-adapter";

export default function App() {
  return (
    <View class="w-full h-full bg-[#0f1117] items-center justify-center">
      <Text class="text-base font-bold text-white">${title}</Text>
    </View>
  );
}
`,
      "src/main.tsx": `import { mount } from "@pocketjs/react-adapter";
import App from "./App.tsx";

mount(App);
`,
    };
  }
  if (fw === "rezor") {
    return {
      "src/App.tsx": `import { component } from "@pocketjs/rezor-adapter";

export const App = component(
  () => ({}),
  ($) => (
    <view class="w-full h-full bg-[#0f1117] items-center justify-center">
      <text class="text-base font-bold text-white">${title}</text>
    </view>
  ),
);

export default App;
`,
      "src/main.tsx": `import { mount } from "@pocketjs/rezor-adapter";
import { App } from "./App.tsx";

mount(App);
`,
    };
  }
  // angular
  return {
    "src/App.ts": `import {
  Component,
  ChangeDetectionStrategy,
  CUSTOM_ELEMENTS_SCHEMA,
} from "@pocketjs/angular-adapter";

@Component({
  selector: "app-root",
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: \`
    <view class="w-full h-full bg-[#0f1117] items-center justify-center">
      <text class="text-base font-bold text-white">${title}</text>
    </view>
  \`,
})
export class AppComponent {}
`,
    "src/main.ts": `import { mount } from "@pocketjs/angular-adapter";
import { AppComponent } from "./App.ts";

mount(AppComponent);
`,
  };
}

export function builtinHostConfig(opts: {
  fw: "solid";
  id: string;
  title: string;
  width: number;
  height: number;
  host: "ipodtouch4-dev" | "psp-runtime";
}): string {
  return `import { defineHostConfig } from "@pocketjs/framework/host-config";

export default defineHostConfig({
  hosts: ["${opts.host}"],
  app: {
    id: "${opts.id}",
    title: "${opts.title}",
    version: "0.1.0",
    entry: "src/main.tsx",
    output: "app",
    framework: "${opts.fw}",
    viewport: {
      fixed: { logical: [[${opts.width}, ${opts.height}]], presentation: "native" },
      dynamic: { default: [${opts.width}, ${opts.height}], min: [${opts.width}, ${opts.height}], max: [${opts.width}, ${opts.height}] },
    },
    features: ["input.touch", "text.glyphs.baked"],
  },
});
`;
}

export function workspacePackageJson(opts: {
  name: string;
  fw: FrameworkId;
  width: number;
  height: number;
  density: number;
}): string {
  const toolScript = join(EVAL_ROOT, "lib/workspace-tool.ts");
  const flags = `--viewport=${opts.width}x${opts.height} --density=${opts.density}`;
  return (
    JSON.stringify(
      {
        name: opts.name,
        private: true,
        type: "module",
        scripts: {
          check: `bun ${toolScript} check ${opts.fw} ${flags}`,
          build: `bun ${toolScript} build ${opts.fw} ${flags}`,
          sim: `bun ${toolScript} sim ${opts.fw} ${flags}`,
        },
      },
      null,
      2,
    ) + "\n"
  );
}
