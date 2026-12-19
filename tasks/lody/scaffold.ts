// Hermetic workspace scaffolder for Task 3: LodyAI/Lody Brownfield Migration (all 8 frameworks).

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { isNativeFramework, type FrameworkId } from "../../adapters/registry.ts";
import { writeQmlWorkspace } from "../../lib/qml-scaffold.ts";
import type { ScaffoldingLevel } from "../../lib/difficulty.ts";
import {
  builtinHostConfig,
  frameworkGuide,
  starterFilesFor,
  tsconfigFor,
  workspacePackageJson,
} from "../../lib/scaffold-common.ts";
import { LODY_METRICS_TS, LODY_THEME_TS, LODY_TRANSPORT_TS } from "./domain-files.ts";
import { LEGACY_REACT_FILES } from "./legacy-react-files.ts";
import {
  LODY_METRICS_H,
  LODY_SCHEDULE_C,
  LODY_SCHEDULE_H,
  LODY_THEME_C,
  LODY_THEME_H,
  LODY_TRANSPORT_C,
  LODY_TRANSPORT_H,
} from "./domain-files-c.ts";
import {
  LODY_DOMAIN_MOD_HD,
  LODY_METRICS_HD,
  LODY_THEME_HD,
  LODY_TRANSPORT_HD,
} from "./domain-files-hd.ts";
import {
  LODY_DOMAIN_PKG_MBT,
  LODY_METRICS_MBT,
  LODY_THEME_MBT,
  LODY_TRANSPORT_MBT,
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

export function scaffoldLodyWorkspace(
  fw: FrameworkId,
  workspaceDir: string,
  opts: { scaffolding?: ScaffoldingLevel } = {},
): void {
  rmSync(workspaceDir, { recursive: true, force: true });
  mkdirSync(join(workspaceDir, "src/domain"), { recursive: true });

  if (!isNativeFramework(fw)) {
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

  // Copy authentic legacy React + Jotai source slice (identical across all frameworks)
  for (const [rel, content] of Object.entries(LEGACY_REACT_FILES)) {
    const full = join(workspaceDir, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, "utf8");
  }

  if (fw === "qml") {
    writeQmlWorkspace(workspaceDir, {
      title: "Pocket Lody Starter",
      name: "pocket-lody-eval-qml",
      width: 480,
      height: 272,
      includeButtons: true,
      domainTs: { "lody-metrics.ts": LODY_METRICS_TS, "lody-transport.ts": LODY_TRANSPORT_TS },
      theme: { ts: LODY_THEME_TS, name: "AQUA", title: "Mac OS X Aqua visual tokens for Pocket Lody." },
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
      "mod.hd": LODY_DOMAIN_MOD_HD,
      "metrics.hd": LODY_METRICS_HD,
      "transport.hd": LODY_TRANSPORT_HD,
      "theme.hd": LODY_THEME_HD,
    };
    for (const [name, content] of Object.entries(domain)) {
      writeFileSync(join(workspaceDir, "src/domain", name), content, "utf8");
    }
    for (const [rel, content] of Object.entries(hdStarterFiles("Pocket Lody Starter"))) {
      const full = join(workspaceDir, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content, "utf8");
    }
    writeFileSync(
      join(workspaceDir, "package.json"),
      hdWorkspacePackageJson({ name: "pocket-lody-eval-hd", width: 480, height: 272 }),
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
      "moon.pkg": LODY_DOMAIN_PKG_MBT,
      "metrics.mbt": LODY_METRICS_MBT,
      "transport.mbt": LODY_TRANSPORT_MBT,
      "theme.mbt": LODY_THEME_MBT,
    };
    for (const [name, content] of Object.entries(domain)) {
      writeFileSync(join(workspaceDir, "src/domain", name), content, "utf8");
    }
    for (const [rel, content] of Object.entries(moonbitStarterFiles("Pocket Lody Starter", true))) {
      const full = join(workspaceDir, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content, "utf8");
    }
    writeFileSync(
      join(workspaceDir, "package.json"),
      moonbitWorkspacePackageJson({ name: "pocket-lody-eval-moonbit", width: 480, height: 272 }),
      "utf8",
    );
    return;
  }

  if (fw === "lvgl") {
    // C + LVGL: same legacy reference + C ports of the transport, geometry and Aqua tokens.
    writeFileSync(
      join(workspaceDir, "FRAMEWORK_GUIDE.md"),
      lvglFrameworkGuide({ viewportWidth: 480, viewportHeight: 272, includeButtons: true }),
      "utf8",
    );
    const domain: Record<string, string> = {
      "lody_metrics.h": LODY_METRICS_H,
      "lody_transport.h": LODY_TRANSPORT_H,
      "lody_transport.c": LODY_TRANSPORT_C,
      "lody_schedule_lvgl.h": LODY_SCHEDULE_H,
      "lody_schedule_lvgl.c": LODY_SCHEDULE_C,
      "theme.h": LODY_THEME_H,
      "theme.c": LODY_THEME_C,
    };
    for (const [name, content] of Object.entries(domain)) {
      writeFileSync(join(workspaceDir, "src/domain", name), content, "utf8");
    }
    for (const [rel, content] of Object.entries(lvglStarterFiles("Pocket Lody Starter"))) {
      const full = join(workspaceDir, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content, "utf8");
    }
    writeFileSync(join(workspaceDir, "compile_flags.txt"), lvglCompileFlags(), "utf8");
    writeFileSync(
      join(workspaceDir, "package.json"),
      lvglWorkspacePackageJson({ name: "pocket-lody-eval-lvgl", width: 480, height: 272 }),
      "utf8",
    );
    return;
  }

  // Shared deterministic transport, geometry, and Mac OS X Aqua style tokens
  writeFileSync(join(workspaceDir, "src/domain/lody-metrics.ts"), LODY_METRICS_TS, "utf8");
  writeFileSync(join(workspaceDir, "src/domain/lody-transport.ts"), LODY_TRANSPORT_TS, "utf8");
  writeFileSync(join(workspaceDir, "src/domain/theme.ts"), LODY_THEME_TS, "utf8");

  const starters = starterFilesFor(fw, "Pocket Lody Starter");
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
        id: `dev.pocket-nexus.lody-eval-${fw}`,
        title: `Pocket Lody (${fw})`,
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
      name: `pocket-lody-eval-${fw}`,
      fw,
      width: 480,
      height: 272,
      density: 1,
    }),
    "utf8",
  );
}
