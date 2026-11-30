/**
 * Lightweight Prometheus-compatible telemetry metrics registry.
 * Avoids external runtime overhead while exposing operational counters for scraping.
 */
export interface MetricsSnapshot {
  httpRequestsTotal: number;
  httpErrorsTotal: number;
  contactSubmissionsTotal: number;
  newsletterSubscriptionsTotal: number;
  rateLimitBlocksTotal: number;
  uptimeSeconds: number;
}

/** In-memory thread-safe counter store for HTTP and business-event telemetry. */
export class MetricsRegistry {
  private readonly startedAtMs: number;
  private httpRequestsTotal = 0;
  private httpErrorsTotal = 0;
  private contactSubmissionsTotal = 0;
  private newsletterSubscriptionsTotal = 0;
  private rateLimitBlocksTotal = 0;

  constructor(nowMs: number = Date.now()) {
    this.startedAtMs = nowMs;
  }

  /** Increment total processed HTTP requests and track 5xx errors separately. */
  public recordHttpRequest(statusCode: number): void {
    this.httpRequestsTotal += 1;
    if (statusCode >= 500) {
      this.httpErrorsTotal += 1;
    }
  }

  /** Increment validated contact inquiry submission counter. */
  public recordContactSubmission(): void {
    this.contactSubmissionsTotal += 1;
  }

  /** Increment validated newsletter subscription counter. */
  public recordNewsletterSubscription(): void {
    this.newsletterSubscriptionsTotal += 1;
  }

  /** Increment rate-limiter rejection counter. */
  public recordRateLimitBlock(): void {
    this.rateLimitBlocksTotal += 1;
  }

  /** Return structured snapshot of current application telemetry metrics. */
  public getSnapshot(nowMs: number = Date.now()): MetricsSnapshot {
    const elapsedSeconds = Math.max(0, Math.floor((nowMs - this.startedAtMs) / 1000));
    return {
      httpRequestsTotal: this.httpRequestsTotal,
      httpErrorsTotal: this.httpErrorsTotal,
      contactSubmissionsTotal: this.contactSubmissionsTotal,
      newsletterSubscriptionsTotal: this.newsletterSubscriptionsTotal,
      rateLimitBlocksTotal: this.rateLimitBlocksTotal,
      uptimeSeconds: elapsedSeconds,
    };
  }

  /** Render counters in Prometheus text exposition format (version 0.0.4). */
  public renderPrometheusMetrics(nowMs: number = Date.now()): string {
    const snap = this.getSnapshot(nowMs);
    return [
      "# HELP cyberai_http_requests_total Total HTTP requests handled by gateway",
      "# TYPE cyberai_http_requests_total counter",
      `cyberai_http_requests_total ${snap.httpRequestsTotal}`,
      "# HELP cyberai_http_errors_total Total HTTP 5xx error responses",
      "# TYPE cyberai_http_errors_total counter",
      `cyberai_http_errors_total ${snap.httpErrorsTotal}`,
      "# HELP cyberai_contact_submissions_total Accepted contact inquiries",
      "# TYPE cyberai_contact_submissions_total counter",
      `cyberai_contact_submissions_total ${snap.contactSubmissionsTotal}`,
      "# HELP cyberai_newsletter_subscriptions_total Accepted newsletter subscriptions",
      "# TYPE cyberai_newsletter_subscriptions_total counter",
      `cyberai_newsletter_subscriptions_total ${snap.newsletterSubscriptionsTotal}`,
      "# HELP cyberai_rate_limit_blocks_total Requests rejected by sliding-window limiter",
      "# TYPE cyberai_rate_limit_blocks_total counter",
      `cyberai_rate_limit_blocks_total ${snap.rateLimitBlocksTotal}`,
      "# HELP cyberai_uptime_seconds Gateway process uptime in seconds",
      "# TYPE cyberai_uptime_seconds gauge",
      `cyberai_uptime_seconds ${snap.uptimeSeconds}`,
      "",
    ].join("\n");
  }
}
