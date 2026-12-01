// Shared PocketJS bundle + pak builder for external UI frameworks
// (Svelte 5, Effect UI, and any third-party framework plugging into
// `@pocketjs/framework/adapter`).
//
// Produces the exact same `<output>.js` + `<output>.pak` pair that PocketJS's
// built-in `tools/build.ts` produces for Solid, Vue Vapor, and Octane:
//   - Scans source files for candidate Tailwind class strings & text codepoints
//   - Compiles Tailwind classes -> styles.bin + in-memory styles.generated.ts
//   - Bakes font atlases for used slots -> pak
//   - Bundles with Bun.build (IIFE, browser target) -> <output>.js

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { isBuiltin } from "node:module";
import { extname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { BunPlugin } from "bun";
import {
  appFontFaces,
  bakeAtlases,
  BUTTON_GLYPHS,
  compileClasses,
  generateStylesModule,
  KEY_STYLES,
  keyFont,
  pack,
  PORTABLE_MODALITY,
  type PakBlob,
} from "@pocketjs/framework/bench-sdk";
import { AX333_ROOT, POCKETJS_ROOT } from "../lib/pocket-root.ts";

const REPO_ROOT = POCKETJS_ROOT;
const EVAL_ROOT = AX333_ROOT;
const GENERATED_STYLES_PATH = resolve(REPO_ROOT, "framework/src/styles.generated.ts");

export interface ExternalBuildOptions {
  /** Absolute path to the app entry file (e.g. src/main.ts). */
  entry: string;
  /** Output directory for <outputName>.js and <outputName>.pak. */
  outdir: string;
  /** Base output filename (default "app"). */
  outputName?: string;
  /** Directory whose source files should be scanned for Tailwind class literals & glyphs. */
  scanDir: string;
  /** Extra string literals / characters to always include in the font atlas. */
  extraChars?: string;
  /** Extra Tailwind class strings to always compile. */
  extraClasses?: readonly string[];
  /** Optional Bun plugins running BEFORE the default resolver (e.g. vue/octane resolvers). */
  prePlugins?: BunPlugin[];
  /** Optional Bun plugins (e.g. Svelte .svelte compiler plugin). */
  plugins?: BunPlugin[];
  /** Optional build-time defines merged into Bun.build. */
  define?: Record<string, string>;
  /** Optional module alias map (specifier -> absolute path). */
  aliases?: Record<string, string>;
  /** Sampling density (default 2 to match Clear iPod touch 4 / retina sim). */
  density?: number;
  /** Minify JS output (defaults to POCKETJS_MINIFY=1). */
  minify?: boolean;
}

export interface ExternalBuildResult {
  jsPath: string;
  pakPath: string;
  jsBytes: number;
  pakBytes: number;
  styleCount: number;
  fontSlots: number[];
}

const SOURCE_EXTS = new Set([".ts", ".tsx", ".js", ".jsx", ".svelte", ".vue"]);

function collectFiles(dir: string, out: string[]): void {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "dist" || name === ".git" || name.startsWith(".")) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) collectFiles(full, out);
    else if (SOURCE_EXTS.has(extname(name))) out.push(full);
  }
}

/**
 * Extract candidate Tailwind class strings and text codepoints from arbitrary
 * JS/TS/Svelte/Vue source files without needing framework-specific ASTs.
 */
