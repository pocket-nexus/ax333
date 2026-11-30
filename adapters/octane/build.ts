// Octane -> PocketJS bundle compiler over `@pocketjs/framework/adapter`.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { BunPlugin } from "bun";
import { compile as octaneCompile } from "octane/compiler";
import { buildExternalApp, type ExternalBuildResult } from "../external-build.ts";

const ADAPTER_DIR = resolve(fileURLToPath(new URL(".", import.meta.url)));
const ADAPTER_ALIAS = "@pocketjs/octane-adapter";
const RENDERER_ALIAS = "@pocketjs/octane-adapter/renderer";
const INDEX_FILE = resolve(ADAPTER_DIR, "index.tsx");
const RENDERER_FILE = resolve(ADAPTER_DIR, "renderer.ts");
const PROFILING_STUB_FILE = resolve(ADAPTER_DIR, "profiling-stub.ts");

const OCTANE_RENDERER_DESCRIPTOR = {
  id: "pocket",
  module: RENDERER_ALIAS,
  target: "universal",
  server: "unsupported",
  text: "host",
  capabilities: ["portal"],
} as const;

export function octanePocketPlugin(): BunPlugin {
  return {
    name: "pocketjs-octane",
    setup(build) {
      if (process.env.POCKETJS_OCTANE_PROFILER !== "1") {
        build.onResolve({ filter: /^octane\/profiling$/ }, () => ({
          path: PROFILING_STUB_FILE,
        }));
        build.onResolve({ filter: /^\.\/profiling\.js$/ }, (args) =>
          args.importer.replace(/\\/g, "/").includes("/node_modules/octane/dist/")
            ? { path: PROFILING_STUB_FILE }
            : undefined,
        );
      }
      build.onLoad({ filter: /\.tsx$/ }, (args) => {
        if (args.path.includes("/node_modules/") || args.path.endsWith(".d.ts")) return undefined;
        const src = readFileSync(args.path, "utf8");
        const compiled = octaneCompile(src, args.path, {
          mode: "client",
          renderer: OCTANE_RENDERER_DESCRIPTOR,
        }) as { code: string };
        return {
          contents: compiled.code,
          loader: "js",
        };
      });
    },
  };
}

export async function buildOctaneApp(opts: {
  entry: string;
  outdir: string;
  scanDir: string;
  outputName?: string;
  extraChars?: string;
  density?: number;
}): Promise<ExternalBuildResult> {
  return buildExternalApp({
    entry: opts.entry,
    outdir: opts.outdir,
    scanDir: opts.scanDir,
    outputName: opts.outputName ?? "app",
    extraChars: opts.extraChars,
    density: opts.density,
    prePlugins: [octanePocketPlugin()],
    aliases: {
      [ADAPTER_ALIAS]: INDEX_FILE,
      [RENDERER_ALIAS]: RENDERER_FILE,
    },
  });
}
