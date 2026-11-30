import fs from "node:fs";
import path from "node:path";
import express from "express";
import { loadConfig, type AppConfig } from "./config.js";
import { logger } from "./logger.js";
import { MetricsRegistry } from "./metrics.js";
import {
  createCorsMiddleware,
  createRateLimiter,
  createRequestLoggerMiddleware,
  createRequestTimeoutMiddleware,
  createSecurityHeadersMiddleware,
  globalErrorHandler,
  notFoundHandler,
} from "./middleware.js";
import { InquiryStore } from "./storage.js";
import { validateContactPayload, validateNewsletterPayload } from "./validation.js";

/** Explicit allowlist of public root static files served by the gateway. */
export const PUBLIC_STATIC_ALLOWLIST: Readonly<Record<string, string>> = {
  "/": "index.html",
  "/index.html": "index.html",
  "/side.html": "side.html",
  "/contact.html": "contact.html",
  "/style.css": "style.css",
  "/side.css": "side.css",
  "/contact.css": "contact.css",
  "/script.js": "script.js",
  "/contact.js": "contact.js",
};

/** Optional dependency overrides for deterministic unit and Supertest integration testing. */
export interface CreateAppOptions extends Partial<AppConfig> {
  store?: InquiryStore;
  metrics?: MetricsRegistry;
}

function getClientIp(req: express.Request): string {
  return (req.ip || req.socket.remoteAddress || "unknown").replace(/^::ffff:/, "");
}

function registerHealthRoutes(
  app: express.Express,
  config: AppConfig,
  metrics: MetricsRegistry,
): void {
  const handleHealth: express.RequestHandler = (_req, res) => {
    const snapshot = metrics.getSnapshot();
    res.status(200).json({
      status: "ok",
      service: "cyberai-secure-profile",
      version: "1.0.0",
      environment: config.nodeEnv,
      uptimeSeconds: snapshot.uptimeSeconds,
    });
  };

  app.get("/health", handleHealth);
  app.get("/api/health", handleHealth);
  app.get("/metrics", (_req, res) => {
    res
      .status(200)
      .type("text/plain; version=0.0.4; charset=utf-8")
      .send(metrics.renderPrometheusMetrics());
  });
}

function registerApiRoutes(
  app: express.Express,
  store: InquiryStore,
  metrics: MetricsRegistry,
): void {
  app.get("/api/stats", (_req, res) => {
    res.status(200).json({ status: "ok", data: store.getStats() });
  });

  app.post("/api/contact", (req, res) => {
    const validation = validateContactPayload(req.body);
    if (!validation.ok) {
      logger.warn("Contact inquiry validation failed", { fields: Object.keys(validation.errors) });
      res.status(400).json({ error: "Validation failed", details: validation.errors });
      return;
    }

    const record = store.addContact(validation.data, getClientIp(req));
    metrics.recordContactSubmission();
    res.status(201).json({
      status: "accepted",
      inquiryId: record.id,
      message: "Your message has been securely received. Our team will respond shortly.",
    });
  });

  app.post("/api/newsletter", (req, res) => {
    const validation = validateNewsletterPayload(req.body);
    if (!validation.ok) {
      logger.warn("Newsletter validation failed", { fields: Object.keys(validation.errors) });
      res.status(400).json({ error: "Validation failed", details: validation.errors });
      return;
    }

    const { record, created } = store.addNewsletterSubscriber(
      validation.data.email,
      getClientIp(req),
    );
    if (created) {
      metrics.recordNewsletterSubscription();
    }

    const statusCode = created ? 201 : 200;
    res.status(statusCode).json({
      status: created ? "subscribed" : "already_subscribed",
      subscriberId: record.id,
      message: created
        ? "Subscribed to CyberAI Secure threat intelligence updates."
        : "This email is already subscribed to CyberAI Secure updates.",
    });
  });
}

function registerStaticAllowlistRoutes(app: express.Express, staticRoot: string): void {
  const resolvedRoot = path.resolve(staticRoot);

  for (const [routePath, fileName] of Object.entries(PUBLIC_STATIC_ALLOWLIST)) {
    const targetFile = path.resolve(resolvedRoot, fileName);
    app.get(routePath, (_req, res, next) => {
      if (!fs.existsSync(targetFile)) {
        res.status(404).type("text/plain").send("Static resource unavailable");
        return;
      }
      res.sendFile(targetFile, (err) => {
        if (err) {
          next(err);
        }
      });
    });
  }

  const assetsDir = path.resolve(resolvedRoot, "assets");
  app.use(
    "/assets",
    express.static(assetsDir, {
      dotfiles: "ignore",
      index: false,
      fallthrough: true,
      maxAge: "1d",
    }),
  );
  app.use("/assets", (_req, res) => {
    res.status(404).json({ error: "Asset not found" });
  });
}

/**
 * Construct and configure the hardened Express application without binding a TCP socket.
 */
export function createApp(options: CreateAppOptions = {}): express.Express {
  const baseConfig = loadConfig();
  const config: AppConfig = {
    ...baseConfig,
    ...options,
    corsOrigins: options.corsOrigins ?? baseConfig.corsOrigins,
    staticRoot: options.staticRoot ? path.resolve(options.staticRoot) : baseConfig.staticRoot,
  };

  const store =
    options.store ??
    new InquiryStore({
      maxCapacity: config.maxInquiries,
      cacheTtlMs: config.cacheTtlMs,
    });
  const metrics = options.metrics ?? new MetricsRegistry();

  const app = express();
  app.disable("x-powered-by");

  app.use(...createSecurityHeadersMiddleware());
  app.use(createCorsMiddleware(config.corsOrigins));
  app.use(createRequestLoggerMiddleware(metrics));
  app.use(createRequestTimeoutMiddleware(config.timeoutMs));
  app.use(express.json({ limit: "32kb" }));

  const apiLimiter = createRateLimiter({
    windowMs: config.rateLimitWindowMs,
    maxRequests: config.rateLimitMax,
    metrics,
  });
  app.use("/api", apiLimiter);

  registerHealthRoutes(app, config, metrics);
  registerApiRoutes(app, store, metrics);
  registerStaticAllowlistRoutes(app, config.staticRoot);

  app.use(notFoundHandler);
  app.use(
    (err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
      globalErrorHandler(err, req, res, next);
    },
  );

  return app;
}
