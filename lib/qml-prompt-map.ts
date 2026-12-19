// Shared helper for the QML (Qt Quick 6) prompt mappings (tasks/*/prompts-qml.ts).
//
// The QML prompts are derived mechanically from the PocketJS prompts: every
// behavioral, visual and numeric requirement is kept verbatim; only API names
// that only exist in PocketJS are mapped to their QML / Qt Quick / Pocket
// module equivalents. Each mapping must match exactly once (or the stated
// count), so a change to the source prompts fails loudly instead of silently
// diverging. Hardware button constants keep their names: the QML track
// exposes the same `BTN.*` bitmask via `import Pocket`.

export type Mapping = readonly [from: string, to: string, count?: number];

/** PocketJS-only identifiers that must not survive the mapping. */
const LEFTOVERS = [
  /\bcreateGesture\b/,
  /\bcreateScroller\b/,
  /\bhostViewport\b/,
  /\banimate\(\)/,
  /\bspring\(\)/,
  /\bzIndex\b/,
  /\bHostOps\b/,
  /\buseFrame\b/,
  /<View\b/,
  /<Text\b/,
  /\bimmediate: true\b/,
  /\.offset\(\)/,
  /src\/domain\/[\w-]+\.ts\b/,
];

export function applyQmlMaps(src: string, maps: readonly Mapping[], label: string): string {
  let out = src;
  for (const [from, to, count = 1] of maps) {
    const n = out.split(from).length - 1;
    if (n !== count) {
      throw new Error(`prompts-qml ${label}: expected ${count} match(es) for ${JSON.stringify(from)}, found ${n}`);
    }
    out = out.split(from).join(to);
  }
  for (const re of LEFTOVERS) {
    const m = out.match(re);
    if (m) {
      const at = out.indexOf(m[0]);
      throw new Error(
        `prompts-qml ${label}: PocketJS-only term ${JSON.stringify(m[0])} left unmapped near ${JSON.stringify(out.slice(Math.max(0, at - 80), at + 80))}`,
      );
    }
  }
  return out;
}

/** Shared wording for "high zIndex" requirements. */
export const QML_TOPMOST = "topmost — declared after everything it covers or given a higher `z`";

export const QML_SYSTEM_RULE_FROM =
  "3. Use the framework configured for this workspace — do not switch frameworks or bypass the framework with raw host ops.";
export const QML_SYSTEM_RULE_TO =
  "3. Use QML / Qt Quick as configured for this workspace — do not switch UI libraries or bypass Qt Quick by painting pixels yourself (`Canvas`, `ShaderEffect`, `QQuickPaintedItem`).";
