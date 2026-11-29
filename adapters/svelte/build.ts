// Svelte 5 -> PocketJS bundle compiler.
// Uses svelte/compiler with `customRenderer` pointing to our PocketJS
// native-tree renderer (`eval/adapters/svelte/renderer.ts`).

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { BunPlugin } from "bun";
import { compile } from "svelte/compiler";
import { buildExternalApp, type ExternalBuildResult } from "../external-build.ts";

const ADAPTER_DIR = resolve(fileURLToPath(new URL(".", import.meta.url)));
const RENDERER_ALIAS = "@pocketjs/svelte-adapter/renderer";
const ADAPTER_ALIAS = "@pocketjs/svelte-adapter";
const RENDERER_FILE = resolve(ADAPTER_DIR, "renderer.ts");
const INDEX_FILE = resolve(ADAPTER_DIR, "index.ts");

export function sveltePocketPlugin(): BunPlugin {
  return {
    name: "pocketjs-svelte5",
    setup(build) {
      build.onLoad({ filter: /\.svelte$/ }, (args) => {
        const source = readFileSync(args.path, "utf8");
        const compiled = compile(source, {
          filename: args.path,
          generate: "client",
          runes: true,
          dev: false,
          experimental: {
            customRenderer: RENDERER_ALIAS,
          },
        } as any);
        return {
          contents: compiled.js.code,
          loader: "js",
        };
      });
    },
  };
}

export async function buildSvelteApp(opts: {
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
    plugins: [sveltePocketPlugin()],
    aliases: {
      [ADAPTER_ALIAS]: INDEX_FILE,
      [RENDERER_ALIAS]: RENDERER_FILE,
    },
  });
}
