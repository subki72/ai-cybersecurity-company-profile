import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

describe("Static allowlist serving and security header boundaries", () => {
  it("should serve allowlisted HTML pages, stylesheets, scripts, and brand assets with security headers", async () => {
    const app = createApp({ nodeEnv: "test" });

    const home = await request(app).get("/");
    expect(home.status).toBe(200);
    expect(home.headers["content-type"]).toContain("text/html");
    expect(home.headers["content-security-policy"]).toContain("script-src 'self'");
    expect(home.headers["x-frame-options"]).toBe("DENY");
    expect(home.headers["x-content-type-options"]).toBe("nosniff");
    expect(home.headers["strict-transport-security"]).toContain("max-age=");
    expect(home.headers["x-powered-by"]).toBeUndefined();
    expect(home.text).toContain("CYBERSECURITY FOR AI");

    const about = await request(app).get("/side.html");
    const contact = await request(app).get("/contact.html");
    const style = await request(app).get("/style.css");
    const script = await request(app).get("/script.js");
    const logo = await request(app).get("/assets/Logo.png");

    expect(about.status).toBe(200);
    expect(contact.status).toBe(200);
    expect(style.status).toBe(200);
    expect(script.status).toBe(200);
    expect(logo.status).toBe(200);
    expect(logo.headers["content-type"]).toContain("image/png");
  });

  it("should block direct HTTP access to server source, manifests, dotfiles, and traversal paths", async () => {
    const app = createApp({ nodeEnv: "test" });

    const blockedPaths = [
      "/.env",
      "/.env.example",
      "/package.json",
      "/package-lock.json",
      "/tsconfig.json",
      "/src/config.ts",
      "/migrations/001_init_inquiries.sql",
      "/.git/config",
      "/assets/../package.json",
      "/assets/.hidden",
      "/assets/does-not-exist.png",
    ];

    for (const target of blockedPaths) {
      const res = await request(app).get(target);
      expect(res.status, `Expected ${target} to return 404`).toBe(404);
    }
  });
});
