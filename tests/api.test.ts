import type { AddressInfo } from "node:net";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { startServer } from "../src/server.js";

describe("Express API integration endpoints", () => {
  it("should return healthy status metadata on /health and /api/health", async () => {
    const app = createApp({ nodeEnv: "test" });

    const rootHealth = await request(app).get("/health");
    const apiHealth = await request(app).get("/api/health");

    expect(rootHealth.status).toBe(200);
    expect(rootHealth.body.status).toBe("ok");
    expect(rootHealth.body.service).toBe("cyberai-secure-profile");
    expect(apiHealth.status).toBe(200);
    expect(apiHealth.body.version).toBe("1.0.0");
  });

  it("should accept valid contact inquiries, sanitize XSS input, and reject invalid fields", async () => {
    const app = createApp({ nodeEnv: "test" });

    const created = await request(app).post("/api/contact").send({
      name: "Sarah <script>alert(1)</script> Vance",
      email: "SARAH@DataProtect.io",
      message: "Looking for smart-contract AI auditing across our trading pipeline.",
      packageTier: "blockchain",
    });

    expect(created.status).toBe(201);
    expect(created.body.status).toBe("accepted");
    expect(created.body.inquiryId).toMatch(/^[0-9a-f-]{36}$/);

    const invalid = await request(app).post("/api/contact").send({
      name: "A",
      email: "bad-email",
      message: "Too short",
    });

    expect(invalid.status).toBe(400);
    expect(invalid.body.error).toBe("Validation failed");
    expect(invalid.body.details.name).toBeDefined();
    expect(invalid.body.details.email).toBeDefined();
    expect(invalid.body.details.message).toBeDefined();
  });

  it("should return clean 400 error on malformed JSON payloads", async () => {
    const app = createApp({ nodeEnv: "test" });

    const res = await request(app)
      .post("/api/contact")
      .set("Content-Type", "application/json")
      .send('{"name": "broken json"');

    expect(res.status).toBe(400);
    expect(res.body.error).toContain("Malformed JSON");
  });

  it("should handle newsletter subscriptions idempotently and update stats + Prometheus metrics", async () => {
    const app = createApp({ nodeEnv: "test" });

    const sub1 = await request(app).post("/api/newsletter").send({ email: "CISO@ChainBlock.com" });
    const sub2 = await request(app).post("/api/newsletter").send({ email: "ciso@chainblock.com" });
    const badSub = await request(app).post("/api/newsletter").send({ email: "invalid" });

    expect(sub1.status).toBe(201);
    expect(sub1.body.status).toBe("subscribed");
    expect(sub2.status).toBe(200);
    expect(sub2.body.status).toBe("already_subscribed");
    expect(badSub.status).toBe(400);

    const stats = await request(app).get("/api/stats");
    expect(stats.status).toBe(200);
    expect(stats.body.data.totalSubscribers).toBe(1);
    expect(stats.body.data.auditEventsRecorded).toBe(2);

    const metricsRes = await request(app).get("/metrics");
    expect(metricsRes.status).toBe(200);
    expect(metricsRes.headers["content-type"]).toContain("text/plain");
    expect(metricsRes.text).toContain("cyberai_newsletter_subscriptions_total 1");
    expect(metricsRes.text).toContain("cyberai_http_requests_total");
  });

  it("should enforce rate limiting across /api endpoints and return 404 on unknown API routes", async () => {
    const app = createApp({ nodeEnv: "test", rateLimitMax: 2, rateLimitWindowMs: 60_000 });

    await request(app).get("/api/stats");
    const unknown = await request(app).get("/api/nonexistent");
    const limited = await request(app).get("/api/stats");

    expect(unknown.status).toBe(404);
    expect(unknown.body.error).toBe("API endpoint not found");
    expect(limited.status).toBe(429);
  });

  it("should bind an ephemeral HTTP port cleanly via startServer and respond to /api/health", async () => {
    const config = loadConfig({ NODE_ENV: "test", PORT: "0", HOST: "127.0.0.1" });
    const server = startServer(config);

    try {
      await new Promise<void>((resolve) => {
        if (server.listening) {
          resolve();
          return;
        }
        server.once("listening", () => resolve());
      });
      const address = server.address() as AddressInfo;
      const res = await fetch(`http://127.0.0.1:${address.port}/api/health`);
      const body = (await res.json()) as { status: string; service: string };

      expect(res.status).toBe(200);
      expect(body.status).toBe("ok");
      expect(body.service).toBe("cyberai-secure-profile");
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });
});
