// Workspace scaffolding for the QML (Qt Quick 6) track: FRAMEWORK_GUIDE.md,
// starter sources, domain modules and package.json.
//
// The guide mirrors the PocketJS "minimal" guide and the C + LVGL guide section
// by section (runtime rules, text inset, styling, motion, input, scroller,
// buttons, a11y, virtual clock, perf gate, commands) and maps each item to its
// Qt Quick equivalent.
//
// Domain modules: QML runs JavaScript, so the shared TypeScript domain modules
// are transpiled to ECMAScript modules (`src/domain/*.mjs`, importable from QML
// with `import "domain/model.mjs" as Model`). Comments are kept, and the
// TypeScript type declarations are reproduced in a header comment so the agent
// sees the same shapes as the TypeScript tracks. The Tailwind theme modules
// (WIN98 / AQUA / AQUA_CANVAS) are converted token by token into plain style
// objects rendered by two provided components, ThemeBox.qml and ThemeText.qml
// (the QML counterpart of the LVGL track's prebuilt lv_style_t tokens).

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import ts from "typescript";
import { AX333_ROOT } from "./pocket-root.ts";

export interface QmlGuideOptions {
  viewportWidth: number;
  viewportHeight: number;
  includeButtons?: boolean;
  /** Name of the theme token object in src/domain/theme.mjs, if the task has one. */
  themeName?: string;
}

