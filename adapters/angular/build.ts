// Angular 22 -> PocketJS bundle compiler.
// Uses TypeScript with experimentalDecorators (or standard decorators) so
// `@Component({...})` runs cleanly through `@angular/compiler` JIT at boot.

import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildExternalApp, type ExternalBuildResult } from "../external-build.ts";

const ADAPTER_DIR = resolve(fileURLToPath(new URL(".", import.meta.url)));
const ADAPTER_ALIAS = "@pocketjs/angular-adapter";
const INDEX_FILE = resolve(ADAPTER_DIR, "index.ts");

export async function buildAngularApp(opts: {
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
    aliases: {
      [ADAPTER_ALIAS]: INDEX_FILE,
    },
  });
}
