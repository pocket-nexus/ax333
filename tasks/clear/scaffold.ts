// Hermetic workspace scaffolder for the Clear benchmark (all 8 frameworks).
//
// Each framework trial runs inside a clean isolated directory under
// `.pocket-build/validation/framework-eval/<run>/<fw>/workspace/` containing:
//   - FRAMEWORK_GUIDE.md (balanced guide for this framework only)
//   - src/domain/{model,palette,metrics,keypad}.ts (identical across all 8)
//   - starter src/App.* + src/main.*
//   - tsconfig.json + package.json with `bun run check`, `bun run build`, `bun run sim`
//   - ZERO access to PocketJS's apps/clear/ or hidden grader tests.

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { FrameworkId } from "../../adapters/registry.ts";
import type { ScaffoldingLevel } from "../../lib/difficulty.ts";
import {
  builtinHostConfig,
  frameworkGuide,
  starterFilesFor,
  tsconfigFor,
  workspacePackageJson,
} from "../../lib/scaffold-common.ts";
import { KEYPAD_TS, METRICS_TS, MODEL_TS, PALETTE_TS } from "./domain-files.ts";
import { KEYPAD_C, KEYPAD_H, METRICS_H, MODEL_C, MODEL_H, PALETTE_C, PALETTE_H } from "./domain-files-c.ts";
import { DOMAIN_MOD_HD, KEYPAD_HD, METRICS_HD, MODEL_HD, PALETTE_HD } from "./domain-files-hd.ts";
import { DOMAIN_MOON_PKG, KEYPAD_MBT, METRICS_MBT, MODEL_MBT, PALETTE_MBT } from "./domain-files-moonbit.ts";
import {
  lvglCompileFlags,
  lvglFrameworkGuide,
  lvglStarterFiles,
  lvglWorkspacePackageJson,
} from "../../lib/lvgl-scaffold.ts";
import {
  hdFrameworkGuide,
  hdStarterFiles,
  hdWorkspacePackageJson,
} from "../../lib/hd-scaffold.ts";
import { writeQmlWorkspace } from "../../lib/qml-scaffold.ts";
import {
  moonbitFrameworkGuide,
  moonbitStarterFiles,
  moonbitWorkspacePackageJson,
} from "../../lib/moonbit-scaffold.ts";

/** C + LVGL workspace: same task inputs as the PocketJS tracks, ported to C. */
function scaffoldLvglWorkspace(workspaceDir: string, opts: { dualModality?: boolean }): void {
  writeFileSync(
    join(workspaceDir, "FRAMEWORK_GUIDE.md"),
    lvglFrameworkGuide({ viewportWidth: 320, viewportHeight: 480, includeButtons: opts.dualModality ?? true }),
    "utf8",
  );
  const domain: Record<string, string> = {
    "model.h": MODEL_H,
    "model.c": MODEL_C,
    "palette.h": PALETTE_H,
    "palette.c": PALETTE_C,
    "metrics.h": METRICS_H,
    "keypad.h": KEYPAD_H,
    "keypad.c": KEYPAD_C,
  };
  for (const [name, content] of Object.entries(domain)) {
    writeFileSync(join(workspaceDir, "src/domain", name), content, "utf8");
  }
  for (const [rel, content] of Object.entries(lvglStarterFiles("Pocket Clear Starter"))) {
    const full = join(workspaceDir, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, "utf8");
  }
  writeFileSync(join(workspaceDir, "compile_flags.txt"), lvglCompileFlags(), "utf8");
  writeFileSync(
    join(workspaceDir, "package.json"),
    lvglWorkspacePackageJson({ name: "pocket-clear-eval-lvgl", width: 320, height: 480 }),
    "utf8",
  );
}

/** hd-lang + LVGL workspace: same task inputs as the PocketJS/LVGL tracks, ported to hd-lang. */
function scaffoldHdWorkspace(workspaceDir: string, opts: { dualModality?: boolean }): void {
  writeFileSync(
    join(workspaceDir, "FRAMEWORK_GUIDE.md"),
    hdFrameworkGuide({ viewportWidth: 320, viewportHeight: 480, includeButtons: opts.dualModality ?? true }),
    "utf8",
  );
  const domain: Record<string, string> = {
    "mod.hd": DOMAIN_MOD_HD,
    "model.hd": MODEL_HD,
    "palette.hd": PALETTE_HD,
    "metrics.hd": METRICS_HD,
    "keypad.hd": KEYPAD_HD,
  };
  for (const [name, content] of Object.entries(domain)) {
    writeFileSync(join(workspaceDir, "src/domain", name), content, "utf8");
  }
  for (const [rel, content] of Object.entries(hdStarterFiles("Pocket Clear Starter"))) {
    const full = join(workspaceDir, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, "utf8");
  }
  writeFileSync(
    join(workspaceDir, "package.json"),
    hdWorkspacePackageJson({ name: "pocket-clear-eval-hd", width: 320, height: 480 }),
    "utf8",
  );
}

