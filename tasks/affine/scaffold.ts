// Hermetic workspace scaffolder for Task 4: toeverything/AFFiNE Edgeless Canvas (all 8 frameworks).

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
import { AFFINE_METRICS_TS, AFFINE_MODEL_TS, AFFINE_THEME_TS } from "./domain-files.ts";
import { LEGACY_AFFINE_FILES } from "./legacy-affine-files.ts";
import {
  AFFINE_METRICS_H,
  AFFINE_MODEL_C,
  AFFINE_MODEL_H,
  AFFINE_THEME_C,
  AFFINE_THEME_H,
} from "./domain-files-c.ts";
import {
  AFFINE_DOMAIN_MOD_HD,
  AFFINE_METRICS_HD,
  AFFINE_SCENE_HD,
  AFFINE_THEME_HD,
} from "./domain-files-hd.ts";
import {
  AFFINE_DOMAIN_PKG_MBT,
  AFFINE_METRICS_MBT,
  AFFINE_SCENE_MBT,
  AFFINE_THEME_MBT,
} from "./domain-files-moonbit.ts";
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
import {
  moonbitFrameworkGuide,
  moonbitStarterFiles,
  moonbitWorkspacePackageJson,
} from "../../lib/moonbit-scaffold.ts";

import { classFieldsToTokens, writeQmlWorkspace } from "../../lib/qml-scaffold.ts";

