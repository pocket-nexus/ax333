// Unified builder & registry for all 8 frameworks evaluated over PocketJS:
//   - Built-in PocketJS framework: solid (default)
//   - External native-tree adapters: vue-vapor, octane, svelte, effect-ui,
//     vanilla, react, angular
//
// Any third-party framework can register itself here by implementing the
// `FrameworkAdapter` interface over `@pocketjs/framework/adapter`.

import { existsSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { POCKETJS_ROOT } from "../lib/pocket-root.ts";
import { buildVueVaporApp } from "./vue-vapor/build.ts";
import { buildOctaneApp } from "./octane/build.ts";
import { buildSvelteApp } from "./svelte/build.ts";
import { buildEffectUiApp } from "./effect-ui/build.ts";
import { buildVanillaApp } from "./vanilla/build.ts";
import { buildReactApp } from "./react/build.ts";
import { buildAngularApp } from "./angular/build.ts";
import { buildRezorApp } from "./rezor/build.ts";
import { buildLvglSimApp } from "../native/lvgl/build.ts";
import { buildHdSimApp, buildMoonbitSimApp } from "../native/lvgl/wasm-build.ts";
import { buildQmlApp } from "../native/qml/build.ts";

const REPO_ROOT = POCKETJS_ROOT;

export type FrameworkId =
  | "solid"
  | "vue-vapor"
  | "octane"
  | "svelte"
  | "effect-ui"
  | "vanilla"
  | "react"
  | "angular"
  /** @rezor/web compiled-template + React-hooks adapter (opt-in via --frameworks=rezor). */
  | "rezor"
  /** Pure C + LVGL v9.6 (native track; opt-in via --frameworks=lvgl). */
  | "lvgl"
  /** hd-lang -> WASM -> wasm2c + LVGL v9.6 (opt-in via --frameworks=hd). */
  | "hd"
  /** MoonBit -> WASM -> wasm2c + LVGL v9.6 (opt-in via --frameworks=moonbit). */
  | "moonbit"
  /** QML / Qt Quick 6 on a deterministic Qt host (opt-in via --frameworks=qml; no PSP build). */
  | "qml";

export function isNativeLvglFramework(fw: FrameworkId): fw is "lvgl" | "hd" | "moonbit" {
  return fw === "lvgl" || fw === "hd" || fw === "moonbit";
}

export function isQmlFramework(fw: FrameworkId): fw is "qml" {
  return fw === "qml";
}

/** Tracks that do not run PocketJS bundles (their own hosts, UI-op accounting and guides). */
export function isNativeFramework(fw: FrameworkId): fw is "lvgl" | "hd" | "moonbit" | "qml" {
  return isNativeLvglFramework(fw) || isQmlFramework(fw);
}

export const ALL_FRAMEWORKS: readonly FrameworkId[] = [
  "solid",
  "vue-vapor",
  "octane",
  "svelte",
  "effect-ui",
  "vanilla",
  "react",
  "angular",
] as const;

export interface BuildAppResult {
  ok: boolean;
  jsPath: string;
  pakPath: string;
  jsBytes: number;
  pakBytes: number;
  stdout: string;
  stderr: string;
  durationMs: number;
}

export interface BuildAppOptions {
  density?: number;
  /** Logical viewport (used by the QML track's load test). */
  viewport?: { width: number; height: number };
}

export interface FrameworkAdapter {
  readonly id: FrameworkId;
  readonly label: string;
  readonly entryFile: string;
  readonly kind: "builtin" | "external" | "native";
  build(workspaceDir: string, outdir: string, opts?: BuildAppOptions): Promise<BuildAppResult>;
}

async function buildBuiltin(
  framework: "solid",
  workspaceDir: string,
  outdir: string,
  opts?: BuildAppOptions,
): Promise<BuildAppResult> {
  const start = performance.now();
  const entry = join(workspaceDir, "src", "main.tsx");
  const density = opts?.density ?? 2;
  const args = [
    process.execPath,
    resolve(REPO_ROOT, "tools/build.ts"),
    entry,
    `--framework=${framework}`,
    `--project-root=${workspaceDir}`,
    `--outdir=${outdir}`,
    `--density=${density}`,
  ];
  const proc = Bun.spawn(args, {
    cwd: REPO_ROOT,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  const suffix = framework === "solid" ? "" : `.${framework}`;
  const candidates = [
    `app${suffix}`,
    `main${suffix}`,
    `${basename(workspaceDir)}-main${suffix}`,
  ];
  let jsPath = join(outdir, `app${suffix}.js`);
  let pakPath = join(outdir, `app${suffix}.pak`);
  for (const name of candidates) {
    const p = join(outdir, `${name}.js`);
    if (existsSync(p)) {
      jsPath = p;
      pakPath = join(outdir, `${name}.pak`);
      break;
    }
  }
  const ok = exitCode === 0 && existsSync(jsPath);
  return {
    ok,
    jsPath,
    pakPath,
    jsBytes: ok ? statSync(jsPath).size : 0,
    pakBytes: ok && existsSync(pakPath) ? statSync(pakPath).size : 0,
    stdout,
    stderr,
    durationMs: Math.round(performance.now() - start),
  };
}

export const ADAPTERS: Record<FrameworkId, FrameworkAdapter> = {
  solid: {
    id: "solid",
    label: "SolidJS",
    entryFile: "src/main.tsx",
    kind: "builtin",
    build: (ws, out, opts) => buildBuiltin("solid", ws, out, opts),
  },
  "vue-vapor": {
    id: "vue-vapor",
    label: "Vue Vapor",
    entryFile: "src/main.tsx",
    kind: "external",
    async build(workspaceDir, outdir, opts) {
      const start = performance.now();
      try {
        const res = await buildVueVaporApp({
          entry: join(workspaceDir, "src", "main.tsx"),
          scanDir: join(workspaceDir, "src"),
          outdir,
          outputName: "app.vue-vapor",
          density: opts?.density,
        });
        return {
          ok: true,
          jsPath: res.jsPath,
          pakPath: res.pakPath,
          jsBytes: res.jsBytes,
          pakBytes: res.pakBytes,
          stdout: `Built Vue Vapor bundle (${res.jsBytes} bytes, ${res.styleCount} styles)`,
          stderr: "",
          durationMs: Math.round(performance.now() - start),
        };
      } catch (err) {
        return {
          ok: false,
          jsPath: join(outdir, "app.vue-vapor.js"),
          pakPath: join(outdir, "app.vue-vapor.pak"),
          jsBytes: 0,
          pakBytes: 0,
          stdout: "",
          stderr: err instanceof Error ? err.stack || err.message : String(err),
          durationMs: Math.round(performance.now() - start),
        };
      }
    },
  },
  octane: {
    id: "octane",
    label: "Octane",
    entryFile: "src/main.tsx",
    kind: "external",
    async build(workspaceDir, outdir, opts) {
      const start = performance.now();
      try {
        const res = await buildOctaneApp({
          entry: join(workspaceDir, "src", "main.tsx"),
          scanDir: join(workspaceDir, "src"),
          outdir,
          outputName: "app.octane",
          density: opts?.density,
        });
        return {
          ok: true,
          jsPath: res.jsPath,
          pakPath: res.pakPath,
          jsBytes: res.jsBytes,
          pakBytes: res.pakBytes,
          stdout: `Built Octane bundle (${res.jsBytes} bytes, ${res.styleCount} styles)`,
          stderr: "",
          durationMs: Math.round(performance.now() - start),
        };
      } catch (err) {
        return {
          ok: false,
          jsPath: join(outdir, "app.octane.js"),
          pakPath: join(outdir, "app.octane.pak"),
          jsBytes: 0,
          pakBytes: 0,
          stdout: "",
          stderr: err instanceof Error ? err.stack || err.message : String(err),
          durationMs: Math.round(performance.now() - start),
        };
      }
    },
  },
  svelte: {
    id: "svelte",
    label: "Svelte 5",
    entryFile: "src/main.ts",
    kind: "external",
    async build(workspaceDir, outdir, opts) {
      const start = performance.now();
      try {
        const res = await buildSvelteApp({
          entry: join(workspaceDir, "src", "main.ts"),
          scanDir: join(workspaceDir, "src"),
          outdir,
          outputName: "app.svelte",
          density: opts?.density,
        });
        return {
          ok: true,
          jsPath: res.jsPath,
          pakPath: res.pakPath,
          jsBytes: res.jsBytes,
          pakBytes: res.pakBytes,
          stdout: `Built Svelte 5 bundle (${res.jsBytes} bytes, ${res.styleCount} styles)`,
          stderr: "",
          durationMs: Math.round(performance.now() - start),
        };
      } catch (err) {
        return {
          ok: false,
          jsPath: join(outdir, "app.svelte.js"),
          pakPath: join(outdir, "app.svelte.pak"),
          jsBytes: 0,
          pakBytes: 0,
          stdout: "",
          stderr: err instanceof Error ? err.stack || err.message : String(err),
          durationMs: Math.round(performance.now() - start),
        };
      }
    },
  },
  "effect-ui": {
    id: "effect-ui",
    label: "Effect UI",
    entryFile: "src/main.ts",
    kind: "external",
    async build(workspaceDir, outdir, opts) {
      const start = performance.now();
      try {
        const res = await buildEffectUiApp({
          entry: join(workspaceDir, "src", "main.ts"),
          scanDir: join(workspaceDir, "src"),
          outdir,
          outputName: "app.effect-ui",
          density: opts?.density,
        });
        return {
          ok: true,
          jsPath: res.jsPath,
          pakPath: res.pakPath,
          jsBytes: res.jsBytes,
          pakBytes: res.pakBytes,
          stdout: `Built Effect UI bundle (${res.jsBytes} bytes, ${res.styleCount} styles)`,
          stderr: "",
          durationMs: Math.round(performance.now() - start),
        };
      } catch (err) {
        return {
          ok: false,
          jsPath: join(outdir, "app.effect-ui.js"),
          pakPath: join(outdir, "app.effect-ui.pak"),
          jsBytes: 0,
          pakBytes: 0,
          stdout: "",
          stderr: err instanceof Error ? err.stack || err.message : String(err),
          durationMs: Math.round(performance.now() - start),
        };
      }
    },
  },
  vanilla: {
    id: "vanilla",
    label: "Vanilla",
    entryFile: "src/main.ts",
    kind: "external",
    async build(workspaceDir, outdir, opts) {
      const start = performance.now();
      try {
        const res = await buildVanillaApp({
          entry: join(workspaceDir, "src", "main.ts"),
          scanDir: join(workspaceDir, "src"),
          outdir,
          outputName: "app.vanilla",
          density: opts?.density,
        });
        return {
          ok: true,
          jsPath: res.jsPath,
          pakPath: res.pakPath,
          jsBytes: res.jsBytes,
          pakBytes: res.pakBytes,
          stdout: `Built Vanilla bundle (${res.jsBytes} bytes, ${res.styleCount} styles)`,
          stderr: "",
          durationMs: Math.round(performance.now() - start),
        };
      } catch (err) {
        return {
          ok: false,
          jsPath: join(outdir, "app.vanilla.js"),
          pakPath: join(outdir, "app.vanilla.pak"),
          jsBytes: 0,
          pakBytes: 0,
          stdout: "",
          stderr: err instanceof Error ? err.stack || err.message : String(err),
          durationMs: Math.round(performance.now() - start),
        };
      }
    },
  },
  react: {
    id: "react",
    label: "React 19",
    entryFile: "src/main.tsx",
    kind: "external",
    async build(workspaceDir, outdir, opts) {
      const start = performance.now();
      try {
        const res = await buildReactApp({
          entry: join(workspaceDir, "src", "main.tsx"),
          scanDir: join(workspaceDir, "src"),
          outdir,
          outputName: "app.react",
          density: opts?.density,
        });
        return {
          ok: true,
          jsPath: res.jsPath,
          pakPath: res.pakPath,
          jsBytes: res.jsBytes,
          pakBytes: res.pakBytes,
          stdout: `Built React 19 bundle (${res.jsBytes} bytes, ${res.styleCount} styles)`,
          stderr: "",
          durationMs: Math.round(performance.now() - start),
        };
      } catch (err) {
        return {
          ok: false,
          jsPath: join(outdir, "app.react.js"),
          pakPath: join(outdir, "app.react.pak"),
          jsBytes: 0,
          pakBytes: 0,
          stdout: "",
          stderr: err instanceof Error ? err.stack || err.message : String(err),
          durationMs: Math.round(performance.now() - start),
        };
      }
    },
  },
  angular: {
    id: "angular",
    label: "Angular 22",
    entryFile: "src/main.ts",
    kind: "external",
    async build(workspaceDir, outdir, opts) {
      const start = performance.now();
      try {
        const res = await buildAngularApp({
          entry: join(workspaceDir, "src", "main.ts"),
          scanDir: join(workspaceDir, "src"),
          outdir,
          outputName: "app.angular",
          density: opts?.density,
        });
        return {
          ok: true,
          jsPath: res.jsPath,
          pakPath: res.pakPath,
          jsBytes: res.jsBytes,
          pakBytes: res.pakBytes,
          stdout: `Built Angular 22 bundle (${res.jsBytes} bytes, ${res.styleCount} styles)`,
          stderr: "",
          durationMs: Math.round(performance.now() - start),
        };
      } catch (err) {
        return {
          ok: false,
          jsPath: join(outdir, "app.angular.js"),
          pakPath: join(outdir, "app.angular.pak"),
          jsBytes: 0,
          pakBytes: 0,
          stdout: "",
          stderr: err instanceof Error ? err.stack || err.message : String(err),
          durationMs: Math.round(performance.now() - start),
        };
      }
    },
  },
  rezor: {
    id: "rezor",
    label: "Rezor",
    entryFile: "src/main.tsx",
    kind: "external",
    async build(workspaceDir, outdir, opts) {
      const start = performance.now();
      try {
        const res = await buildRezorApp({
          entry: join(workspaceDir, "src", "main.tsx"),
          scanDir: join(workspaceDir, "src"),
          outdir,
          outputName: "app.rezor",
          density: opts?.density,
        });
        return {
          ok: true,
          jsPath: res.jsPath,
          pakPath: res.pakPath,
          jsBytes: res.jsBytes,
          pakBytes: res.pakBytes,
          stdout: `Built Rezor bundle (${res.jsBytes} bytes, ${res.styleCount} styles)`,
          stderr: "",
          durationMs: Math.round(performance.now() - start),
        };
      } catch (err) {
        return {
          ok: false,
          jsPath: join(outdir, "app.rezor.js"),
          pakPath: join(outdir, "app.rezor.pak"),
          jsBytes: 0,
          pakBytes: 0,
          stdout: "",
          stderr: err instanceof Error ? err.stack || err.message : String(err),
          durationMs: Math.round(performance.now() - start),
        };
      }
    },
  },
  lvgl: {
    id: "lvgl",
    label: "C + LVGL 9.6",
    entryFile: "src/main.c",
    kind: "native",
    async build(workspaceDir, outdir) {
      // jsPath carries the simulator shared library (app.dylib) for this track.
      const res = await buildLvglSimApp(workspaceDir, outdir);
      return {
        ok: res.ok,
        jsPath: res.dylibPath,
        pakPath: "",
        jsBytes: res.bytes,
        pakBytes: 0,
        stdout: res.stdout,
        stderr: res.stderr,
        durationMs: res.durationMs,
      };
    },
  },
  hd: {
    id: "hd",
    label: "hd-lang + LVGL 9.6",
    entryFile: "src/main.hd",
    kind: "native",
    async build(workspaceDir, outdir) {
      const res = await buildHdSimApp(workspaceDir, outdir);
      return {
        ok: res.ok,
        jsPath: res.dylibPath,
        pakPath: "",
        jsBytes: res.bytes,
        pakBytes: 0,
        stdout: res.stdout,
        stderr: res.stderr,
        durationMs: res.durationMs,
      };
    },
  },
  moonbit: {
    id: "moonbit",
    label: "MoonBit + LVGL 9.6",
    entryFile: "src/main.mbt",
    kind: "native",
    async build(workspaceDir, outdir) {
      const res = await buildMoonbitSimApp(workspaceDir, outdir);
      return {
        ok: res.ok,
        jsPath: res.dylibPath,
        pakPath: "",
        jsBytes: res.bytes,
        pakBytes: 0,
        stdout: res.stdout,
        stderr: res.stderr,
        durationMs: res.durationMs,
      };
    },
  },
  qml: {
    id: "qml",
    label: "QML (Qt Quick 6.12)",
    entryFile: "src/main.qml",
    kind: "native",
    async build(workspaceDir, outdir, opts) {
      // jsPath carries the copied entry QML file (outdir/src/main.qml) for this track.
      const res = await buildQmlApp(workspaceDir, outdir, opts?.viewport);
      return {
        ok: res.ok,
        jsPath: res.mainPath,
        pakPath: "",
        jsBytes: res.bytes,
        pakBytes: 0,
        stdout: res.stdout,
        stderr: res.stderr,
        durationMs: res.durationMs,
      };
    },
  },
};
