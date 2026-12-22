import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import { pageFor, publicPages } from "../../shared/pages";
import { pageStatus, renderPage } from "../pages";
export { pageStatus } from "../pages";
import { registerCounts } from "../analytics";
import express, { type Express } from "express";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "../routers";
import { registerStripeWebhook } from "../stripe-webhook";
import { createContext } from "./context";
import { registerOAuthRoutes } from "./oauth";

import { apex, canonical } from "./origin";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  // Only enable when the last proxy overwrites incoming Forwarded headers.
  if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    });
    const host = req.get("host")?.split(":")[0].toLowerCase();
    if (host === apex || (host === canonical && !req.secure)) {
      const suffix = req.originalUrl.startsWith("/") ? req.originalUrl : "/";
      return res.redirect(
        req.method === "GET" || req.method === "HEAD" ? 301 : 308,
        "https://" + canonical + suffix
      );
    }
    if (req.secure) res.set("Strict-Transport-Security", "max-age=31536000");
    next();
  });
  app.get("/healthz", (_req, res) =>
    res.set("Cache-Control", "no-store").json({ ok: true })
  );
  app.use("/api", (_req, res, next) => {
    res.set({
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    });
    next();
  });
  registerStripeWebhook(app); // raw bytes, before JSON parsing
  app.use("/api", (req, res, next) => {
    if (req.method === "POST" && req.get("sec-fetch-site") === "cross-site")
      return res.sendStatus(403);
    next();
  });
  app.use(express.json({ limit: "256kb" }));
  registerCounts(app);
  registerOAuthRoutes(app);
  app.use(
    "/api/trpc",
    createExpressMiddleware({ router: appRouter, createContext })
  );
  app.use("/api", (_req, res) =>
    res.status(404).json({ error: "Unknown API route" })
  );
  return app;
}

export function serveStatic(
  app: Express,
  root = path.join(import.meta.dirname, "public")
) {
  const template = readFileSync(path.join(root, "index.html"), "utf8");
  const bodies = JSON.parse(
    readFileSync(path.resolve(root, "../public-pages.json"), "utf8")
  ) as Record<string, string>;
  // Cache only known signed-out pages. Nothing here includes request data.
  const pages = new Map(
    publicPages.map(({ path }) => {
      if (!bodies[path]) throw new Error("Missing pre-rendered page " + path);
      const identity = Buffer.from(renderPage(template, path, bodies));
      const gzip = gzipSync(identity);
      const br = brotliCompressSync(identity, {
        params: { [constants.BROTLI_PARAM_QUALITY]: 5 },
      });
      return [path, { identity, gzip, br }];
    })
  );
  const bundles = new Set(readdirSync(path.join(root, "assets")));
  app.use(
    "/assets",
    (req, res, next) => {
      if (!/^\/[\w.-]+\.(?:js|css)$/.test(req.path)) return next();
      res.vary("Accept-Encoding");
      const encoding = req.acceptsEncodings("br", "gzip", "identity");
      if (!encoding || encoding === "identity") return next();
      const extension = encoding === "br" ? ".br" : ".gz";
      if (!bundles.has(req.path.slice(1) + extension)) return next();
      res.type(path.extname(req.path)).set("Content-Encoding", encoding);
      req.url = req.path + extension;
      next();
    },
    express.static(path.join(root, "assets"), { maxAge: "1y", immutable: true })
  );
  // Public, credential-free static module only. API responses never opt into CORS.
  app.get("/engine/br470.mjs", (_req, res, next) => {
    res.set(
      "Access-Control-Allow-Origin",
      "https://www.temporaryworksconsulting.com"
    );
    res.set("Cache-Control", "public, max-age=0, must-revalidate");
    next();
  });
  app.get(["/index.html", "/redeem"], (req, res) => {
    const index = req.originalUrl.indexOf("?");
    res.redirect(
      301,
      (req.path === "/redeem" ? "/calculator" : "/") +
        (index >= 0 ? req.originalUrl.slice(index) : "")
    );
  });
  app.use(express.static(root, { index: false, redirect: false }));
  app.get("*", (req, res) => {
    const info = pageFor(req.path);
    const page = pages.get(info.path);
    if (page) {
      if (info.path !== req.path) {
        // Canonical redirects must keep UTM and checkout return parameters.
        const index = req.originalUrl.indexOf("?");
        return res.redirect(
          301,
          info.path + (index >= 0 ? req.originalUrl.slice(index) : "")
        );
      }
      res.vary("Accept-Encoding");
      const encoding = req.acceptsEncodings("br", "gzip", "identity");
      res
        .set("Cache-Control", "public, max-age=0, must-revalidate")
        .type("html");
      if (encoding === "br" || encoding === "gzip") {
        return res.set("Content-Encoding", encoding).send(page[encoding]);
      }
      return res.send(page.identity);
    }
    res.set({
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    });
    res
      .status(pageStatus(req.path))
      .set("Cache-Control", "private, no-store")
      .type("html")
      .send(renderPage(template, req.path));
  });
}
