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

export function scaffoldAffineWorkspace(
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

  // Copy authentic distilled AFFiNE LiveData + GfxViewportController + Edgeless legacy slice
  for (const [rel, content] of Object.entries(LEGACY_AFFINE_FILES)) {
    const full = join(workspaceDir, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, "utf8");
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

  if (fw === "solid" || fw === "vue-vapor" || fw === "octane") {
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
