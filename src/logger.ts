/** Severity levels supported by the structured JSON logger. */
export type LogLevel = "debug" | "info" | "warn" | "error";

/** Structured log metadata attached to a JSON log line. */
export type LogContext = Record<string, unknown>;

const LOG_PRIORITY: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const SENSITIVE_KEY_PATTERN = /(password|secret|token|authorization|cookie|api[-_]?key)/i;
const EMAIL_VALUE_PATTERN = /^([^@\s]{1,3})[^@\s]*(@[^@\s]+)$/;

/** Options for configuring a structured logger instance. */
export interface LoggerOptions {
  level?: LogLevel;
  service?: string;
  silent?: boolean;
  writer?: (level: LogLevel, line: string) => void;
}

/** Public structured logger contract supporting leveled logging. */
export interface StructuredLogger {
  debug(message: string, context?: LogContext): void;
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  error(message: string, context?: LogContext): void;
}

/** Mask email addresses and secrets before emitting structured logs to stdout/stderr. */
export function redactSensitiveValue(key: string, value: unknown): unknown {
  if (SENSITIVE_KEY_PATTERN.test(key)) {
    return "[REDACTED]";
  }
  if (typeof value === "string") {
    if (key.toLowerCase().includes("email")) {
      return value.replace(EMAIL_VALUE_PATTERN, "$1***$2");
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveValue(key, item));
  }
  if (value !== null && typeof value === "object") {
    return sanitizeLogContext(value as LogContext);
  }
  return value;
}

/** Recursively sanitize a metadata dictionary to avoid leaking PII or credentials. */
export function sanitizeLogContext(context?: LogContext): LogContext | undefined {
  if (!context) {
    return undefined;
  }
  const sanitized: LogContext = {};
  for (const [key, rawValue] of Object.entries(context)) {
    sanitized[key] = redactSensitiveValue(key, rawValue);
  }
  return sanitized;
}

function defaultStreamWriter(level: LogLevel, line: string): void {
  if (level === "error" || level === "warn") {
    process.stderr.write(`${line}\n`);
    return;
  }
  process.stdout.write(`${line}\n`);
}

/** Create a leveled JSON logger with PII/secret redaction and configurable threshold. */
export function createLogger(options: LoggerOptions = {}): StructuredLogger {
  const threshold = LOG_PRIORITY[options.level ?? "info"];
  const service = options.service ?? "cyberai-secure-profile";
  const writer = options.writer ?? defaultStreamWriter;
  const silent = options.silent ?? process.env.NODE_ENV === "test";

  const emit = (level: LogLevel, message: string, context?: LogContext): void => {
    if (silent || LOG_PRIORITY[level] < threshold) {
      return;
    }
    const payload: Record<string, unknown> = {
      timestamp: new Date().toISOString(),
      level,
      service,
      message,
    };
    const safeContext = sanitizeLogContext(context);
    if (safeContext && Object.keys(safeContext).length > 0) {
      payload.context = safeContext;
    }
    writer(level, JSON.stringify(payload));
  };

  return {
    debug: (message: string, context?: LogContext) => emit("debug", message, context),
    info: (message: string, context?: LogContext) => emit("info", message, context),
    warn: (message: string, context?: LogContext) => emit("warn", message, context),
    error: (message: string, context?: LogContext) => emit("error", message, context),
  };
}

/** Shared application logger instance. */
export const logger: StructuredLogger = createLogger({
  level: (process.env.LOG_LEVEL as LogLevel | undefined) ?? "info",
});
