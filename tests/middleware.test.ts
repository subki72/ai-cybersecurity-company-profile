import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";
import { createLogger, redactSensitiveValue } from "../src/logger.js";
import { MetricsRegistry } from "../src/metrics.js";
import {
  createCorsMiddleware,
  createRateLimiter,
  createRequestTimeoutMiddleware,
  createSecurityHeadersMiddleware,
  globalErrorHandler,
} from "../src/middleware.js";

describe("config, logger, and security middleware", () => {
  it("should parse valid environment overrides and reject invalid port config", () => {
    const valid = loadConfig({
      PORT: "8080",
      RATE_LIMIT_MAX: "120",
      CORS_ORIGIN: "https://a.com, https://b.com",
    });
    expect(valid.port).toBe(8080);
    expect(valid.rateLimitMax).toBe(120);
    expect(valid.corsOrigins).toEqual(["https://a.com", "https://b.com"]);

    expect(() => loadConfig({ PORT: "99999" })).toThrow(/Invalid application configuration/);
  });

  it("should redact sensitive keys and mask emails in structured JSON logs", () => {
    const captured: string[] = [];
    const testLogger = createLogger({
      level: "info",
      silent: false,
      writer: (_lvl, line) => captured.push(line),
    });

    testLogger.info("Audit event", {
      email: "executive@company.com",
      apiKey: "dummy-mock-test-token",
    });

    expect(captured).toHaveLength(1);
    const parsed = JSON.parse(captured[0]);
    expect(parsed.level).toBe("info");
    expect(parsed.context.apiKey).toBe("[REDACTED]");
    expect(parsed.context.email).toBe("exe***@company.com");
    expect(redactSensitiveValue("password", "dummy-value")).toBe("[REDACTED]");
  });

  it("should enforce allowlisted CORS origins and omit headers for unknown origins", async () => {
    const app = express();
    app.use(...createSecurityHeadersMiddleware());
    app.use(createCorsMiddleware(["https://cyberai.example.com"]));
    app.get("/ping", (_req, res) => res.json({ ok: true }));

    const allowed = await request(app).get("/ping").set("Origin", "https://cyberai.example.com");
    expect(allowed.status).toBe(200);
    expect(allowed.headers["access-control-allow-origin"]).toBe("https://cyberai.example.com");
    expect(allowed.headers["permissions-policy"]).toContain("camera=()");

    const blocked = await request(app).get("/ping").set("Origin", "https://evil.example.net");
    expect(blocked.status).toBe(200);
    expect(blocked.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("should block excessive bursts with 429 and record rate-limit telemetry", async () => {
    const metrics = new MetricsRegistry();
    const app = express();
    app.use(createRateLimiter({ windowMs: 60_000, maxRequests: 2, metrics }));
    app.get("/limited", (_req, res) => res.json({ ok: true }));

    const r1 = await request(app).get("/limited");
    const r2 = await request(app).get("/limited");
    const r3 = await request(app).get("/limited");

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    expect(r3.headers["retry-after"]).toBeDefined();
    expect(metrics.getSnapshot().rateLimitBlocksTotal).toBe(1);
  });

  it("should enforce request timeout threshold and mask internal exceptions", async () => {
    const app = express();
    app.use(createRequestTimeoutMiddleware(30));
    app.get("/slow", (_req, res) => {
      setTimeout(() => {
        if (!res.headersSent) {
          res.json({ ok: true });
        }
      }, 120);
    });
    app.get("/boom", () => {
      throw new Error("Sensitive internal database detail");
    });
    app.use(
      (err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
        globalErrorHandler(err, req, res, next);
      },
    );

    const slowRes = await request(app).get("/slow");
    expect(slowRes.status).toBe(503);
    expect(slowRes.body.error).toContain("timed out");

    const boomRes = await request(app).get("/boom");
    expect(boomRes.status).toBe(500);
    expect(boomRes.body.error).toBe("Internal server error");
    expect(JSON.stringify(boomRes.body)).not.toContain("Sensitive internal database detail");
  });
});
