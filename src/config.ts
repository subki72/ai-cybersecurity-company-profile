import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const DEFAULT_PORT = 3000;
const DEFAULT_RATE_LIMIT_MAX = 60;
const DEFAULT_RATE_LIMIT_WINDOW_MS = 60_000;
const DEFAULT_REQUEST_TIMEOUT_MS = 5_000;
const DEFAULT_MAX_INQUIRIES = 1_000;
const DEFAULT_CACHE_TTL_MS = 10_000;

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(0).max(65535).default(DEFAULT_PORT),
  HOST: z.string().trim().min(1).default("0.0.0.0"),
  CORS_ORIGIN: z.string().trim().default("http://localhost:3000"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(10_000).default(DEFAULT_RATE_LIMIT_MAX),
  RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .min(100)
    .max(3_600_000)
    .default(DEFAULT_RATE_LIMIT_WINDOW_MS),
  REQUEST_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(100)
    .max(60_000)
    .default(DEFAULT_REQUEST_TIMEOUT_MS),
  MAX_INQUIRIES: z.coerce.number().int().min(10).max(100_000).default(DEFAULT_MAX_INQUIRIES),
  CACHE_TTL_MS: z.coerce.number().int().min(100).max(300_000).default(DEFAULT_CACHE_TTL_MS),
  STATIC_ROOT: z.string().trim().optional(),
});

/** Validated runtime configuration for the CyberAI Secure web gateway and API. */
export interface AppConfig {
  nodeEnv: "development" | "test" | "production";
  port: number;
  host: string;
  corsOrigins: string[];
  logLevel: "debug" | "info" | "warn" | "error";
  rateLimitMax: number;
  rateLimitWindowMs: number;
  timeoutMs: number;
  maxInquiries: number;
  cacheTtlMs: number;
  staticRoot: string;
}

/** Resolve repository root containing index.html and static assets regardless of compiled dist/ depth. */
export function getDefaultStaticRoot(): string {
  const currentFile = fileURLToPath(import.meta.url);
  return path.resolve(path.dirname(currentFile), "..");
}

/** Parse comma-separated CORS origins cleanly without accepting blank entries. */
export function parseCorsOrigins(rawOrigins: string): string[] {
  return rawOrigins
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

/** Validate environment variables with Zod and return an immutable runtime AppConfig. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid application configuration: ${details}`);
  }

  const data = parsed.data;
  const staticRoot = data.STATIC_ROOT ? path.resolve(data.STATIC_ROOT) : getDefaultStaticRoot();

  return {
    nodeEnv: data.NODE_ENV,
    port: data.PORT,
    host: data.HOST,
    corsOrigins: parseCorsOrigins(data.CORS_ORIGIN),
    logLevel: data.LOG_LEVEL,
    rateLimitMax: data.RATE_LIMIT_MAX,
    rateLimitWindowMs: data.RATE_LIMIT_WINDOW_MS,
    timeoutMs: data.REQUEST_TIMEOUT_MS,
    maxInquiries: data.MAX_INQUIRIES,
    cacheTtlMs: data.CACHE_TTL_MS,
    staticRoot,
  };
}