/** MoonBit + LVGL workspace: same task inputs as the PocketJS/LVGL tracks, ported to MoonBit. */
function scaffoldMoonbitWorkspace(workspaceDir: string, opts: { dualModality?: boolean }): void {
  writeFileSync(
    join(workspaceDir, "FRAMEWORK_GUIDE.md"),
    moonbitFrameworkGuide({ viewportWidth: 320, viewportHeight: 480, includeButtons: opts.dualModality ?? true }),
    "utf8",
  );
  const domain: Record<string, string> = {
    "moon.pkg": DOMAIN_MOON_PKG,
    "model.mbt": MODEL_MBT,
    "palette.mbt": PALETTE_MBT,
    "metrics.mbt": METRICS_MBT,
    "keypad.mbt": KEYPAD_MBT,
  };
  for (const [name, content] of Object.entries(domain)) {
    writeFileSync(join(workspaceDir, "src/domain", name), content, "utf8");
  }
  for (const [rel, content] of Object.entries(moonbitStarterFiles("Pocket Clear Starter", true))) {
    const full = join(workspaceDir, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, "utf8");
  }
  writeFileSync(
    join(workspaceDir, "package.json"),
    moonbitWorkspacePackageJson({ name: "pocket-clear-eval-moonbit", width: 320, height: 480 }),
    "utf8",
  );
}

export function scaffoldWorkspace(
  fw: FrameworkId,
  workspaceDir: string,
  opts: { scaffolding?: ScaffoldingLevel; dualModality?: boolean } = {},
): void {
  rmSync(workspaceDir, { recursive: true, force: true });
  mkdirSync(join(workspaceDir, "src/domain"), { recursive: true });
  mkdirSync(join(workspaceDir, "scripts"), { recursive: true });

  if (fw === "qml") {
    rmSync(join(workspaceDir, "scripts"), { recursive: true, force: true });
    writeQmlWorkspace(workspaceDir, {
      title: "Pocket Clear Starter",
      name: "pocket-clear-eval-qml",
      width: 320,
      height: 480,
      includeButtons: opts.dualModality ?? true,
      domainTs: { "model.ts": MODEL_TS, "palette.ts": PALETTE_TS, "metrics.ts": METRICS_TS, "keypad.ts": KEYPAD_TS },
    });
    return;
  }
  if (fw === "lvgl") {
    scaffoldLvglWorkspace(workspaceDir, { dualModality: opts.dualModality });
    return;
  }
  if (fw === "hd") {
    scaffoldHdWorkspace(workspaceDir, { dualModality: opts.dualModality });
    return;
  }
  if (fw === "moonbit") {
    scaffoldMoonbitWorkspace(workspaceDir, { dualModality: opts.dualModality });
    return;
  }

  writeFileSync(
    join(workspaceDir, "FRAMEWORK_GUIDE.md"),
    frameworkGuide(fw, {
      viewportWidth: 320,
      viewportHeight: 480,
      scaffolding: opts.scaffolding ?? "full",
      includeButtons: opts.dualModality ?? true,
    }),
    "utf8",
  );

  // Shared framework-agnostic domain files
  writeFileSync(join(workspaceDir, "src/domain/model.ts"), MODEL_TS, "utf8");
  writeFileSync(join(workspaceDir, "src/domain/palette.ts"), PALETTE_TS, "utf8");
  writeFileSync(join(workspaceDir, "src/domain/metrics.ts"), METRICS_TS, "utf8");
  writeFileSync(join(workspaceDir, "src/domain/keypad.ts"), KEYPAD_TS, "utf8");

  // Framework-specific starter entry
  const starters = starterFilesFor(fw, "Pocket Clear Starter");
  for (const [rel, content] of Object.entries(starters)) {
    const full = join(workspaceDir, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, "utf8");
  }

  // Host config for PocketJS's built-in default framework (solid)
  if (fw === "solid") {
    writeFileSync(
      join(workspaceDir, "pocket.host.config.ts"),
      builtinHostConfig({
        fw,
        id: `dev.pocket-nexus.clear-eval-${fw}`,
        title: `Pocket Clear (${fw})`,
        width: 320,
        height: 480,
        host: "ipodtouch4-dev",
      }),
      "utf8",
    );
  }

  writeFileSync(
    join(workspaceDir, "tsconfig.json"),
    JSON.stringify(tsconfigFor(fw), null, 2) + "\n",
    "utf8",
  );

  writeFileSync(
    join(workspaceDir, "package.json"),
    workspacePackageJson({
      name: `pocket-clear-eval-${fw}`,
      fw,
      width: 320,
      height: 480,
      density: 2,
    }),
    "utf8",
  );
}
