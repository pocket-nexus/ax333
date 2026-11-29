// Hermetic workspace scaffolder for Task 3: LodyAI/Lody Brownfield Migration (all 8 frameworks).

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
import { LODY_METRICS_TS, LODY_THEME_TS, LODY_TRANSPORT_TS } from "./domain-files.ts";
import { LEGACY_REACT_FILES } from "./legacy-react-files.ts";

export function scaffoldLodyWorkspace(
  fw: FrameworkId,
  workspaceDir: string,
  opts: { scaffolding?: ScaffoldingLevel } = {},
): void {
  rmSync(workspaceDir, { recursive: true, force: true });
  mkdirSync(join(workspaceDir, "src/domain"), { recursive: true });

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

  // Copy authentic legacy React + Jotai source slice (identical across all 8 frameworks)
  for (const [rel, content] of Object.entries(LEGACY_REACT_FILES)) {
    const full = join(workspaceDir, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, "utf8");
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

  if (fw === "solid" || fw === "vue-vapor" || fw === "octane") {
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
