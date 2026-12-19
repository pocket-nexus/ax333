// Local preview server for site/public (serves gzipped assets + WASM/pak MIME types).
// Usage: bun run site:preview [--port=4333]

import { statSync } from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const root = resolve(import.meta.dir, "public");
const portArg = process.argv.find((a) => a.startsWith("--port="));
const port = portArg ? Number(portArg.split("=")[1]) : 4333;

const COMPRESSIBLE = /\.(html|css|js|svg|json|xml|txt|wasm)$/;
const MIME: Record<string, string> = {
  html: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "application/javascript; charset=utf-8",
  json: "application/json; charset=utf-8",
  wasm: "application/wasm",
  pak: "application/octet-stream",
  png: "image/png",
  webp: "image/webp",
  svg: "image/svg+xml",
  xml: "application/xml; charset=utf-8",
  txt: "text/plain; charset=utf-8",
};

const server = Bun.serve({
  port,
  hostname: "127.0.0.1",
  async fetch(req) {
    const url = new URL(req.url);
    let rel = url.pathname.endsWith("/") ? `${url.pathname}index.html` : url.pathname;
    let full = join(root, rel);
    try {
      if (statSync(full).isDirectory()) {
        rel = `${url.pathname}/index.html`;
        full = join(root, rel);
      }
    } catch {
      // Fall through to file.exists() / 404 below.
    }
    let file = Bun.file(full);
    let status = 200;
    let ext = rel.split(".").pop() || "";

    if (!(await file.exists())) {
      file = Bun.file(join(root, "404.html"));
      status = 404;
      ext = "html";
    }

    const raw = new Uint8Array(await file.arrayBuffer());
    const headers: Record<string, string> = {
      "Content-Type": MIME[ext] || file.type || "application/octet-stream",
      "Cache-Control": /\.(png|webp|wasm|pak)$/.test(rel) ? "public, max-age=3600" : "no-cache",
    };

    const ae = req.headers.get("accept-encoding") || "";
    if (COMPRESSIBLE.test(rel) && ae.includes("gzip")) {
      headers["Content-Encoding"] = "gzip";
      return new Response(gzipSync(raw, { level: 6 }), { status, headers });
    }
    return new Response(raw, { status, headers });
  },
});

console.log(`AX333 site preview listening on ${server.url}`);
