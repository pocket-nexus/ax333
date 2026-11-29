// Central path resolution for the standalone AX333 repository.
//
// `AX333_ROOT` points to this repo root.
// `POCKETJS_ROOT` resolves to the installed `@pocketjs/framework` package
// (or an explicit `POCKETJS_ROOT` env override for local development).

import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { POCKETJS_ROOT as INSTALLED_POCKETJS_ROOT } from "@pocketjs/framework/bench-sdk";

export const AX333_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));

export const POCKETJS_ROOT: string = (() => {
  const override = process.env.POCKETJS_ROOT?.trim();
  if (override) {
    const abs = resolve(override);
    if (!existsSync(abs)) {
      throw new Error(`AX333: POCKETJS_ROOT="${override}" does not exist`);
    }
    return abs;
  }
  return INSTALLED_POCKETJS_ROOT;
})();

export const RUNS_DIR = resolve(AX333_ROOT, ".ax333-runs");
