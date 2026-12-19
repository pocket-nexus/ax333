// Boots a QML app once in the deterministic host, steps a few frames and prints
// the Qt / QML log. Exit code 1 when the app fails to load or logs an error
// (QML errors and uncaught JS exceptions). Run in its own process so a crashing
// app never takes the caller down.
//
//   bun native/qml/load-test.ts <main.qml> [width] [height] [--strict]
//
// Without --strict only a failed load (QML compile/type errors) is fatal.

import { bootQmlApp } from "./sim-world.ts";

const strict = process.argv.includes("--strict");
const [mainPath, w, h] = process.argv.slice(2).filter((a) => a !== "--strict");
if (!mainPath) {
  console.error("usage: bun load-test.ts <main.qml> [width] [height]");
  process.exit(2);
}

try {
  const world = await bootQmlApp({
    mainPath,
    viewport: { width: Number(w) || 320, height: Number(h) || 480 },
  });
  for (let i = 0; i < 10; i++) world.frame(0);
  world.getTree();
  const log = world.takeLog().trim();
  world.dispose();
  if (log) console.log(log);
  // Uncaught JS errors during creation are reported as warnings ("TypeError", "ReferenceError").
  const fatal = /^\[error\]|^\[warning\] .*(TypeError|ReferenceError|SyntaxError|RangeError|Error: |is not a function|Cannot assign|Unable to assign|is not defined|Cannot read property|Cannot call method)/m.test(
    log,
  );
  process.exit(strict && fatal ? 1 : 0);
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}
