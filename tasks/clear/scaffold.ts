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

export function scaffoldWorkspace(
  fw: FrameworkId,
  workspaceDir: string,
  opts: { scaffolding?: ScaffoldingLevel; dualModality?: boolean } = {},
): void {
  rmSync(workspaceDir, { recursive: true, force: true });
  mkdirSync(join(workspaceDir, "src/domain"), { recursive: true });
  mkdirSync(join(workspaceDir, "scripts"), { recursive: true });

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

  // Host config for built-in PocketJS frameworks
  if (fw === "solid" || fw === "vue-vapor" || fw === "octane") {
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