export function scaffoldAffineWorkspace(
  fw: FrameworkId,
  workspaceDir: string,
  opts: { scaffolding?: ScaffoldingLevel } = {},
): void {
  rmSync(workspaceDir, { recursive: true, force: true });
  mkdirSync(join(workspaceDir, "src/domain"), { recursive: true });

  if (fw !== "lvgl" && fw !== "hd" && fw !== "moonbit" && fw !== "qml") {
    writeFileSync(
      join(workspaceDir, "FRAMEWORK_GUIDE.md"),
      frameworkGuide(fw, {
        viewportWidth: 480,
        viewportHeight: 272,
        scaffolding: opts.scaffolding ?? "full",
        includeButtons: true,
      }),
      "utf8",
    );
  }

  // Copy authentic distilled AFFiNE LiveData + GfxViewportController + Edgeless legacy slice
  for (const [rel, content] of Object.entries(LEGACY_AFFINE_FILES)) {
    const full = join(workspaceDir, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, "utf8");
  }

  if (fw === "qml") {
    writeQmlWorkspace(workspaceDir, {
      title: "AFFiNE Edgeless Starter",
      name: "affine-edgeless-eval-qml",
      width: 480,
      height: 272,
      includeButtons: true,
      domainTs: { "edgeless-metrics.ts": AFFINE_METRICS_TS, "edgeless-model.ts": AFFINE_MODEL_TS },
      theme: { ts: AFFINE_THEME_TS, name: "AQUA_CANVAS", title: "Mac OS X Aqua studio visual tokens for AFFiNE Edgeless." },
      postProcess: {
        "edgeless-model.mjs": (mjs) => classFieldsToTokens(mjs, { titleClass: "titleText", tagTextClass: "tagText" }),
      },
    });
    return;
  }

  if (fw === "hd") {
    writeFileSync(
      join(workspaceDir, "FRAMEWORK_GUIDE.md"),
      hdFrameworkGuide({ viewportWidth: 480, viewportHeight: 272, includeButtons: true }),
      "utf8",
    );
    const domain: Record<string, string> = {
      "mod.hd": AFFINE_DOMAIN_MOD_HD,
      "metrics.hd": AFFINE_METRICS_HD,
      "scene.hd": AFFINE_SCENE_HD,
      "theme.hd": AFFINE_THEME_HD,
    };
    for (const [name, content] of Object.entries(domain)) {
      writeFileSync(join(workspaceDir, "src/domain", name), content, "utf8");
    }
    for (const [rel, content] of Object.entries(hdStarterFiles("Pocket AFFiNE Edgeless Starter"))) {
      const full = join(workspaceDir, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content, "utf8");
    }
    writeFileSync(
      join(workspaceDir, "package.json"),
      hdWorkspacePackageJson({ name: "pocket-affine-edgeless-hd", width: 480, height: 272 }),
      "utf8",
    );
    return;
  }

  if (fw === "moonbit") {
    writeFileSync(
      join(workspaceDir, "FRAMEWORK_GUIDE.md"),
      moonbitFrameworkGuide({ viewportWidth: 480, viewportHeight: 272, includeButtons: true }),
      "utf8",
    );
    const domain: Record<string, string> = {
      "moon.pkg": AFFINE_DOMAIN_PKG_MBT,
      "metrics.mbt": AFFINE_METRICS_MBT,
      "scene.mbt": AFFINE_SCENE_MBT,
      "theme.mbt": AFFINE_THEME_MBT,
    };
    for (const [name, content] of Object.entries(domain)) {
      writeFileSync(join(workspaceDir, "src/domain", name), content, "utf8");
    }
    for (const [rel, content] of Object.entries(moonbitStarterFiles("Pocket AFFiNE Edgeless Starter", true))) {
      const full = join(workspaceDir, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content, "utf8");
    }
    writeFileSync(
      join(workspaceDir, "package.json"),
      moonbitWorkspacePackageJson({ name: "pocket-affine-edgeless-moonbit", width: 480, height: 272 }),
      "utf8",
    );
    return;
  }

  if (fw === "lvgl") {
    writeFileSync(
      join(workspaceDir, "FRAMEWORK_GUIDE.md"),
      lvglFrameworkGuide({ viewportWidth: 480, viewportHeight: 272, includeButtons: true }),
      "utf8",
    );
    const domain: Record<string, string> = {
      "edgeless_metrics.h": AFFINE_METRICS_H,
      "edgeless_model.h": AFFINE_MODEL_H,
      "edgeless_model.c": AFFINE_MODEL_C,
      "theme.h": AFFINE_THEME_H,
      "theme.c": AFFINE_THEME_C,
    };
    for (const [name, content] of Object.entries(domain)) {
      writeFileSync(join(workspaceDir, "src/domain", name), content, "utf8");
    }
    for (const [rel, content] of Object.entries(lvglStarterFiles("Pocket AFFiNE Edgeless Starter"))) {
      const full = join(workspaceDir, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content, "utf8");
    }
    writeFileSync(join(workspaceDir, "compile_flags.txt"), lvglCompileFlags(), "utf8");
    writeFileSync(
      join(workspaceDir, "package.json"),
      lvglWorkspacePackageJson({ name: "pocket-affine-edgeless-lvgl", width: 480, height: 272 }),
      "utf8",
    );
    return;
  }

  // Shared pure geometry, seed data, and Mac OS X Aqua style tokens
  writeFileSync(join(workspaceDir, "src/domain/edgeless-metrics.ts"), AFFINE_METRICS_TS, "utf8");
  writeFileSync(join(workspaceDir, "src/domain/edgeless-model.ts"), AFFINE_MODEL_TS, "utf8");
  writeFileSync(join(workspaceDir, "src/domain/theme.ts"), AFFINE_THEME_TS, "utf8");

  const starters = starterFilesFor(fw, "Pocket AFFiNE Edgeless Starter");
  for (const [rel, content] of Object.entries(starters)) {
    const full = join(workspaceDir, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, "utf8");
  }

  if (fw === "solid") {
    writeFileSync(
      join(workspaceDir, "pocket.host.config.ts"),
      builtinHostConfig({
        fw,
        id: `dev.pocket-nexus.affine-edgeless-${fw}`,
        title: `AFFiNE Edgeless (${fw})`,
        width: 480,
        height: 272,
        host: "psp-runtime",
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
      name: `pocket-affine-edgeless-${fw}`,
      fw,
      width: 480,
      height: 272,
      density: 1,
    }),
    "utf8",
  );
}
