// React 19 -> PocketJS bundle compiler.

import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildExternalApp, type ExternalBuildResult } from "../external-build.ts";

const ADAPTER_DIR = resolve(fileURLToPath(new URL(".", import.meta.url)));
const ADAPTER_ALIAS = "@pocketjs/react-adapter";
const INDEX_FILE = resolve(ADAPTER_DIR, "index.ts");

export async function buildReactApp(opts: {
  entry: string;
  outdir: string;
  scanDir: string;
  outputName?: string;
  extraChars?: string;
  density?: number;
  disallowImmer?: boolean;
}): Promise<ExternalBuildResult> {
  return buildExternalApp({
    entry: opts.entry,
    outdir: opts.outdir,
    scanDir: opts.scanDir,
    outputName: opts.outputName ?? "app",
    extraChars: opts.extraChars,
    density: opts.density,
    aliases: {
      [ADAPTER_ALIAS]: INDEX_FILE,
    },
    prePlugins: opts.disallowImmer
      ? [
          {
            name: "disallow-immer-in-plain-react",
            setup(build) {
              build.onResolve({ filter: /^(?:immer|use-immer)(?:\/.*)?$/ }, (args) => {
                throw new Error(
                  `Package "${args.path}" is not enabled for the plain "react" benchmark variant (use "react-immer" instead).`,
                );
              });
            },
          },
        ]
      : undefined,
  });
}
