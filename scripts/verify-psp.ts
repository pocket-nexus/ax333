// Empirically test all 8 UI frameworks on real Sony PSP 333MHz MIPS emulation
// (`PPSSPPHeadless` + PocketJS generic `psp-runtime` bench EBOOT + 8MB arena).
//
// Zero assumptions: every framework compiles an identical interactive 480x272
// list workload (30 items + D-pad/frame updates) at density=1, packs into a
// real `.pkb` bundle, and executes 70 frames on PPSSPPHeadless.
//
// Usage:
//   bun eval/verify-psp.ts [--frameworks=solid,react,angular,...] [--mode=smoke|stress]

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ADAPTERS, ALL_FRAMEWORKS, type FrameworkId } from "../adapters/registry.ts";
import { RUNS_DIR } from "../lib/pocket-root.ts";
import { ensurePspBenchEboot, runPspGate, type PspGateResult } from "../lib/psp-gate.ts";

const TMP_ROOT = resolve(RUNS_DIR, "psp-verify");

function writeHostConfig(dir: string, fw: "solid"): void {
  writeFileSync(
    join(dir, "pocket.host.config.ts"),
    `import { defineHostConfig } from "@pocketjs/framework/host-config";
export default defineHostConfig({
  hosts: ["psp-runtime"],
  app: {
    id: "dev.pocket-nexus.psp-${fw}",
    title: "PSP ${fw}",
    version: "0.1.0",
    entry: "src/main.tsx",
    output: "app",
    framework: "${fw}",
    viewport: {
      fixed: { logical: [[480, 272]], presentation: "native" },
      dynamic: { default: [480, 272], min: [480, 272], max: [480, 272] },
    },
    features: ["text.glyphs.baked"],
  },
});
`,
    "utf8",
  );
}

/**
 * Identical 480x272 interactive 12-visible-row list (over 30 items) that reacts
 * to the bench EBOOT's injected D-pad presses (frames 15, 25, 35, 45) plus a
 * periodic counter update every 10 frames so we measure both boot cost AND
 * steady-state reactive update cost on 333MHz QuickJS.
 */
