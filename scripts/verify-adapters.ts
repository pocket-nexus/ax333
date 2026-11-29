// Smoke-test all 8 framework adapters (Solid, Vue Vapor, Octane, Svelte 5,
// Effect UI, Vanilla, React 19, Angular 22) on PocketJS's deterministic WASM simulator.
//
// Each adapter compiles an identical interactive test app:
//   - Renders initial list ["Alpha", "Beta"] + "Count: 0"
//   - Tap gesture increments count AND appends "Gamma" on count=1
//   - Virtual timer `after(0.5, ...)` sets "Timer: fired"
//   - Verifies rendered pixels are non-black and native tree reflects updates.

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ADAPTERS, ALL_FRAMEWORKS, type FrameworkId } from "../adapters/registry.ts";
import { RUNS_DIR } from "../lib/pocket-root.ts";
import { __packTouch, bootBundle, treeHasText } from "../lib/sim-runner.ts";

const TMP_ROOT = resolve(RUNS_DIR, "adapter-smoke");

function writeHostConfig(dir: string, fw: "solid" | "vue-vapor" | "octane"): void {
  writeFileSync(
    join(dir, "pocket.host.config.ts"),
    `import { defineHostConfig } from "@pocketjs/framework/host-config";
export default defineHostConfig({
  hosts: ["ipodtouch4-dev"],
  app: {
    id: "dev.pocket-nexus.smoke-${fw}",
    title: "Smoke ${fw}",
    version: "0.1.0",
    entry: "src/main.tsx",
    output: "app",
    framework: "${fw}",
    viewport: {
      fixed: { logical: [[320, 480]], presentation: "native" },
      dynamic: { default: [320, 480], min: [320, 480], max: [320, 480] },
    },
    features: ["input.touch", "text.glyphs.baked"],
  },
});
`,
    "utf8",
  );
}

