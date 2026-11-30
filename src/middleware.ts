import { randomUUID } from "node:crypto";
import cors from "cors";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import helmet from "helmet";
import { logger } from "./logger.js";
import type { MetricsRegistry } from "./metrics.js";

/** Configuration options for the sliding-window IP rate limiter. */
export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  metrics?: MetricsRegistry;
}

interface RateBucket {
  timestamps: number[];
}

const MAX_TRACKED_CLIENTS = 2_000;

/**
 * Create strict security headers middleware powered by Helmet with CSP,
 * HSTS, frameguard deny, referrer policy, and explicit Permissions-Policy.
 */
export function createSecurityHeadersMiddleware(): RequestHandler[] {
  const helmetMiddleware = helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
    frameguard: { action: "deny" },
    hsts: { maxAge: 31_536_000, includeSubDomains: true },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  });

  const permissionsPolicyMiddleware: RequestHandler = (_req, res, next) => {
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  };

  return [helmetMiddleware, permissionsPolicyMiddleware];
}

/**
 * Create an allowlisted CORS middleware. Requests without an Origin header
 * (same-origin navigation, curl, health checks) remain allowed, while unknown
 * cross-origin browsers do not receive Access-Control-Allow-Origin headers.
 */
export function createCorsMiddleware(allowedOrigins: string[]): RequestHandler {
  const allowSet = new Set(allowedOrigins);
  const allowAll = allowSet.has("*");

  return cors({
    origin: (origin, callback) => {
      if (!origin || allowAll || allowSet.has(origin)) {
        callback(null, true);
        return;
      }
      logger.warn("Blocked cross-origin request from disallowed origin", { origin });
      callback(null, false);
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "X-Request-Id"],
    maxAge: 600,
  });
}

function resolveClientIp(req: Request): string {
  const direct = req.ip || req.socket.remoteAddress || "unknown";
  return direct.replace(/^::ffff:/, "");
}

/**
 * Create a bounded sliding-window rate limiter protecting API endpoints from abuse.
 */
export function createRateLimiter(options: RateLimiterOptions): RequestHandler {
  const buckets = new Map<string, RateBucket>();
  const { windowMs, maxRequests, metrics } = options;

  const pruneStaleBuckets = (cutoffMs: number): void => {
    for (const [ip, bucket] of buckets.entries()) {
      const fresh = bucket.timestamps.filter((ts) => ts > cutoffMs);
      if (fresh.length === 0) {
        buckets.delete(ip);
      } else {
        bucket.timestamps = fresh;
      }
    }
  };

  return (req, res, next) => {
    const now = Date.now();
    const cutoff = now - windowMs;
    if (buckets.size > MAX_TRACKED_CLIENTS) {
      pruneStaleBuckets(cutoff);
    }

    const clientIp = resolveClientIp(req);
    const existing = buckets.get(clientIp) ?? { timestamps: [] };
    existing.timestamps = existing.timestamps.filter((ts) => ts > cutoff);

    if (existing.timestamps.length >= maxRequests) {
      const oldestMs = existing.timestamps[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldestMs + windowMs - now) / 1000));
      res.setHeader("RateLimit-Limit", String(maxRequests));
      res.setHeader("RateLimit-Remaining", "0");
      res.setHeader("Retry-After", String(retryAfterSeconds));
      metrics?.recordRateLimitBlock();
      logger.warn("API rate limit exceeded", { clientIp, path: req.path, retryAfterSeconds });
      res.status(429).json({
        error: "Too many requests. Please try again shortly.",
        retryAfterSeconds,
      });
      return;
    }

    existing.timestamps.push(now);
    buckets.set(clientIp, existing);
    res.setHeader("RateLimit-Limit", String(maxRequests));
    res.setHeader(
      "RateLimit-Remaining",
      String(Math.max(0, maxRequests - existing.timestamps.length)),
    );
    next();
  };
}

/**
 * Enforce an explicit request execution timeout so stalled handlers cannot exhaust sockets.
 */
export function createRequestTimeoutMiddleware(timeoutMs: number): RequestHandler {
  return (req, res, next) => {
    let finished = false;
    const timer = setTimeout(() => {
      if (finished || res.headersSent) {
        return;
      }
      finished = true;
      logger.warn("Request exceeded timeout threshold", {
        method: req.method,
        path: req.originalUrl,
        timeoutMs,
      });
      res.status(503).json({ error: "Service request timed out" });
    }, timeoutMs);
    timer.unref();

    const cleanup = (): void => {
      finished = true;
      clearTimeout(timer);
    };
    res.on("finish", cleanup);
    res.on("close", cleanup);
    next();
  };
}

/**
 * Attach correlation request IDs, record telemetry counters, and emit structured access logs.
 */
export function createRequestLoggerMiddleware(metrics: MetricsRegistry): RequestHandler {
  return (req, res, next) => {
    const startedAt = Date.now();
    const requestId = req.header("x-request-id")?.trim() || randomUUID();
    res.locals.requestId = requestId;
    res.setHeader("X-Request-Id", requestId);

    res.on("finish", () => {
      const durationMs = Date.now() - startedAt;
      metrics.recordHttpRequest(res.statusCode);
      logger.info("HTTP request completed", {
        requestId,
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
        durationMs,
      });
    });

    next();
  };
}

/** Handle unmatched routes safely without leaking filesystem paths. */
export function notFoundHandler(req: Request, res: Response): void {
  if (req.path.startsWith("/api/")) {
    res.status(404).json({ error: "API endpoint not found" });
    return;
  }
  res.status(404).type("text/plain").send("Not Found");
}

function isJsonSyntaxError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) {
    return false;
  }
  const maybeRecord = err as { type?: unknown; status?: unknown };
  return maybeRecord.type === "entity.parse.failed" || maybeRecord.status === 400;
}

/**
 * Centralized Express error boundary. Returns safe, masked JSON responses externally
 * while logging diagnostic details internally.
 */
export function globalErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = typeof res.locals.requestId === "string" ? res.locals.requestId : "unknown";
  if (isJsonSyntaxError(err)) {
    logger.warn("Malformed JSON request body rejected", { requestId, path: req.originalUrl });
    res.status(400).json({ error: "Malformed JSON request payload", requestId });
    return;
  }

  const errorMessage = err instanceof Error ? err.message : "Unknown error";
  logger.error("Unhandled Express middleware error", {
    requestId,
    method: req.method,
    path: req.originalUrl,
    errorMessage,
  });

  if (!res.headersSent) {
    res.status(500).json({ error: "Internal server error", requestId });
  }
}