function scanLiterals(files: string[], extraChars: string, extraClasses: readonly string[]): {
  classStrings: string[];
  codepoints: Set<number>;
} {
  const classSet = new Set<string>(extraClasses);
  const codepoints = new Set<number>();

  // Always seed printable ASCII + common UI punctuation + PocketJS button glyphs.
  for (let cp = 0x20; cp <= 0x7e; cp++) codepoints.add(cp);
  for (const ch of "✓✗✕×—–…•€£¥·|←→↑↓" + extraChars) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined) codepoints.add(cp);
  }
  for (const g of Object.values(BUTTON_GLYPHS)) {
    if (typeof g !== "string") continue;
    for (const ch of g) {
      const cp = ch.codePointAt(0);
      if (cp !== undefined) codepoints.add(cp);
    }
  }
  const modalityGlyphs = PORTABLE_MODALITY.glyphs;
  if (typeof modalityGlyphs === "string") {
    for (const ch of modalityGlyphs) {
      const cp = ch.codePointAt(0);
      if (cp !== undefined) codepoints.add(cp);
    }
  } else if (modalityGlyphs && typeof modalityGlyphs === "object") {
    for (const v of Object.values(modalityGlyphs)) {
      if (typeof v !== "string") continue;
      for (const ch of v) {
        const cp = ch.codePointAt(0);
        if (cp !== undefined) codepoints.add(cp);
      }
    }
  }

  // Run independent single-line passes for double-quoted, single-quoted, and
  // interpolation-free template literals, plus HTML/JSX class attributes.
  // Keeping passes separate and single-line prevents a template `${...}` or
  // apostrophe in a comment from desynchronizing and swallowing subsequent lines.
  const doubleRe = /"((?:[^"\\\n\r]|\\.)*)"/g;
  const singleRe = /'((?:[^'\\\n\r]|\\.)*)'/g;
  const backtickRe = /`((?:[^`\\\n\r$]|\\.)*)`/g;
  const attrClassRe = /\bclass(?:Name)?\s*=\s*(?:"([^"\n\r]{1,300})"|'([^'\n\r]{1,300})')/g;

  for (const file of files) {
    const src = readFileSync(file, "utf8");
    for (const ch of src) {
      const cp = ch.codePointAt(0);
      if (cp !== undefined && cp >= 0x20 && cp <= 0xffff) codepoints.add(cp);
    }
    let m: RegExpExecArray | null;
    for (const re of [doubleRe, singleRe, backtickRe]) {
      re.lastIndex = 0;
      while ((m = re.exec(src)) !== null) {
        const raw = (m[1] ?? "").trim();
        if (!raw || raw.length > 300) continue;
        classSet.add(raw);
      }
    }
    attrClassRe.lastIndex = 0;
    while ((m = attrClassRe.exec(src)) !== null) {
      const raw = (m[1] ?? m[2] ?? "").trim();
      if (raw) classSet.add(raw);
    }
  }

  return { classStrings: [...classSet], codepoints };
}

function frameworkSubpathFile(specifier: string): string | undefined {
  if (specifier !== "@pocketjs/framework" && !specifier.startsWith("@pocketjs/framework/")) {
    return undefined;
  }
  const pkg = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8")) as {
    exports: Record<string, string | { default: string }>;
  };
  const key = specifier === "@pocketjs/framework" ? "." : `./${specifier.slice("@pocketjs/framework/".length)}`;
  const entry = pkg.exports[key];
  const rel = typeof entry === "string" ? entry : entry?.default;
  if (!rel) return undefined;
  return resolve(REPO_ROOT, rel);
}

const QUICKJS_GLOBAL_BANNER = `(function(g){
if(typeof g.queueMicrotask!=="function"){g.queueMicrotask=function(fn){Promise.resolve().then(fn);};}
if(typeof g.performance!=="object"||!g.performance){var t0=Date.now();g.performance={now:function(){return Date.now()-t0;}};}
if(typeof g.setTimeout!=="function"){var _tid=1,_q=new Set();g.setTimeout=function(fn){var id=_tid++;_q.add(id);Promise.resolve().then(function(){if(_q.delete(id)&&typeof fn==="function")fn();});return id;};g.clearTimeout=function(id){_q.delete(id);};}
if(typeof g.EventTarget!=="function"){g.EventTarget=function EventTarget(){};}
if(typeof g.Node!=="function"){g.Node=function Node(){};}
if(typeof g.Element!=="function"){g.Element=function Element(){};}
if(typeof g.HTMLElement!=="function"){g.HTMLElement=function HTMLElement(){};}
if(typeof g.TextEncoder!=="function"){g.TextEncoder=function(){};g.TextEncoder.prototype.encode=function(s){s=String(s);var out=[];for(var i=0;i<s.length;i++){var c=s.charCodeAt(i);if(c<128)out.push(c);else if(c<2048)out.push(192|(c>>6),128|(c&63));else out.push(224|(c>>12),128|((c>>6)&63),128|(c&63));}return new Uint8Array(out);};}
if(typeof g.TextDecoder!=="function"){g.TextDecoder=function(){};g.TextDecoder.prototype.decode=function(b){if(!b)return "";var u=b instanceof Uint8Array?b:new Uint8Array(b);var s="";for(var i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return s;};}
if(typeof g.console!=="object"||!g.console){g.console={log:function(){},warn:function(){},error:function(){}};}
})(globalThis);`;

export async function buildExternalApp(opts: ExternalBuildOptions): Promise<ExternalBuildResult> {
  const outputName = opts.outputName ?? "app";
  const density = opts.density ?? 2;
  mkdirSync(opts.outdir, { recursive: true });

  const files: string[] = [];
  collectFiles(opts.scanDir, files);
  const { classStrings, codepoints } = scanLiterals(
    files,
    opts.extraChars ?? "",
    opts.extraClasses ?? [],
  );

  // Compile Tailwind classes into styles.bin + in-memory STYLE_IDS module.
  const compiled = compileClasses(classStrings);
  const stylesModuleCode = generateStylesModule(compiled);

  // Bake font atlases only for font slots actually referenced by compiled styles
  // (matching tools/build.ts so external frameworks have identical .pak footprints).
  const slots = new Set<number>(compiled.usedFontSlots);
  if (slots.size === 0) slots.add(2);
  const faces = appFontFaces(undefined, REPO_ROOT);
  const sortedSlots = [...slots].sort((a, b) => a - b);
  const atlases = await bakeAtlases({
    slots: sortedSlots,
    codepoints,
    rasterDensity: density,
    regularTtf: faces.regular,
    boldTtf: faces.bold,
    monoTtf: faces.mono,
    faces: faces.faces,
  });

  const pakBlobs: PakBlob[] = [{ key: KEY_STYLES, data: compiled.bin }];
  for (const atlas of atlases) {
    pakBlobs.push({ key: keyFont(atlas.slot), data: atlas.bytes });
  }
  const pakBytes = pack(pakBlobs);
  const pakPath = join(opts.outdir, `${outputName}.pak`);
  await Bun.write(pakPath, pakBytes);

  const aliases = opts.aliases ?? {};
  const pocketPlugin: BunPlugin = {
    name: "pocketjs-external-adapter",
    setup(build) {
      // Virtual styles.generated.ts with this build's STYLE_IDS table
      build.onResolve({ filter: /styles\.generated\.ts$/ }, () => ({
        path: GENERATED_STYLES_PATH,
        namespace: "pocket-styles",
      }));
      build.onLoad({ filter: /.*/, namespace: "pocket-styles" }, () => ({
        contents: stylesModuleCode,
        loader: "ts",
      }));

      // Resolve @pocketjs/framework/* directly to the local repo
      build.onResolve({ filter: /^@pocketjs\/framework(?:\/.*)?$/ }, (args) => {
        const target = frameworkSubpathFile(args.path);
        if (target) return { path: target };
        return undefined;
      });

      // Custom aliases (e.g. @pocketjs/svelte-adapter, @pocketjs/effect-ui-adapter)
      if (Object.keys(aliases).length > 0) {
        build.onResolve({ filter: /.*/ }, (args) => {
          if (Object.hasOwn(aliases, args.path)) {
            return { path: aliases[args.path] };
          }
          return undefined;
        });
      }

      // Resolve bare npm packages (svelte, effect, @effect/ui, ...) from eval/node_modules
      // when building isolated sandbox workspaces that do not duplicate node_modules.
      build.onResolve({ filter: /^[^./#]/ }, (args) => {
        if (isBuiltin(args.path) || args.path.startsWith("node:") || args.path === "bun" || args.path.startsWith("bun:")) {
          return undefined;
        }
        if (args.path.startsWith("@pocketjs/framework")) return undefined;
        if (Object.hasOwn(aliases, args.path)) return undefined;
        // Let Svelte's conditional exports pick client/custom-renderer entrypoints.
        if (args.path === "svelte") {
          return { path: resolve(EVAL_ROOT, "node_modules/svelte/src/index-client.js") };
        }
        if (args.path === "svelte/renderer") {
          return { path: resolve(EVAL_ROOT, "node_modules/svelte/src/renderer/index.js") };
        }
        if (args.path === "svelte/reactivity") {
          return { path: resolve(EVAL_ROOT, "node_modules/svelte/src/reactivity/index-client.js") };
        }
        if (args.path === "svelte/internal/flags/custom-renderer") {
          return { path: resolve(EVAL_ROOT, "node_modules/svelte/src/internal/flags/custom-renderer.js") };
        }
        try {
          const r = Bun.resolveSync(args.path, EVAL_ROOT);
          if (isAbsolute(r) && !r.endsWith(".d.ts")) return { path: r };
        } catch {}
        try {
          const r = Bun.resolveSync(args.path, args.importer ? resolve(args.importer, "..") : EVAL_ROOT);
          if (isAbsolute(r) && !r.endsWith(".d.ts")) return { path: r };
        } catch {}
        return undefined;
      });
    },
  };

  let result: Awaited<ReturnType<typeof Bun.build>>;
  try {
    result = await Bun.build({
      entrypoints: [resolve(opts.entry)],
      outdir: opts.outdir,
      naming: `${outputName}.js`,
      target: "browser",
      format: "iife",
      banner: QUICKJS_GLOBAL_BANNER,
      minify: opts.minify ?? process.env.POCKETJS_MINIFY === "1",
      conditions: ["svelte-custom-renderer", "browser", "module", "import", "default"],
      define: {
        __POCKET_TICK_HZ__: "60",
        "process.env.NODE_ENV": '"production"',
        ngDevMode: "false",
        "import.meta": '({ env: {}, url: "file:///pocket-app.js" })',
        ...(opts.define ?? {}),
      },
      plugins: [...(opts.prePlugins ?? []), pocketPlugin, ...(opts.plugins ?? [])],
    });
  } catch (err: any) {
    const details = Array.isArray(err?.errors)
      ? err.errors.map((e: any) => e?.message || String(e)).join("\n")
      : err?.message || String(err);
    throw new Error(`External build failed for ${opts.entry}:\n${details}`);
  }

  if (!result.success) {
    const msgs = result.logs.map((l) => l.message || String(l)).join("\n");
    throw new Error(`External build failed for ${opts.entry}:\n${msgs}`);
  }

  const jsPath = join(opts.outdir, `${outputName}.js`);
  const jsSize = statSync(jsPath).size;

  return {
    jsPath,
    pakPath,
    jsBytes: jsSize,
    pakBytes: pakBytes.byteLength,
    styleCount: compiled.records.length,
    fontSlots: sortedSlots,
  };
}