function scaffoldSmokeApp(fw: FrameworkId, dir: string): void {
  mkdirSync(join(dir, "src"), { recursive: true });
  if (fw === "solid") {
    writeHostConfig(dir, "solid");
    writeFileSync(
      join(dir, "src/main.tsx"),
      `import { createSignal, For } from "solid-js";
import { mount } from "@pocketjs/framework";
import { View, Text } from "@pocketjs/framework/components";
import { createGesture } from "@pocketjs/framework/gesture";
import { after } from "@pocketjs/framework/clock";

function App() {
  const [count, setCount] = createSignal(0);
  const [items, setItems] = createSignal(["Alpha", "Beta"]);
  const [timer, setTimer] = createSignal("pending");

  createGesture({
    region: { rect: () => ({ x: 0, y: 0, w: 320, h: 480 }) },
    onTap: () => {
      const next = count() + 1;
      setCount(next);
      if (next === 1) {
        setItems((xs) => [...xs, "Gamma"]);
        after(0.5, () => setTimer("fired"));
      }
    },
  });

  return (
    <View class="w-full h-full bg-[#102030] flex-col p-4">
      <Text class="text-xl font-bold text-white">{"Count: " + count()}</Text>
      <Text class="text-base text-white">{"Timer: " + timer()}</Text>
      <For each={items()}>
        {(item) => <Text class="text-base text-white">{item}</Text>}
      </For>
    </View>
  );
}

mount(() => <App />);
`,
    );
  } else if (fw === "vue-vapor") {
    writeHostConfig(dir, "vue-vapor");
    writeFileSync(
      join(dir, "src/main.tsx"),
      `import { ref } from "vue";
import { mount } from "@pocketjs/framework";
import { View, Text } from "@pocketjs/framework/components";
import { createGesture } from "@pocketjs/framework/gesture";
import { after } from "@pocketjs/framework/clock";

function App() {
  const count = ref(0);
  const items = ref(["Alpha", "Beta"]);
  const timer = ref("pending");

  createGesture({
    region: { rect: () => ({ x: 0, y: 0, w: 320, h: 480 }) },
    onTap: () => {
      count.value += 1;
      if (count.value === 1) {
        items.value = [...items.value, "Gamma"];
        after(0.5, () => { timer.value = "fired"; });
      }
    },
  });

  return (
    <View class="w-full h-full bg-[#102030] flex-col p-4">
      <Text class="text-xl font-bold text-white">{"Count: " + count.value}</Text>
      <Text class="text-base text-white">{"Timer: " + timer.value}</Text>
      {items.value.map((item) => (
        <Text key={item} class="text-base text-white">{item}</Text>
      ))}
    </View>
  );
}

mount(() => <App />);
`,
    );
  } else if (fw === "octane") {
    writeHostConfig(dir, "octane");
    writeFileSync(
      join(dir, "src/main.tsx"),
      `import { useState } from "octane";
import { mount } from "@pocketjs/framework";
import { View, Text } from "@pocketjs/framework/components";
import { useGesture } from "@pocketjs/framework/gesture";
import { after } from "@pocketjs/framework/clock";

function App() {
  const [count, setCount] = useState(0);
  const [items, setItems] = useState(["Alpha", "Beta"]);
  const [timer, setTimer] = useState("pending");

  useGesture({
    region: { rect: () => ({ x: 0, y: 0, w: 320, h: 480 }) },
    onTap: () => {
      const next = count + 1;
      setCount(next);
      if (next === 1) {
        setItems((xs) => [...xs, "Gamma"]);
        after(0.5, () => setTimer("fired"));
      }
    },
  });

  return (
    <View class="w-full h-full bg-[#102030] flex-col p-4">
      <Text class="text-xl font-bold text-white">{"Count: " + count}</Text>
      <Text class="text-base text-white">{"Timer: " + timer}</Text>
      {items.map((item) => (
        <Text key={item} class="text-base text-white">{item}</Text>
      ))}
    </View>
  );
}

mount(App);
`,
    );
  } else if (fw === "svelte") {
    writeFileSync(
      join(dir, "src/App.svelte"),
      `<script lang="ts">
  import { createGesture, after } from "@pocketjs/svelte-adapter";

  let count = $state(0);
  let items = $state(["Alpha", "Beta"]);
  let timer = $state("pending");

  createGesture({
    region: { rect: () => ({ x: 0, y: 0, w: 320, h: 480 }) },
    onTap: () => {
      count += 1;
      if (count === 1) {
        items = [...items, "Gamma"];
        after(0.5, () => { timer = "fired"; });
      }
    },
  });
</script>

<view class="w-full h-full bg-[#102030] flex-col p-4">
  <text class="text-xl font-bold text-white">Count: {count}</text>
  <text class="text-base text-white">Timer: {timer}</text>
  {#each items as item (item)}
    <text class="text-base text-white">{item}</text>
  {/each}
</view>
`,
    );
    writeFileSync(
      join(dir, "src/main.ts"),
      `import { mount } from "@pocketjs/svelte-adapter";
import App from "./App.svelte";
mount(App);
`,
    );
  } else if (fw === "effect-ui") {
    writeFileSync(
      join(dir, "src/main.ts"),
      `import { UiSchema } from "@effect/ui";
import { Schema } from "effect";
import {
  mount,
  Pocket,
  PocketCommand,
  PocketSubscription,
} from "@pocketjs/effect-ui-adapter";

const Model = Schema.Struct({
  count: Schema.Number,
  items: Schema.Array(Schema.String),
  timer: Schema.String,
});

const Message = UiSchema.TaggedEnum({
  Tapped: {},
  TimerFired: {},
});

const App = Pocket.component({
  name: "SmokeApp",
  model: Model,
  message: Message,
}).make({
  init: () => ({
    count: 0,
    items: ["Alpha", "Beta"],
    timer: "pending",
  }),
  update: {
    Tapped: ($) => {
      const next = $.model.count + 1;
      if (next === 1) {
        return $.evolve({
          count: () => next,
          items: (xs) => [...xs, "Gamma"],
        }).run(PocketCommand.after(0.5, Message.TimerFired()));
      }
      return $.evolve({ count: () => next });
    },
    TimerFired: ($) => $.evolve({ timer: () => "fired" }),
  },
  subscriptions: () => [
    PocketSubscription.gesture("tap", {
      region: { rect: () => ({ x: 0, y: 0, w: 320, h: 480 }) },
      onTap: () => Message.Tapped(),
    }),
  ],
  view: (h, model) =>
    h.view.class("w-full h-full bg-[#102030] flex-col p-4").children(
      h.text.class("text-xl font-bold text-white").children("Count: " + model.count),
      h.text.class("text-base text-white").children("Timer: " + model.timer),
      ...model.items.map((item) => h.text.key(item).class("text-base text-white").children(item)),
    ),
});

mount(App, {});
`,
    );
  } else if (fw === "vanilla") {
    writeFileSync(
      join(dir, "src/main.ts"),
      `import {
  mount,
  el,
  setChildren,
  createGesture,
  after,
  insertNode,
} from "@pocketjs/vanilla-adapter";

mount((root) => {
  let count = 0;
  let items = ["Alpha", "Beta"];
  let timer = "pending";

  const countText = el("text", { class: "text-xl font-bold text-white" }, "Count: 0");
  const timerText = el("text", { class: "text-base text-white" }, "Timer: pending");
  const listBox = el("view", { class: "flex-col" });
  const container = el(
    "view",
    { class: "w-full h-full bg-[#102030] flex-col p-4" },
    countText,
    timerText,
    listBox,
  );
  insertNode(root, container);

  function render() {
    setChildren(countText, ["Count: " + count]);
    setChildren(timerText, ["Timer: " + timer]);
    setChildren(
      listBox,
      items.map((item) => el("text", { class: "text-base text-white" }, item)),
    );
  }
  render();

  const gesture = createGesture({
    region: { rect: () => ({ x: 0, y: 0, w: 320, h: 480 }) },
    onTap: () => {
      count += 1;
      if (count === 1) {
        items = [...items, "Gamma"];
        after(0.5, () => {
          timer = "fired";
          render();
        });
      }
      render();
    },
  });

  return () => gesture.dispose();
});
`,
    );
  } else if (fw === "react") {
    writeFileSync(
      join(dir, "tsconfig.json"),
      JSON.stringify({ compilerOptions: { jsx: "react-jsx" } }, null, 2),
    );
    writeFileSync(
      join(dir, "src/main.tsx"),
      `import { useState } from "react";
import { mount, View, Text, useGesture, after } from "@pocketjs/react-adapter";

function App() {
  const [count, setCount] = useState(0);
  const [items, setItems] = useState(["Alpha", "Beta"]);
  const [timer, setTimer] = useState("pending");

  useGesture({
    region: { rect: () => ({ x: 0, y: 0, w: 320, h: 480 }) },
    onTap: () => {
      const next = count + 1;
      setCount(next);
      if (next === 1) {
        setItems((xs) => [...xs, "Gamma"]);
        after(0.5, () => setTimer("fired"));
      }
    },
  });

  return (
    <View class="w-full h-full bg-[#102030] flex-col p-4">
      <Text class="text-xl font-bold text-white">{"Count: " + count}</Text>
      <Text class="text-base text-white">{"Timer: " + timer}</Text>
      {items.map((item) => (
        <Text key={item} class="text-base text-white">{item}</Text>
      ))}
    </View>
  );
}

mount(App);
`,
    );
  } else if (fw === "angular") {
    writeFileSync(
      join(dir, "tsconfig.json"),
      JSON.stringify({ compilerOptions: { experimentalDecorators: true } }, null, 2),
    );
    writeFileSync(
      join(dir, "src/main.ts"),
      `import {
  Component,
  ChangeDetectionStrategy,
  CUSTOM_ELEMENTS_SCHEMA,
  signal,
  mount,
  createGesture,
  after,
} from "@pocketjs/angular-adapter";

@Component({
  selector: "app-root",
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: \`
    <view class="w-full h-full bg-[#102030] flex-col p-4">
      <text class="text-xl font-bold text-white">Count: {{ count() }}</text>
      <text class="text-base text-white">Timer: {{ timer() }}</text>
      @for (item of items(); track item) {
        <text class="text-base text-white">{{ item }}</text>
      }
    </view>
  \`,
})
class AppComponent {
  readonly count = signal(0);
  readonly items = signal(["Alpha", "Beta"]);
  readonly timer = signal("pending");

  constructor() {
    createGesture({
      region: { rect: () => ({ x: 0, y: 0, w: 320, h: 480 }) },
      onTap: () => {
        const next = this.count() + 1;
        this.count.set(next);
        if (next === 1) {
          this.items.update((xs) => [...xs, "Gamma"]);
          after(0.5, () => this.timer.set("fired"));
        }
      },
    });
  }
}

mount(AppComponent);
`,
    );
  }
}