function scaffoldPspApp(fw: FrameworkId, dir: string, visibleRows = 10): void {
  mkdirSync(join(dir, "src"), { recursive: true });
  const totalItems = Math.max(30, visibleRows + 12);
  const maxStart = Math.max(0, totalItems - visibleRows);
  const initItems = `Array.from({ length: ${totalItems} }, (_, i) => ({ id: i + 1, title: "Issue #" + (i + 1) + " Triage item", done: i % 5 === 0 }))`;

  if (fw === "solid") {
    writeHostConfig(dir, "solid");
    writeFileSync(
      join(dir, "src/main.tsx"),
      `import { createSignal, For } from "solid-js";
import { mount } from "@pocketjs/framework";
import { BTN } from "@pocketjs/framework/input";
import { onFrame } from "@pocketjs/framework/lifecycle";
import { View, Text } from "@pocketjs/framework/components";

function App() {
  const [items, setItems] = createSignal(${initItems});
  const [selected, setSelected] = createSignal(0);
  const [tick, setTick] = createSignal(0);
  let prev = 0;

  onFrame((buttons) => {
    const down = buttons & ~prev;
    prev = buttons;
    const t = tick() + 1;
    if (t % 10 === 0) setTick(t);
    else setTick(t);
    if (down & BTN.DOWN) setSelected((i) => Math.min(29, i + 1));
    if (down & BTN.UP) setSelected((i) => Math.max(0, i - 1));
    if (down & BTN.CIRCLE) {
      const idx = selected();
      setItems((xs) => xs.map((it, i) => (i === idx ? { ...it, done: !it.done } : it)));
    }
  });

  const visible = () => {
    const start = Math.max(0, Math.min(${maxStart}, selected() - 4));
    return items().slice(start, start + ${visibleRows});
  };

  return (
    <View class="w-full h-full bg-[#111318] flex-col p-2">
      <Text class="text-sm font-bold text-white">{"PSP Bench SolidJS | sel=" + selected() + " f=" + tick()}</Text>
      <For each={visible()}>
        {(item) => (
          <View class="flex-row justify-between px-2 py-1 bg-[#1e222b]">
            <Text class="text-xs text-white">{(item.done ? "[x] " : "[ ] ") + item.title}</Text>
          </View>
        )}
      </For>
    </View>
  );
}

mount(() => <App />);
`,
    );
  } else if (fw === "vue-vapor") {
    writeFileSync(
      join(dir, "src/main.tsx"),
      `import { ref, computed } from "vue";
import { mount, BTN, onFrame, View, Text } from "@pocketjs/vue-vapor-adapter";

function App() {
  const items = ref(${initItems});
  const selected = ref(0);
  const tick = ref(0);
  let prev = 0;

  onFrame((buttons) => {
    const down = buttons & ~prev;
    prev = buttons;
    tick.value += 1;
    if (down & BTN.DOWN) selected.value = Math.min(29, selected.value + 1);
    if (down & BTN.UP) selected.value = Math.max(0, selected.value - 1);
    if (down & BTN.CIRCLE) {
      const idx = selected.value;
      items.value = items.value.map((it, i) => (i === idx ? { ...it, done: !it.done } : it));
    }
  });

  const visible = computed(() => {
    const start = Math.max(0, Math.min(${maxStart}, selected.value - 4));
    return items.value.slice(start, start + ${visibleRows});
  });

  return (
    <View class="w-full h-full bg-[#111318] flex-col p-2">
      <Text class="text-sm font-bold text-white">{"PSP Bench VueVapor | sel=" + selected.value + " f=" + tick.value}</Text>
      {visible.value.map((item) => (
        <View key={item.id} class="flex-row justify-between px-2 py-1 bg-[#1e222b]">
          <Text class="text-xs text-white">{(item.done ? "[x] " : "[ ] ") + item.title}</Text>
        </View>
      ))}
    </View>
  );
}

mount(() => <App />);
`,
    );
  } else if (fw === "octane") {
    writeFileSync(
      join(dir, "src/main.tsx"),
      `import { useState, useRef } from "octane";
import { mount, BTN, useFrame, View, Text } from "@pocketjs/octane-adapter";

function App() {
  const [items, setItems] = useState(() => ${initItems});
  const [selected, setSelected] = useState(0);
  const [tick, setTick] = useState(0);
  const prevRef = useRef(0);

  useFrame((buttons) => {
    const down = buttons & ~prevRef.current;
    prevRef.current = buttons;
    setTick((t) => t + 1);
    if (down & BTN.DOWN) setSelected((i) => Math.min(29, i + 1));
    if (down & BTN.UP) setSelected((i) => Math.max(0, i - 1));
    if (down & BTN.CIRCLE) {
      setItems((xs) => xs.map((it, i) => (i === selected ? { ...it, done: !it.done } : it)));
    }
  });

  const start = Math.max(0, Math.min(${maxStart}, selected - 4));
  const visible = items.slice(start, start + ${visibleRows});

  return (
    <View class="w-full h-full bg-[#111318] flex-col p-2">
      <Text class="text-sm font-bold text-white">{"PSP Bench Octane | sel=" + selected + " f=" + tick}</Text>
      {visible.map((item) => (
        <View key={item.id} class="flex-row justify-between px-2 py-1 bg-[#1e222b]">
          <Text class="text-xs text-white">{(item.done ? "[x] " : "[ ] ") + item.title}</Text>
        </View>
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
  import { onFrame, BTN } from "@pocketjs/svelte-adapter";

  let items = $state(${initItems});
  let selected = $state(0);
  let tick = $state(0);
  let prev = 0;

  onFrame((buttons) => {
    const down = buttons & ~prev;
    prev = buttons;
    tick += 1;
    if (down & BTN.DOWN) selected = Math.min(29, selected + 1);
    if (down & BTN.UP) selected = Math.max(0, selected - 1);
    if (down & BTN.CIRCLE) {
      items = items.map((it, i) => (i === selected ? { ...it, done: !it.done } : it));
    }
  });

  let visible = $derived.by(() => {
    const start = Math.max(0, Math.min(${maxStart}, selected - 4));
    return items.slice(start, start + ${visibleRows});
  });
</script>

<view class="w-full h-full bg-[#111318] flex-col p-2">
  <text class="text-sm font-bold text-white">PSP Bench Svelte5 | sel={selected} f={tick}</text>
  {#each visible as item (item.id)}
    <view class="flex-row justify-between px-2 py-1 bg-[#1e222b]">
      <text class="text-xs text-white">{(item.done ? "[x] " : "[ ] ") + item.title}</text>
    </view>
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
import { mount, Pocket, PocketSubscription, BTN } from "@pocketjs/effect-ui-adapter";

const ItemSchema = Schema.Struct({
  id: Schema.Number,
  title: Schema.String,
  done: Schema.Boolean,
});

const Model = Schema.Struct({
  items: Schema.Array(ItemSchema),
  selected: Schema.Number,
  tick: Schema.Number,
  prevButtons: Schema.Number,
});

const Message = UiSchema.TaggedEnum({
  Frame: { buttons: Schema.Number },
});

const App = Pocket.component({
  name: "PspBenchEffect",
  model: Model,
  message: Message,
}).make({
  init: () => ({
    items: ${initItems},
    selected: 0,
    tick: 0,
    prevButtons: 0,
  }),
  update: {
    Frame: ($, { buttons }) => {
      const down = buttons & ~$.model.prevButtons;
      let selected = $.model.selected;
      if (down & BTN.DOWN) selected = Math.min(29, selected + 1);
      if (down & BTN.UP) selected = Math.max(0, selected - 1);
      const items =
        down & BTN.CIRCLE
          ? $.model.items.map((it, i) => (i === selected ? { ...it, done: !it.done } : it))
          : $.model.items;
      return $.evolve({
        items: () => items,
        selected: () => selected,
        tick: (t) => t + 1,
        prevButtons: () => buttons,
      });
    },
  },
  subscriptions: () => [
    PocketSubscription.onFrame("main-frame", (buttons) => Message.Frame({ buttons })),
  ],
  view: (h, model) => {
    const start = Math.max(0, Math.min(${maxStart}, model.selected - 4));
    const visible = model.items.slice(start, start + ${visibleRows});
    return h.view.class("w-full h-full bg-[#111318] flex-col p-2").children(
      h.text.class("text-sm font-bold text-white").children("PSP Bench EffectUI | sel=" + model.selected + " f=" + model.tick),
      ...visible.map((item) =>
        h.view.key(String(item.id)).class("flex-row justify-between px-2 py-1 bg-[#1e222b]").children(
          h.text.class("text-xs text-white").children((item.done ? "[x] " : "[ ] ") + item.title),
        ),
      ),
    );
  },
});

mount(App, {});
`,
    );
  } else if (fw === "vanilla") {
    writeFileSync(
      join(dir, "src/main.ts"),
      `import { mount, el, setChildren, insertNode, onFrame, BTN } from "@pocketjs/vanilla-adapter";

mount((root) => {
  let items = ${initItems};
  let selected = 0;
  let tick = 0;
  let prev = 0;

  const header = el("text", { class: "text-sm font-bold text-white" }, "PSP Bench Vanilla | sel=0 f=0");
  const list = el("view", { class: "flex-col" });
  insertNode(root, el("view", { class: "w-full h-full bg-[#111318] flex-col p-2" }, header, list));

  const rowTexts = Array.from({ length: ${visibleRows} }, () => el("text", { class: "text-xs text-white" }, ""));
  setChildren(
    list,
    rowTexts.map((t) => el("view", { class: "flex-row justify-between px-2 py-1 bg-[#1e222b]" }, t)),
  );

  function renderRows() {
    const start = Math.max(0, Math.min(${maxStart}, selected - 4));
    for (let i = 0; i < ${visibleRows}; i++) {
      const item = items[start + i]!;
      setChildren(rowTexts[i]!, [(item.done ? "[x] " : "[ ] ") + item.title]);
    }
  }
  renderRows();

  return onFrame((buttons) => {
    const down = buttons & ~prev;
    prev = buttons;
    tick += 1;
    setChildren(header, ["PSP Bench Vanilla | sel=" + selected + " f=" + tick]);
    let dirty = false;
    if (down & BTN.DOWN) { selected = Math.min(29, selected + 1); dirty = true; }
    if (down & BTN.UP) { selected = Math.max(0, selected - 1); dirty = true; }
    if (down & BTN.CIRCLE) {
      items = items.map((it, i) => (i === selected ? { ...it, done: !it.done } : it));
      dirty = true;
    }
    if (dirty) renderRows();
  });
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
      `import { useState, useRef } from "react";
import { mount, View, Text, useFrame, BTN } from "@pocketjs/react-adapter";

function App() {
  const [items, setItems] = useState(() => ${initItems});
  const [selected, setSelected] = useState(0);
  const [tick, setTick] = useState(0);
  const prevRef = useRef(0);

  useFrame((buttons) => {
    const down = buttons & ~prevRef.current;
    prevRef.current = buttons;
    setTick((t) => t + 1);
    if (down & BTN.DOWN) setSelected((i) => Math.min(29, i + 1));
    if (down & BTN.UP) setSelected((i) => Math.max(0, i - 1));
    if (down & BTN.CIRCLE) {
      setItems((xs) => xs.map((it, i) => (i === selected ? { ...it, done: !it.done } : it)));
    }
  });

  const start = Math.max(0, Math.min(${maxStart}, selected - 4));
  const visible = items.slice(start, start + ${visibleRows});

  return (
    <View class="w-full h-full bg-[#111318] flex-col p-2">
      <Text class="text-sm font-bold text-white">{"PSP Bench React19 | sel=" + selected + " f=" + tick}</Text>
      {visible.map((item) => (
        <View key={item.id} class="flex-row justify-between px-2 py-1 bg-[#1e222b]">
          <Text class="text-xs text-white">{(item.done ? "[x] " : "[ ] ") + item.title}</Text>
        </View>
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
  computed,
  mount,
  onFrame,
  BTN,
} from "@pocketjs/angular-adapter";

@Component({
  selector: "app-root",
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: \`
    <view class="w-full h-full bg-[#111318] flex-col p-2">
      <text class="text-sm font-bold text-white">PSP Bench Angular22 | sel={{ selected() }} f={{ tick() }}</text>
      @for (item of visible(); track item.id) {
        <view class="flex-row justify-between px-2 py-1 bg-[#1e222b]">
          <text class="text-xs text-white">{{ (item.done ? '[x] ' : '[ ] ') + item.title }}</text>
        </view>
      }
    </view>
  \`,
})
class AppComponent {
  readonly items = signal(${initItems});
  readonly selected = signal(0);
  readonly tick = signal(0);
  readonly visible = computed(() => {
    const start = Math.max(0, Math.min(${maxStart}, this.selected() - 4));
    return this.items().slice(start, start + ${visibleRows});
  });
  private prev = 0;

  constructor() {
    onFrame((buttons) => {
      const down = buttons & ~this.prev;
      this.prev = buttons;
      this.tick.update((t) => t + 1);
      if (down & BTN.DOWN) this.selected.update((i) => Math.min(29, i + 1));
      if (down & BTN.UP) this.selected.update((i) => Math.max(0, i - 1));
      if (down & BTN.CIRCLE) {
        const idx = this.selected();
        this.items.update((xs) => xs.map((it, i) => (i === idx ? { ...it, done: !it.done } : it)));
      }
    });
  }
}

mount(AppComponent);
`,
    );
  } else if (fw === "rezor") {
    writeFileSync(
      join(dir, "src/main.tsx"),
      `import { component, mount, useState, useMemo, useRef, useFrame, BTN } from "@pocketjs/rezor-adapter";

const App = component(
  () => {
    const [items, setItems] = useState(${initItems});
    const [selected, setSelected] = useState(0);
    const [tick, setTick] = useState(0);
    const prevRef = useRef(0);

    useFrame((buttons) => {
      const down = buttons & ~prevRef.current;
      prevRef.current = buttons;
      setTick((t) => t + 1);
      if (down & BTN.DOWN) setSelected((i) => Math.min(29, i + 1));
      if (down & BTN.UP) setSelected((i) => Math.max(0, i - 1));
      if (down & BTN.CIRCLE) {
        setItems((xs) => xs.map((it, i) => (i === selected ? { ...it, done: !it.done } : it)));
      }
    });

    const visible = useMemo(() => {
      const start = Math.max(0, Math.min(${maxStart}, selected - 4));
      return items.slice(start, start + ${visibleRows});
    }, [items, selected]);

    return { selected, tick, visible };
  },
  ($) => (
    <view class="w-full h-full bg-[#111318] flex-col p-2">
      <text class="text-sm font-bold text-white">PSP Bench Rezor | sel={$.selected} f={$.tick}</text>
      {$.visible.map((item) => (
        <view key={item.id} class="flex-row justify-between px-2 py-1 bg-[#1e222b]">
          <text class="text-xs text-white">{(item.done ? "[x] " : "[ ] ") + item.title}</text>
        </view>
      ))}
    </view>
  ),
);

mount(App);
`,
    );
  }
}

async function main(): Promise<void> {
  const fwArg = process.argv.find((a) => a.startsWith("--frameworks="));
  const rowsArg = process.argv.find((a) => a.startsWith("--rows="));
  const visibleRows = rowsArg ? Math.max(1, Number(rowsArg.slice("--rows=".length)) || 10) : 10;
  const frameworks: FrameworkId[] = fwArg
    ? (fwArg.slice("--frameworks=".length).split(",").filter(Boolean) as FrameworkId[])
    : [...ALL_FRAMEWORKS];

  await ensurePspBenchEboot();
  rmSync(TMP_ROOT, { recursive: true, force: true });
  mkdirSync(TMP_ROOT, { recursive: true });

  console.log(`Running empirical Sony PSP 333MHz (PPSSPPHeadless + 8MB arena, ${visibleRows} visible rows) verification...\n`);
  const rows: Array<{
    fw: FrameworkId;
    jsKB: number;
    pakKB: number;
    gate: PspGateResult;
  }> = [];

  for (const fw of frameworks) {
    const ws = join(TMP_ROOT, fw);
    const outdir = join(TMP_ROOT, "dist", fw);
    scaffoldPspApp(fw, ws, visibleRows);
    const built = await ADAPTERS[fw].build(ws, outdir, { density: 1 });
    if (!built.ok) {
      console.log(`FAIL [${fw.padEnd(9)}] build error: ${built.stderr.slice(0, 200)}`);
      rows.push({
        fw,
        jsKB: 0,
        pakKB: 0,
        gate: { ran: false, passed: false, level: "60fps", failReason: "build failed", hostWallMs: 0 },
      });
      continue;
    }

    const gate = await runPspGate({
      label: `psp-${fw}`,
      jsPath: built.jsPath,
      pakPath: built.pakPath,
      level: "60fps",
      timeoutSec: 25,
    });
    rows.push({
      fw,
      jsKB: built.jsBytes / 1024,
      pakKB: built.pakBytes / 1024,
      gate,
    });

    const m = gate.metrics;
    if (m) {
      const status = gate.passed ? "PASS 60fps" : "BOOT-ONLY ";
      console.log(
        `${status} [${fw.padEnd(9)}] js=${(built.jsBytes / 1024).toFixed(0).padStart(4)}KB ` +
          `eval=${(m.eval_us / 1000).toFixed(1).padStart(6)}ms ` +
          `f0=${(m.boot_to_frame0_us / 1000).toFixed(1).padStart(6)}ms ` +
          `js/f=${(m.avg_js_us / 1000).toFixed(2).padStart(5)}ms ` +
          `work/f=${(m.avg_work_us / 1000).toFixed(2).padStart(5)}ms ` +
          `max=${(m.max_work_us / 1000).toFixed(2).padStart(5)}ms ` +
          `arena=${(m.arena_bump_bytes / (1024 * 1024)).toFixed(2)}MB` +
          (gate.failReason ? `  (${gate.failReason})` : ""),
      );
    } else {
      console.log(
        `FAIL-BOOT  [${fw.padEnd(9)}] js=${(built.jsBytes / 1024).toFixed(0).padStart(4)}KB ` +
          `wall=${gate.hostWallMs}ms  reason=${gate.failReason}`,
      );
      if (gate.stderrSnippet) {
        const snippet = gate.stderrSnippet.trim().split("\n").slice(-4).join(" | ");
        if (snippet) console.log(`           stderr: ${snippet}`);
      }
      if (gate.stdoutSnippet) {
        const snippet = gate.stdoutSnippet.trim().split("\n").slice(-4).join(" | ");
        if (snippet) console.log(`           stdout: ${snippet}`);
      }
    }
  }

  writeFileSync(join(TMP_ROOT, "psp-verify-results.json"), JSON.stringify(rows, null, 2));
  console.log(`\nSaved raw PSP results to ${join(TMP_ROOT, "psp-verify-results.json")}`);
}

main();