export function qmlFrameworkGuide(opts: QmlGuideOptions): string {
  const w = opts.viewportWidth;
  const h = opts.viewportHeight;
  const buttonsNote =
    opts.includeButtons ?? true
      ? `- **Hardware Buttons (\`BTN.*\`)**: \`import Pocket\`, then \`Connections { target: Pocket; function onButtonPressed(button) { if (button === BTN.CIRCLE) ... } }\` fires once on the frame a button goes down (\`onButtonReleased(button)\` on release), and \`function onFrame(buttons)\` fires every 60 Hz frame with the held-button bitmask (also readable as \`Pocket.buttons\`; edge-detect with \`const down = buttons & ~prev; prev = buttons;\`). Bits: \`BTN.UP\`, \`BTN.DOWN\`, \`BTN.LEFT\`, \`BTN.RIGHT\`, \`BTN.CIRCLE\` (confirm/toggle), \`BTN.CROSS\` (back/cancel), \`BTN.SQUARE\`, \`BTN.TRIANGLE\`, \`BTN.LTRIGGER\`, \`BTN.RTRIGGER\`, \`BTN.START\`, \`BTN.SELECT\`.\n`
      : "";
  const themeSection = opts.themeName
    ? `
4. **Theme tokens** (\`src/domain/theme.mjs\` → \`${opts.themeName}\`): every token is a plain style object — surfaces \`{ bg, grad: { dir: "v" | "h", stops: [from, via, to] }, border: { width, color }, bevel: [outer, inner], radius, padH, clip }\` and text \`{ text: { color, size, bold } }\` (fields are omitted when unused). Render them with the provided components (same folder):
\`\`\`qml
import QtQuick
import "domain"
import "domain/theme.mjs" as Theme

ThemeBox {                      // a Rectangle: bg / gradient / border / 2-layer bevel / radius / clip
    token: Theme.${opts.themeName}.${opts.themeName === "WIN98" ? "btn" : "pillGlass"}
    x: 6; y: 4; width: 96; height: 28
    ThemeText { token: Theme.${opts.themeName}.${opts.themeName === "WIN98" ? "textPrimary" : "textBold"}; text: "Hello"; x: parent.padH; anchors.verticalCenter: parent.verticalCenter }
}
\`\`\`
`
    : "";
  return `# QML (Qt Quick 6) Guide

## Pocket QML Runtime Rules

- Qt Quick 6.12 (QML + JavaScript) renders with the software scene graph on a deterministic 60 Hz host. Default viewport: \`${w}x${h}\` px (read \`Pocket.viewportWidth\` / \`Pocket.viewportHeight\` after \`import Pocket\` when supporting responsive viewports such as PSP \`480x272\`). The host owns the window, the QML engine, touch input and the frame loop — you implement \`src/main.qml\`, whose root must be an \`Item\` (not a \`Window\`); the host sizes it to the viewport.
- Visual items: \`Item\`, \`Rectangle\`, \`Text\`, \`Image\`, plus \`Repeater\`, \`ListView\`, \`Column\` / \`Row\`, \`Loader\`. Text MUST be rendered with \`Text\` (or \`TextInput\` / \`TextEdit\`): the rendered UI tree that verification inspects is every visible item, and Text items are its text nodes. Remove things from the rendered tree with \`visible: false\` or by destroying them (\`Loader { active: false }\`, a shorter \`Repeater\` model). Qt Quick Controls (\`QtQuick.Controls\`, Basic style) are available, but each control is several items (background, contentItem, indicator) that all count as live items.
- **Text inset rule (IMPORTANT)**: give text a real left inset — position the \`Text\` at \`x: 12\` inside its row (or \`anchors.left: parent.left; anchors.leftMargin: 12\`) so a Text item's own x is >= 10 and text never collides with borders or focus bars.
- Styling: \`Rectangle { color; radius; border.width; border.color }\`, vertical gradients via \`gradient: Gradient { GradientStop { position: 0; color: "#1a7ae8" } GradientStop { position: 1; color: "#1570d6" } }\` (\`orientation: Gradient.Horizontal\` for horizontal), \`opacity\`, \`scale\`, \`rotation\`, \`z\`, \`clip\`, \`transform: Translate { x; y }\`. Text: \`color\`, \`font.pixelSize\`, \`font.bold\`, \`font.strikeout\`, \`elide\`. Colors: \`"#rrggbb"\` strings. Layout: absolute \`x\` / \`y\` / \`width\` / \`height\`, anchors, or positioners (\`Column\`, \`Row\`, \`QtQuick.Layouts\`). Raise an item above its siblings with a higher \`z\`.
- **Native smooth motion**: Use QML animations — \`Behavior on x { NumberAnimation { duration: 260; easing.type: Easing.OutCubic } }\`, \`NumberAnimation\` / \`ParallelAnimation\` / \`SequentialAnimation\` (\`duration\` in **milliseconds**), \`SpringAnimation\`, \`SmoothedAnimation\`, \`ColorAnimation\`, \`states\` + \`transitions\` — and the kinetic \`Scroller\` (NOT instant snaps) for view transitions, list reflows, button scrolls, modals, and camera moves.
- **Input & gestures quick reference**: Pointer handlers — \`TapHandler\` (\`onTapped(eventPoint, button)\`, \`onLongPressed\`, \`longPressThreshold\` in **seconds**, \`point.position\`), \`DragHandler\` (\`xAxis.enabled\` / \`yAxis.enabled\`, \`target: null\` to handle movement yourself, \`active\`, \`activeTranslation\`, \`centroid.position\` / \`centroid.pressPosition\` / \`centroid.velocity\` in px/s, \`onActiveChanged\`), \`PinchHandler\` (\`target: null\`, \`activeScale\`, \`centroid.position\`), \`PointHandler\`. Classic areas — \`MouseArea\` (\`onPressed\` / \`onPositionChanged\` / \`onReleased\` / \`onClicked\` / \`onPressAndHold\`, \`pressAndHoldInterval\` in ms, \`mouseX\` / \`mouseY\`), \`MultiPointTouchArea\` (raw contacts: \`touchPoints\`, \`onPressed\` / \`onUpdated\` / \`onReleased\` with \`x, y, startX, startY, pointId\`), \`PinchArea\`. Input arrives as real multi-touch events (MouseArea gets the first finger as synthesized mouse events).
- **Press delivery (Qt Quick semantics)**: a press is offered to the items under the finger from the top down (highest \`z\` first; among siblings with equal \`z\`, later-declared ones are on top). A \`MouseArea\` / \`MultiPointTouchArea\` *accepts* the press — delivery stops there (unless you set \`mouse.accepted = false\` in \`onPressed\`) and it keeps the grab for the whole gesture. Pointer handlers with their default policy — \`TapHandler\` (\`gesturePolicy: TapHandler.DragThreshold\`), \`DragHandler\`, \`PinchHandler\` — only take a *passive* grab on press, so delivery continues to the items beneath them: a full-screen \`MouseArea\` under your cards or buttons still gets \`onPressed\` / \`onClicked\` for the same touch. \`TapHandler { gesturePolicy: TapHandler.WithinBounds }\` (or \`ReleaseWithinBounds\`) takes an exclusive grab on press and blocks the items beneath. A \`DragHandler\` (or \`Flickable\`) steals the grab once the finger moves past the drag threshold (10 px).
- **Scroller quick reference** (\`import Pocket\`; the same kinetic physics as PocketJS \`createScroller\`: iOS rubber-band overscroll \`displayed = (1 - 1/(travel*0.55/extent + 1)) * extent\` capped at \`overscroll\`, fling decay, edge spring): \`Scroller { id: s; max: Math.max(0, contentH - viewH); extent: viewH; overscroll: 160 }\`; read \`s.offset\`, \`s.velocity\`, \`s.scrollState\` (\`"idle" | "tracking" | "fling" | "spring" | "chase" | "tween"\`); call \`s.beginDrag()\`, \`s.drag(deltaPx)\`, \`s.endDrag(velocityPxPerSec)\`, \`s.scrollTo(to, durMs)\` (animated, default 200 ms), \`s.jumpTo(to)\` (immediate), \`s.scrollBy(delta, durMs)\`, \`s.stop()\`, \`s.nudge(delta)\`, \`s.chaseTo(to)\`; signal \`settled(offset)\`. It steps itself once per frame and only computes an offset — apply it to your content yourself (e.g. \`y: -s.offset\`). Flickable / ListView also work, but their overscroll is not this curve.
${buttonsNote}- **Gamepad-only a11y & zero modal deadlock**: Hardware buttons (\`BTN.*\`) MUST operate every primary action and modal dialog (including confirming/cancelling modals without touch). Never swallow all buttons inside an open modal!
- Virtual clock: everything runs on a deterministic 60 Hz virtual clock. Use QML \`Timer\` (\`interval\` in virtual ms; \`restart()\` / \`stop()\`), \`Pocket.after(seconds, callback)\` (returns a cancel function) and QML animations; NEVER wall-clock time (\`Date.now()\`, \`new Date()\`) or busy waits.
- Performance & PSP 333MHz gate: keep idle frames at 0 UI ops (UI ops = visual items whose render state — geometry, opacity, visibility, z, scale, rotation, color, text, ... — is changed by your own code during a frame: bindings re-evaluating, JS assignments, input handlers, \`Timer\` / \`Pocket.after\` callbacks; plus every item created or destroyed. Changes applied by the QML animation engine and by layout — positioners, Layouts, ListView — do not count), active interaction ops \`<= 25/f\`, live (visible) items \`<= 145\`, and interactive peak frames lean (\`<= 45 ms\`). For windowed lists, **reuse a fixed pool of visible row items in place** instead of destroying and recreating all rows on view/tab switches.
- Commands: \`bun run check\`, \`bun run build\`, \`bun run sim\`.

## QML Specifics

1. **Entry** (\`src/main.qml\`) — every \`.qml\` file in \`src/\` is a type named after its file (\`src/TodoRow.qml\` → \`TodoRow\`); import subdirectories with \`import "components"\` and JavaScript modules with \`import "domain/model.mjs" as Model\`:
\`\`\`qml
import QtQuick
import Pocket
import "domain/model.mjs" as Model

Item {
    id: app
    readonly property int vpW: Pocket.viewportWidth
    readonly property int vpH: Pocket.viewportHeight
    Rectangle { anchors.fill: parent; color: "#000000" }
}
\`\`\`

2. **Items, text, input**:
\`\`\`qml
Rectangle {
    id: row
    width: app.vpW; height: 48
    color: "#0f1117"
    Text {
        x: 12; anchors.verticalCenter: parent.verticalCenter
        text: "Hello"; color: "#ffffff"; font.pixelSize: 20; font.bold: true
    }
    TapHandler { onTapped: (point) => console.log("tap at", point.position.x) }
    Behavior on opacity { NumberAnimation { duration: 200 } }
}
\`\`\`

3. **Frame loop, buttons, scroller, timers**:
\`\`\`qml
Scroller { id: scroller; max: Math.max(0, contentH - app.vpH); extent: app.vpH; overscroll: 160 }
Item { id: content; y: -scroller.offset /* rows */ }
DragHandler {
    target: null; xAxis.enabled: false
    property real lastY: 0
    onActiveChanged: active ? (lastY = centroid.position.y, scroller.beginDrag())
                            : scroller.endDrag(-centroid.velocity.y)
    onCentroidChanged: if (active) { scroller.drag(lastY - centroid.position.y); lastY = centroid.position.y }
}
Connections {
    target: Pocket
    function onButtonPressed(button) { if (button === BTN.DOWN) scroller.scrollBy(48, 200) }
}
Timer { id: undoTimer; interval: 3000; onTriggered: app.undoVisible = false }   // virtual ms
\`\`\`
- Domain modules (\`src/domain/*.mjs\`) are ECMAScript modules shared by every QML file that imports them. Plain JS objects and arrays are not reactive: after mutating one, reassign the property that holds it (e.g. \`lists = lists.slice()\`) or bump a revision counter so dependent bindings re-evaluate.
- \`bun run check\` = qmllint (QML errors fail; warnings are advisory) + a load test; \`bun run build\` = loads your app in the host (QML compile errors, unknown types / properties and failed imports fail the build); \`bun run sim\` = boots your app in the deterministic simulator, steps frames, prints the live UI text tree, item count, idle UI ops, rendered pixel check and the QML console / warning log.
${themeSection}`;
}