async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 6; i++) await Promise.resolve();
}

async function main(): Promise<void> {
  rmSync(TMP_ROOT, { recursive: true, force: true });
  mkdirSync(TMP_ROOT, { recursive: true });

  let failures = 0;
  for (const fw of ALL_FRAMEWORKS) {
    const ws = join(TMP_ROOT, fw);
    const outdir = join(TMP_ROOT, "dist", fw);
    scaffoldSmokeApp(fw, ws);
    const adapter = ADAPTERS[fw];
    const built = await adapter.build(ws, outdir);
    if (!built.ok) {
      console.error(`FAIL [${fw}] build failed:\n${built.stderr}\n${built.stdout}`);
      failures++;
      continue;
    }

    try {
      const world = await bootBundle({
        jsPath: built.jsPath,
        pakPath: built.pakPath,
        hz: 60,
        viewport: { width: 320, height: 480, rasterDensity: 2 },
      });
      const step = async (touches?: readonly number[]) => {
        world.frame(0, undefined, touches);
        for (let t = 0; t < world.ticksPerFrame; t++) world.tick();
        await flushMicrotasks();
      };

      for (let i = 0; i < 4; i++) await step();
      const t0 = world.getTree();
      const px = world.render();
      let nonBlack = 0;
      for (let i = 0; i < px.length; i += 4) {
        if (px[i] > 5 || px[i + 1] > 5 || px[i + 2] > 5) nonBlack++;
      }

      if (!treeHasText(t0, "Count: 0") || !treeHasText(t0, "Alpha") || !treeHasText(t0, "Beta")) {
        throw new Error(`initial tree mismatch: ${JSON.stringify(t0).slice(0, 400)}`);
      }
      if (nonBlack < 1000) {
        throw new Error(`rendered frame looks blank (nonBlack=${nonBlack})`);
      }

      // Tap!
      await step([__packTouch(0, 160, 200)]);
      await step([__packTouch(0, 160, 200)]);
      await step();
      await step();
      await step();

      const t1 = world.getTree();
      if (!treeHasText(t1, "Count: 1") || !treeHasText(t1, "Gamma")) {
        throw new Error(`post-tap tree mismatch: ${JSON.stringify(t1).slice(0, 400)}`);
      }

      // Advance 35 virtual frames (~0.58s) -> virtual clock `after(0.5)` fires.
      for (let i = 0; i < 35; i++) await step();
      const t2 = world.getTree();
      if (!treeHasText(t2, "Timer: fired")) {
        throw new Error(`post-timer tree mismatch: ${JSON.stringify(t2).slice(0, 400)}`);
      }

      world.dispose();
      console.log(
        `OK   [${fw.padEnd(9)}] build=${built.durationMs}ms js=${(built.jsBytes / 1024).toFixed(1)}KB pak=${(built.pakBytes / 1024).toFixed(1)}KB nonBlack=${nonBlack}`,
      );
    } catch (err) {
      console.error(`FAIL [${fw}] runtime check failed:`, err);
      failures++;
    }
  }

  if (failures > 0) process.exit(1);
  console.log(`\nAll ${ALL_FRAMEWORKS.length} adapters verified cleanly on PocketJS deterministic sim!`);
}

main();
