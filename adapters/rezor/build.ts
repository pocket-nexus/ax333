// PocketJS bundle + pak builder for @rezor/web apps.
// Compiles `.tsx` / `.jsx` sources through the authentic @rezor/web Babel plugin
// and bundles them against `adapters/rezor/runtime.js` over `@pocketjs/framework/adapter`.

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as babel from "@babel/core";
import type { BunPlugin } from "bun";
import { buildExternalApp, type ExternalBuildResult } from "../external-build.ts";
import rezorBabelPlugin from "./babel-plugin.js";

const ADAPTER_DIR = dirname(fileURLToPath(import.meta.url));
const ADAPTER_ENTRY = resolve(ADAPTER_DIR, "index.ts");
const RUNTIME_ENTRY = resolve(ADAPTER_DIR, "runtime.js");

export interface RezorBuildOptions {
  entry: string;
  outdir: string;
  scanDir: string;
  outputName?: string;
  extraChars?: string;
  extraClasses?: readonly string[];
  density?: number;
}

export function compileRezorSource(source: string, filename: string): string {
  const result = babel.transformSync(source, {
    filename,
    babelrc: false,
    configFile: false,
    highlightCode: false,
    parserOpts: { plugins: ["jsx", "typescript"] },
    plugins: [[rezorBabelPlugin, { dev: false }]],
  });
  return result?.code ?? source;
}

function createRezorPlugin(): BunPlugin {
  return {
    name: "pocketjs-rezor-compiler",
    setup(build) {
      build.onLoad({ filter: /\.(tsx|jsx)$/ }, (args) => {
        // Don't transform files inside adapters/rezor/ itself
        if (args.path.startsWith(ADAPTER_DIR)) return undefined;
        const source = readFileSync(args.path, "utf8");
        const code = compileRezorSource(source, args.path);
        return {
          contents: code,
          loader: args.path.endsWith(".tsx") ? "ts" : "js",
        };
      });
    },
  };
}

export async function buildRezorApp(opts: RezorBuildOptions): Promise<ExternalBuildResult> {
  return buildExternalApp({
    entry: opts.entry,
    outdir: opts.outdir,
    scanDir: opts.scanDir,
    outputName: opts.outputName ?? "app.rezor",
    extraChars: opts.extraChars,
    extraClasses: opts.extraClasses,
    density: opts.density,
    aliases: {
      "@rezor/web": ADAPTER_ENTRY,
      "@rezor/web/internal": RUNTIME_ENTRY,
      "@pocketjs/rezor-adapter": ADAPTER_ENTRY,
    },
    plugins: [createRezorPlugin()],
  });
}