export function qmlStarterFiles(title: string): Record<string, string> {
  return {
    "src/main.qml": `import QtQuick
import Pocket

Item {
    id: app

    Rectangle {
        anchors.fill: parent
        color: "#0f1117"
    }

    Text {
        anchors.centerIn: parent
        text: "${title}"
        color: "#ffffff"
        font.pixelSize: 16
    }
}
`,
  };
}

export function qmlWorkspacePackageJson(opts: { name: string; width: number; height: number }): string {
  const toolScript = join(AX333_ROOT, "lib/workspace-tool.ts");
  const flags = `--viewport=${opts.width}x${opts.height} --density=1`;
  return (
    JSON.stringify(
      {
        name: opts.name,
        private: true,
        type: "module",
        scripts: {
          check: `bun ${toolScript} check qml ${flags}`,
          build: `bun ${toolScript} build qml ${flags}`,
          sim: `bun ${toolScript} sim qml ${flags}`,
        },
      },
      null,
      2,
    ) + "\n"
  );
}

/** .qmlls.ini / .qmllint.ini so editors and qmllint resolve the Pocket module. */
export function qmlToolingFiles(): Record<string, string> {
  const importDir = join(AX333_ROOT, "native/qml/imports");
  return {
    ".qmlls.ini": `[General]\nbuildDir=\nimportPaths="${importDir}"\nno-cmake-calls=true\n`,
  };
}

