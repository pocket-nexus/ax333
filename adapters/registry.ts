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

const REPO_ROOT = POCKETJS_ROOT;

export type FrameworkId =
  | "solid"
  | "vue-vapor"
  | "octane"
  | "svelte"
  | "effect-ui"
  | "vanilla"
  | "react"
  | "react-immer"
  | "angular";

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
}

export interface FrameworkAdapter {
  readonly id: FrameworkId;
  readonly label: string;
  readonly entryFile: string;
  readonly kind: "builtin" | "external";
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
          disallowImmer: true,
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
  "react-immer": {
    id: "react-immer",
    label: "React 19 + Immer",
    entryFile: "src/main.tsx",
    kind: "external",
    async build(workspaceDir, outdir, opts) {
      const start = performance.now();
      try {
        const res = await buildReactApp({
          entry: join(workspaceDir, "src", "main.tsx"),
          scanDir: join(workspaceDir, "src"),
          outdir,
          outputName: "app.react-immer",
          density: opts?.density,
        });
        return {
          ok: true,
          jsPath: res.jsPath,
          pakPath: res.pakPath,
          jsBytes: res.jsBytes,
          pakBytes: res.pakBytes,
          stdout: `Built React 19 + Immer bundle (${res.jsBytes} bytes, ${res.styleCount} styles)`,
          stderr: "",
          durationMs: Math.round(performance.now() - start),
        };
      } catch (err) {
        return {
          ok: false,
          jsPath: join(outdir, "app.react-immer.js"),
          pakPath: join(outdir, "app.react-immer.pak"),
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
};
