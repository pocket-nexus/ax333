# Adding a UI Framework to AX333

AX333 evaluates every framework over the same PocketJS native UI tree (`@pocketjs/framework/adapter` and `@pocketjs/framework/native-tree`), deterministic WASM simulator, and Sony PSP 333MHz runtime gate.

## Adapter Checklist (4 Steps)

### 1. Implement a Native-Tree Adapter in `adapters/<your-framework>/`
Create:
- `adapters/<your-framework>/renderer.ts` — bind your framework's host operations to `@pocketjs/framework/adapter`:
  - `createElement("view" | "text" | "image")`
  - `createTextNode(text)` / `replaceText(node, text)`
  - `createCommentNode(label)` (if your framework uses anchor comments)
  - `insertNode(parent, child, anchor?)` / `removeNode(parent, child)`
  - `setProp(node, name, value, prevValue)` / `applyProps(node, next, prev?)`
- `adapters/<your-framework>/index.ts` — export `mount(...)`, `onFrame`/`useFrame`, `createGesture`/`useGesture`, `createScroller`, `animate`, `jump`, `after`, `BTN`, and host primitives using `mountAdapter(...)`.
- `adapters/<your-framework>/build.ts` — call `buildExternalApp(...)` from `adapters/external-build.ts` with any custom compiler plugin (see `adapters/svelte/build.ts` for a template compiler plugin, `adapters/react/` for a reconciler, `adapters/effect-ui/` for an Elm host, or `adapters/angular/` for a custom `RendererFactory2`).

### 2. Register in `adapters/registry.ts`
Add your framework ID to `FrameworkId`, `ALL_FRAMEWORKS`, and `ADAPTERS`.

### 3. Add Balanced Guide, Starter, and `tsconfig` Entry in `lib/scaffold-common.ts`
Fairness rule: every framework receives identical documentation structure and depth in `FRAMEWORK_GUIDE.md` (mount entry, host primitives & refs, reactivity & keyed lists, frame loop / buttons / gestures / scroller / animation / virtual clock).

### 4. Verify Before Opening a PR
Add smoke cases to `scripts/verify-adapters.ts` and `scripts/verify-psp.ts`, then run:

```bash
bun run verify:adapters
bun run verify:starters
bun run verify:psp -- --frameworks=<your-framework> --rows=10
bun run verify:psp -- --frameworks=<your-framework> --rows=25
```

Do not commit generated workspaces, transcripts, or `.ax333-runs/` directories. Put reproducible commands and measured results in your pull request description.