// ---------------------------------------------------------------------------
// TypeScript domain module -> ECMAScript module (.mjs)

/** Collects exported type / interface declarations verbatim (for the header comment). */
function typeDeclarations(src: string): string[] {
  const file = ts.createSourceFile("domain.ts", src, ts.ScriptTarget.ES2022, true);
  const out: string[] = [];
  for (const st of file.statements) {
    if (ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st)) {
      out.push(src.slice(st.getStart(file), st.getEnd()));
    }
  }
  return out;
}

/**
 * Transpiles a TypeScript domain module to an ECMAScript module that QML can
 * import. Relative `./x.ts` imports are rewritten to `./x.mjs`.
 */
export function tsDomainToMjs(src: string, fileLabel: string): string {
  const types = typeDeclarations(src);
  const js = ts.transpileModule(src, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2017, // QML V4: no object spread / class fields
      module: ts.ModuleKind.ESNext,
      removeComments: false,
      verbatimModuleSyntax: false,
      isolatedModules: true,
    },
    fileName: fileLabel,
  }).outputText;
  const body = js
    .replace(/from\s+(["'])(\.\.?\/[^"']+?)\.ts\1/g, "from $1$2.mjs$1")
    .replaceAll("PocketJS's virtual clock `after(seconds, cb)`", "the Pocket virtual clock `Pocket.after(seconds, cb)`")
    .replaceAll("PocketJS's `after` clock", "the `Pocket.after` clock")
    .replace(/^export \{\};\s*$/m, "")
    .trimEnd();
  const header =
    types.length === 0
      ? ""
      : `/* Types (TypeScript notation, for reference — this module is plain JavaScript):\n\n${types
          .join("\n\n")
          .replaceAll("*/", "* /")}\n*/\n\n`;
  return `${header}${body}\n`;
}

// ---------------------------------------------------------------------------
// Tailwind theme tokens -> QML style objects

export interface QmlSurfaceToken {
  bg?: string;
  grad?: { dir: "v" | "h"; stops: [string, string, string] };
  border?: { width: number; color: string };
  bevel?: [string, string];
  radius?: number;
  padH?: number;
  clip?: boolean;
  text?: { color: string; size: number; bold: boolean };
}

const TEXT_SIZES: Record<string, number> = { xs: 12, sm: 14, base: 16, lg: 18, xl: 20 };

function mixHex(a: string, b: string): string {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const c = [0, 1, 2].map((i) => Math.round((p(a, i) + p(b, i)) / 2));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** Converts one PocketJS Tailwind class string into a QML style token. */
export function tailwindToToken(classes: string): QmlSurfaceToken {
  const t: QmlSurfaceToken = {};
  const cls = classes.split(/\s+/).filter(Boolean);
  let from: string | undefined;
  let via: string | undefined;
  let to: string | undefined;
  let gradDir: "v" | "h" | undefined;
  let textColor: string | undefined;
  let textSize: number | undefined;
  let bold = false;
  let borderWidth = 0;
  let borderColor: string | undefined;
  for (const c of cls) {
    let m: RegExpMatchArray | null;
    if ((m = c.match(/^bg-\[(#[0-9a-fA-F]{6})\]$/))) t.bg = m[1]!.toLowerCase();
    else if (c === "bg-gradient-to-b") gradDir = "v";
    else if (c === "bg-gradient-to-r") gradDir = "h";
    else if ((m = c.match(/^from-\[(#[0-9a-fA-F]{6})\]$/))) from = m[1]!.toLowerCase();
    else if ((m = c.match(/^via-\[(#[0-9a-fA-F]{6})\]$/))) via = m[1]!.toLowerCase();
    else if ((m = c.match(/^to-\[(#[0-9a-fA-F]{6})\]$/))) to = m[1]!.toLowerCase();
    else if ((m = c.match(/^bevel-\[([^\]]+)\]$/))) {
      const cols = m[1]!.split(",").map((s) => s.trim().toLowerCase());
      t.bevel = [cols[0]!, cols[1] ?? cols[0]!];
    } else if (c === "border") borderWidth = Math.max(borderWidth, 1);
    else if ((m = c.match(/^border-(\d)$/))) borderWidth = Number(m[1]);
    else if ((m = c.match(/^border-\[(#[0-9a-fA-F]{6})\]$/))) borderColor = m[1]!.toLowerCase();
    else if ((m = c.match(/^rounded-\[(\d+)px\]$/))) t.radius = Number(m[1]);
    else if (c === "rounded") t.radius = 4;
    else if (c === "rounded-md") t.radius = 6;
    else if (c === "rounded-lg") t.radius = 8;
    else if ((m = c.match(/^px-(\d+(?:\.\d+)?)$/))) t.padH = Number(m[1]) * 4;
    else if (c === "overflow-hidden") t.clip = true;
    else if ((m = c.match(/^text-(xs|sm|base|lg|xl)$/))) textSize = TEXT_SIZES[m[1]!];
    else if ((m = c.match(/^text-\[(\d+)px\]$/))) textSize = Number(m[1]);
    else if (c === "text-white") textColor = "#ffffff";
    else if ((m = c.match(/^text-\[(#[0-9a-fA-F]{6})\]$/))) textColor = m[1]!.toLowerCase();
    else if (c === "font-bold") bold = true;
  }
  if (gradDir && from && to) {
    t.grad = { dir: gradDir, stops: [from, via ?? mixHex(from, to), to] };
    if (!t.bg) t.bg = from;
  }
  if (borderWidth > 0 && borderColor) t.border = { width: borderWidth, color: borderColor };
  if (textColor || textSize) t.text = { color: textColor ?? "#000000", size: textSize ?? 12, bold };
  return t;
}

/**
 * Replaces Tailwind class-string fields in a transpiled module (e.g. the AFFiNE
 * `NODE_COLORS[i].titleClass`) with QML style-token fields (`titleText`), both in
 * the object literals and in the reference type declarations.
 */
export function classFieldsToTokens(mjs: string, fields: Record<string, string>): string {
  let out = mjs;
  for (const [from, to] of Object.entries(fields)) {
    out = out
      .replace(new RegExp(`\\b${from}: "([^"]*)"`, "g"), (_m, cls: string) => `${to}: ${JSON.stringify(tailwindToToken(cls))}`)
      .replace(new RegExp(`\\b${from}: string;`, "g"), `${to}: { text: { color: string; size: number; bold: boolean }; padH?: number };`);
  }
  return out;
}

/**
 * Converts a TypeScript theme module (`export const NAME = { key: "classes", ... } as const;`)
 * into an ECMAScript module exporting the same names with QML style tokens.
 * Plain color values (e.g. connectorColor: "#7a8da6") are kept as strings.
 */
export function themeTsToMjs(src: string, title: string): string {
  const file = ts.createSourceFile("theme.ts", src, ts.ScriptTarget.ES2022, true);
  const parts: string[] = [];
  for (const st of file.statements) {
    if (!ts.isVariableStatement(st)) continue;
    for (const decl of st.declarationList.declarations) {
      let init = decl.initializer;
      while (init && (ts.isAsExpression(init) || ts.isSatisfiesExpression(init))) init = init.expression;
      if (!init || !ts.isObjectLiteralExpression(init) || !ts.isIdentifier(decl.name)) continue;
      const entries: string[] = [];
      for (const prop of init.properties) {
        if (!ts.isPropertyAssignment(prop) || !ts.isStringLiteralLike(prop.initializer)) continue;
        const key = prop.name.getText(file);
        const value = prop.initializer.text;
        if (/^#[0-9a-fA-F]{6}$/.test(value)) {
          entries.push(`    ${key}: ${JSON.stringify(value)}`);
        } else {
          entries.push(`    ${key}: ${JSON.stringify(tailwindToToken(value))}`);
        }
      }
      parts.push(`export const ${decl.name.text} = {\n${entries.join(",\n")}\n};`);
    }
  }
  return `// ${title}
// Style tokens converted one-to-one from the PocketJS Tailwind theme classes.
// Surface tokens: { bg, grad: { dir: "v" | "h", stops: [from, via, to] }, border: { width, color },
//                   bevel: [outer, inner] (square 2-layer frame), radius, padH (horizontal text inset), clip }
// Text tokens:    { text: { color, size (px), bold } }
// Render them with ThemeBox.qml / ThemeText.qml (src/domain/).

${parts.join("\n\n")}
`;
}

export const THEME_BOX_QML = `import QtQuick

// Renders a surface token from theme.mjs: background color or gradient,
// border, rounded corners, clipping, and the square 2-layer bevel frame
// (outer border + inner border inset by 1 px). Children go inside the box.
Rectangle {
    id: box
    /** A surface token, e.g. Theme.WIN98.btn */
    property var token: ({})
    /** Horizontal text inset of the token (px), for child Text x. */
    readonly property real padH: token.padH !== undefined ? token.padH : 0

    color: token.bg !== undefined ? token.bg : "transparent"
    radius: token.radius !== undefined ? token.radius : 0
    clip: token.clip === true
    border.width: token.bevel ? 1 : (token.border ? token.border.width : 0)
    border.color: token.bevel ? token.bevel[0] : (token.border ? token.border.color : "transparent")
    gradient: token.grad ? boxGradient : null

    Gradient {
        id: boxGradient
        orientation: box.token.grad && box.token.grad.dir === "h" ? Gradient.Horizontal : Gradient.Vertical
        GradientStop { position: 0.0; color: box.token.grad ? box.token.grad.stops[0] : "transparent" }
        GradientStop { position: 0.5; color: box.token.grad ? box.token.grad.stops[1] : "transparent" }
        GradientStop { position: 1.0; color: box.token.grad ? box.token.grad.stops[2] : "transparent" }
    }

    Rectangle {
        visible: box.token.bevel !== undefined
        anchors.fill: parent
        anchors.margins: 1
        color: "transparent"
        border.width: 1
        border.color: box.token.bevel ? box.token.bevel[1] : "transparent"
    }
}
`;

export const THEME_TEXT_QML = `import QtQuick

// Renders a text token from theme.mjs ({ text: { color, size, bold } }).
Text {
    /** A text token, e.g. Theme.WIN98.textPrimary */
    property var token: ({})
    color: token.text ? token.text.color : "#000000"
    font.pixelSize: token.text ? token.text.size : 12
    font.bold: token.text ? token.text.bold : false
}
`;

/** Writes a QML workspace: guide, starter, domain modules, theme, package.json. */
export function writeQmlWorkspace(
  workspaceDir: string,
  opts: {
    title: string;
    name: string;
    width: number;
    height: number;
    includeButtons?: boolean;
    /** TypeScript domain sources keyed by their TS file name (e.g. "model.ts"). */
    domainTs: Record<string, string>;
    /** Optional theme: TS source + the exported token object name. */
    theme?: { ts: string; name: string; title: string };
    /** Extra post-processing per .mjs file name. */
    postProcess?: Record<string, (mjs: string) => string>;
  },
): void {
  mkdirSync(join(workspaceDir, "src/domain"), { recursive: true });
  writeFileSync(
    join(workspaceDir, "FRAMEWORK_GUIDE.md"),
    qmlFrameworkGuide({
      viewportWidth: opts.width,
      viewportHeight: opts.height,
      includeButtons: opts.includeButtons ?? true,
      themeName: opts.theme?.name,
    }),
    "utf8",
  );
  for (const [tsName, src] of Object.entries(opts.domainTs)) {
    const mjsName = tsName.replace(/\.ts$/, ".mjs");
    let mjs = tsDomainToMjs(src, tsName);
    const pp = opts.postProcess?.[mjsName];
    if (pp) mjs = pp(mjs);
    writeFileSync(join(workspaceDir, "src/domain", mjsName), mjs, "utf8");
  }
  if (opts.theme) {
    writeFileSync(join(workspaceDir, "src/domain/theme.mjs"), themeTsToMjs(opts.theme.ts, opts.theme.title), "utf8");
    writeFileSync(join(workspaceDir, "src/domain/ThemeBox.qml"), THEME_BOX_QML, "utf8");
    writeFileSync(join(workspaceDir, "src/domain/ThemeText.qml"), THEME_TEXT_QML, "utf8");
  }
  for (const [rel, content] of Object.entries({ ...qmlStarterFiles(opts.title), ...qmlToolingFiles() })) {
    const full = join(workspaceDir, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, "utf8");
  }
  writeFileSync(
    join(workspaceDir, "package.json"),
    qmlWorkspacePackageJson({ name: opts.name, width: opts.width, height: opts.height }),
    "utf8",
  );
}
