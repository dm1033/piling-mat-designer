import express, { type Express } from "express";
import { readFileSync } from "node:fs";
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

const pages = new Set([
  "/",
  "/calculator",
  "/status",
  "/reference",
  "/payment-success",
  "/account",
  "/my-designs",
  "/redeem",
  "/blog",
  "/cpd",
  "/cpd-success",
  "/for-contractors",
  "/partner",
  "/admin",
  "/admin/users",
  "/admin/designs",
  "/admin/cpd-requests",
]);

export function pageStatus(pathname: string) {
  const route = pathname.replace(/\/$/, "") || "/";
  return pages.has(route) ||
    /^\/admin\/designs\/\d+$/.test(route) ||
    /^\/blog\/[a-z0-9-]+$/.test(route)
    ? 200
    : 404;
}

export function serveStatic(
  app: Express,
  root = path.join(import.meta.dirname, "public")
) {
  const template = readFileSync(path.join(root, "index.html"), "utf8");
  app.use(
    "/assets",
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
  app.use(express.static(root, { index: false, redirect: false }));
  app.get("*", (req, res) => {
    const status = pageStatus(req.path);
    if (status === 404) res.set("X-Robots-Tag", "noindex");
    res
      .status(status)
      .set("Cache-Control", "no-store")
      .type("html")
      .send(template);
  });
}
