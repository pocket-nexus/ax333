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

export function scaffoldLinearWorkspace(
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

  writeFileSync(join(workspaceDir, "src/domain/linear-metrics.ts"), LINEAR_METRICS_TS, "utf8");
  writeFileSync(join(workspaceDir, "src/domain/linear-sync.ts"), LINEAR_SYNC_TS, "utf8");
  writeFileSync(join(workspaceDir, "src/domain/theme.ts"), LINEAR_THEME_TS, "utf8");

  const starters = starterFilesFor(fw, "Pocket Linear Starter");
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
