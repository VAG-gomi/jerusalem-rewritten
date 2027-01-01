// Static hosting for the browser playground (v1.7.0).
// Allowlist only: the playground page, its protocol module and
// the Blood/Wasm engine. No directory listing, no other files,
// no external resources. GET/HEAD only. This is a Node-host
// surface (named serial-5 bound); bind localhost by default in
// the CLI, put a reverse proxy in front for public hosting.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROUTES = new Map([
  ["/", ["browser/index.html", "text/html; charset=utf-8"]],
  ["/browser/", ["browser/index.html", "text/html; charset=utf-8"]],
  ["/browser/index.html",
    ["browser/index.html", "text/html; charset=utf-8"]],
  ["/browser/playground.mjs",
    ["browser/playground.mjs", "text/javascript; charset=utf-8"]],
  ["/browser/boot.mjs",
    ["browser/boot.mjs", "text/javascript; charset=utf-8"]],
  ["/dist/jerusalem.wasm",
    ["dist/jerusalem.wasm", "application/wasm"]],
]);

export function createPlaygroundServer(rootDir) {
  const root = rootDir || path.join(here, "..");
  return http.createServer((req, res) => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.statusCode = 405;
        res.setHeader("allow", "GET, HEAD");
        return res.end("method not allowed");
      }
      let url;
      try { url = new URL(req.url, "http://x"); } catch {
        res.statusCode = 404;
        return res.end("not found");
      }
      const route = ROUTES.get(url.pathname);
      if (!route) {
        res.statusCode = 404;
        return res.end("not found");
      }
      const file = path.join(root, route[0]);
      // Containment: the resolved real path must stay inside
      // the root and be a regular file (symlink escape refused).
      const realRoot = fs.realpathSync(root);
      let real;
      try { real = fs.realpathSync(file); } catch {
        res.statusCode = 404;
        return res.end("not found");
      }
      if (!real.startsWith(realRoot + path.sep)
          || !fs.lstatSync(file).isFile()) {
        res.statusCode = 404;
        return res.end("not found");
      }
      const body = fs.readFileSync(file);
      res.setHeader("content-type", route[1]);
      res.setHeader("content-length", body.length);
      res.setHeader("x-content-type-options", "nosniff");
      if (req.method === "HEAD") return res.end();
      return res.end(body);
    } catch {
      if (!res.headersSent) res.statusCode = 500;
      return res.end("hosting error");
    }
  });
}
