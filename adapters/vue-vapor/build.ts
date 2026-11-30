// Vue Vapor -> PocketJS bundle compiler over `@pocketjs/framework/adapter`.

import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { BunPlugin } from "bun";
import { transformVueJsxVapor } from "vue-jsx-vapor/api";
import {
  propsHelperCode,
  propsHelperId,
  ssrHelperCode,
  ssrHelperId,
  vaporHelperCode,
  vaporHelperId,
  vdomHelperCode,
  vdomHelperId,
} from "@vue-jsx-vapor/runtime/raw";
import { buildExternalApp, type ExternalBuildResult } from "../external-build.ts";
import { exposeVaporFrameFlush } from "./frame-flush.ts";
import { AX333_ROOT } from "../../lib/pocket-root.ts";

const ADAPTER_DIR = resolve(fileURLToPath(new URL(".", import.meta.url)));
const ADAPTER_ALIAS = "@pocketjs/vue-vapor-adapter";
const INDEX_FILE = resolve(ADAPTER_DIR, "index.ts");

function patchVaporHelperCode(code: string): string {
  return code.replace(
    `if (i && i.appContext.vapor && p === "__vapor") {
          return true;
        }
        return Reflect.get`,
    `if (i && i.appContext.vapor && p === "__vapor") {
          return true;
        }
        if (i && i.appContext.vapor && p === "inheritAttrs") {
          return false;
        }
        return Reflect.get`,
  );
}

const VAPOR_HELPERS = new Map<string, string>([
  [propsHelperId, propsHelperCode],
  [vdomHelperId, vdomHelperCode],
  [vaporHelperId, patchVaporHelperCode(vaporHelperCode)],
  [ssrHelperId, ssrHelperCode],
]);

function vueVaporRuntimePath(): string {
  const pkgPath = Bun.resolveSync("vue/package.json", AX333_ROOT);
  return join(dirname(pkgPath), "dist/vue.runtime-with-vapor.esm-browser.prod.js");
}

export function vueVaporPocketPlugin(): BunPlugin {
  const runtimePath = vueVaporRuntimePath();
  return {
    name: "pocketjs-vue-vapor",
    setup(build) {
      build.onResolve({ filter: /^vue$/ }, () => ({ path: runtimePath }));
      build.onLoad({ filter: /vue\.runtime-with-vapor\.esm-browser\.prod\.js$/ }, (args) => ({
        contents: exposeVaporFrameFlush(readFileSync(args.path, "utf8")),
        loader: "js",
      }));
      build.onResolve({ filter: /^\/vue-jsx-vapor\/(?:props|vdom|vapor|ssr)$/ }, (args) => ({
        path: args.path,
        namespace: "vue-vapor-helper",
      }));
      build.onLoad({ filter: /.*/, namespace: "vue-vapor-helper" }, (args) => {
        const contents = VAPOR_HELPERS.get(args.path);
        return contents ? { contents, loader: "js" } : undefined;
      });
      build.onLoad({ filter: /\.tsx$/ }, (args) => {
        if (args.path.includes("/node_modules/") || args.path.endsWith(".d.ts")) return undefined;
        const src = readFileSync(args.path, "utf8");
        const transformed = transformVueJsxVapor(src, args.path, {}, false, false, false);
        return {
          contents: transformed.code,
          loader: "tsx",
        };
      });
    },
  };
}

export async function buildVueVaporApp(opts: {
  entry: string;
  outdir: string;
  scanDir: string;
  outputName?: string;
  extraChars?: string;
  density?: number;
}): Promise<ExternalBuildResult> {
  return buildExternalApp({
    entry: opts.entry,
    outdir: opts.outdir,
    scanDir: opts.scanDir,
    outputName: opts.outputName ?? "app",
    extraChars: opts.extraChars,
    density: opts.density,
    prePlugins: [vueVaporPocketPlugin()],
    define: {
      document: "globalThis.__pocketDocument",
    },
    aliases: {
      [ADAPTER_ALIAS]: INDEX_FILE,
    },
  });
}
