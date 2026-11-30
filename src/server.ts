import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { loadConfig, type AppConfig } from "./config.js";
import { logger } from "./logger.js";

/** Start the HTTP server with explicit socket timeouts and graceful signal handling. */
export function startServer(customConfig?: AppConfig): http.Server {
  const config = customConfig ?? loadConfig();
  const app = createApp(config);
  const server = http.createServer(app);

  // Align Node HTTP server timeouts with API request timeout boundaries.
  server.requestTimeout = Math.max(config.timeoutMs + 1_000, 6_000);
  server.headersTimeout = Math.max(config.timeoutMs + 2_000, 7_000);
  server.keepAliveTimeout = 5_000;

  server.listen(config.port, config.host, () => {
    logger.info("CyberAI Secure gateway started", {
      host: config.host,
      port: config.port,
      environment: config.nodeEnv,
      staticRoot: config.staticRoot,
    });
  });

  const shutdown = (signal: NodeJS.Signals): void => {
    logger.info("Received shutdown signal; closing HTTP server", { signal });
    server.close((closeErr) => {
      if (closeErr) {
        logger.error("Error while closing HTTP server", { error: closeErr.message });
        process.exitCode = 1;
      } else {
        logger.info("HTTP server closed cleanly");
      }
    });
  };

  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));

  return server;
}

function isDirectEntrypoint(): boolean {
  const invoked = process.argv[1];
  if (!invoked) {
    return false;
  }
  const current = fileURLToPath(import.meta.url);
  return path.resolve(invoked) === path.resolve(current);
}

if (isDirectEntrypoint()) {
  startServer();
}
