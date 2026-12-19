// Hermetic workspace scaffolder for Task 2: Pocket Linear (all 8 frameworks).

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
import { LINEAR_METRICS_TS, LINEAR_SYNC_TS, LINEAR_THEME_TS } from "./domain-files.ts";
import {
  LINEAR_METRICS_H,
  LINEAR_SCHEDULE_C,
  LINEAR_SCHEDULE_H,
  LINEAR_SYNC_C,
  LINEAR_SYNC_H,
  LINEAR_THEME_C,
  LINEAR_THEME_H,
} from "./domain-files-c.ts";
import {
  LINEAR_HD_DOMAIN_MOD,
  LINEAR_HD_METRICS,
  LINEAR_HD_SYNC,
  LINEAR_HD_THEME,
} from "./domain-files-hd.ts";
import {
  LINEAR_MBT_DOMAIN_PKG,
  LINEAR_MBT_METRICS,
  LINEAR_MBT_SYNC,
  LINEAR_MBT_THEME,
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

import { writeQmlWorkspace } from "../../lib/qml-scaffold.ts";

export function scaffoldLinearWorkspace(
  fw: FrameworkId,
  workspaceDir: string,
  opts: { scaffolding?: ScaffoldingLevel } = {},
): void {
  rmSync(workspaceDir, { recursive: true, force: true });
  mkdirSync(join(workspaceDir, "src/domain"), { recursive: true });

  if (fw === "qml") {
    writeQmlWorkspace(workspaceDir, {
      title: "Pocket Linear Starter",
      name: "pocket-linear-eval-qml",
      width: 480,
      height: 272,
      includeButtons: true,
      domainTs: { "linear-metrics.ts": LINEAR_METRICS_TS, "linear-sync.ts": LINEAR_SYNC_TS },
      theme: { ts: LINEAR_THEME_TS, name: "WIN98", title: "Windows 98 Classic visual tokens for Pocket Linear." },
    });
    return;
  }

  if (fw === "lvgl") {
    writeFileSync(
      join(workspaceDir, "FRAMEWORK_GUIDE.md"),
      lvglFrameworkGuide({ viewportWidth: 480, viewportHeight: 272, includeButtons: true }),
      "utf8",
    );
    const domain: Record<string, string> = {
      "linear_metrics.h": LINEAR_METRICS_H,
      "linear_sync.h": LINEAR_SYNC_H,
      "linear_sync.c": LINEAR_SYNC_C,
      "linear_schedule_lvgl.h": LINEAR_SCHEDULE_H,
      "linear_schedule_lvgl.c": LINEAR_SCHEDULE_C,
      "theme.h": LINEAR_THEME_H,
      "theme.c": LINEAR_THEME_C,
    };
    for (const [name, content] of Object.entries(domain)) {
      writeFileSync(join(workspaceDir, "src/domain", name), content, "utf8");
    }
    for (const [rel, content] of Object.entries(lvglStarterFiles("Pocket Linear Starter"))) {
      const full = join(workspaceDir, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content, "utf8");
    }
    writeFileSync(join(workspaceDir, "compile_flags.txt"), lvglCompileFlags(), "utf8");
    writeFileSync(
      join(workspaceDir, "package.json"),
      lvglWorkspacePackageJson({ name: "pocket-linear-eval-lvgl", width: 480, height: 272 }),
      "utf8",
    );
    return;
  }

  if (fw === "hd") {
    writeFileSync(
      join(workspaceDir, "FRAMEWORK_GUIDE.md"),
      hdFrameworkGuide({ viewportWidth: 480, viewportHeight: 272, includeButtons: true }),
      "utf8",
    );
    const domain: Record<string, string> = {
      "mod.hd": LINEAR_HD_DOMAIN_MOD,
      "metrics.hd": LINEAR_HD_METRICS,
      "sync.hd": LINEAR_HD_SYNC,
      "theme.hd": LINEAR_HD_THEME,
    };
    for (const [name, content] of Object.entries(domain)) {
      writeFileSync(join(workspaceDir, "src/domain", name), content, "utf8");
    }
    for (const [rel, content] of Object.entries(hdStarterFiles("Pocket Linear Starter"))) {
      const full = join(workspaceDir, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content, "utf8");
    }
    writeFileSync(
      join(workspaceDir, "package.json"),
      hdWorkspacePackageJson({ name: "pocket-linear-eval-hd", width: 480, height: 272 }),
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
      "moon.pkg": LINEAR_MBT_DOMAIN_PKG,
      "metrics.mbt": LINEAR_MBT_METRICS,
      "sync.mbt": LINEAR_MBT_SYNC,
      "theme.mbt": LINEAR_MBT_THEME,
    };
    for (const [name, content] of Object.entries(domain)) {
      writeFileSync(join(workspaceDir, "src/domain", name), content, "utf8");
    }
    for (const [rel, content] of Object.entries(moonbitStarterFiles("Pocket Linear Starter", true))) {
      const full = join(workspaceDir, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content, "utf8");
    }
    writeFileSync(
      join(workspaceDir, "package.json"),
      moonbitWorkspacePackageJson({ name: "pocket-linear-eval-moonbit", width: 480, height: 272 }),
      "utf8",
    );
    return;
  }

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

  writeFileSync(join(workspaceDir, "src/domain/linear-metrics.ts"), LINEAR_METRICS_TS, "utf8");
  writeFileSync(join(workspaceDir, "src/domain/linear-sync.ts"), LINEAR_SYNC_TS, "utf8");
  writeFileSync(join(workspaceDir, "src/domain/theme.ts"), LINEAR_THEME_TS, "utf8");

  const starters = starterFilesFor(fw, "Pocket Linear Starter");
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
        id: `dev.pocket-nexus.linear-eval-${fw}`,
        title: `Pocket Linear (${fw})`,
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
      name: `pocket-linear-eval-${fw}`,
      fw,
      width: 480,
      height: 272,
      density: 1,
    }),
    "utf8",
  );
}
