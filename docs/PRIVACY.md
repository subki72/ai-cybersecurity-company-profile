# Privacy & GDPR Compliance Policy

## Scope

This document describes how the CyberAI Secure gateway handles contact inquiries, newsletter subscriptions, structured application logs, and audit trails.

## Data Minimization & PII Protection

1. **Input Sanitization**: Contact names, company names, and inquiry messages are normalized and stripped of control characters and raw HTML angle brackets before storage.
2. **Log Redaction**: Application logs redact credentials, tokens, and email local-parts (`exe***@company.com`) via `src/logger.ts` (`redactSensitiveValue`) before writing JSON lines to stdout/stderr.
3. **Non-PII Public Metrics & Audit Trail**:
   - `GET /api/stats` and `GET /metrics` return aggregate counters only; no email addresses, names, or messages are exposed.
   - `audit_logs` records only the compliance event type (`CONTACT_SUBMITTED`, `NEWSLETTER_SUBSCRIBED`), resource UUID, source IP, timestamp, and GDPR consent state.

## Retention & Capacity Bounds

- In-memory storage enforces configurable bounded capacity (`MAX_INQUIRIES`, default `1000`) with FIFO eviction so memory stays predictable under load.
- Persistent PostgreSQL/SQLite deployments should configure retention cleanup jobs against `migrations/001_init_inquiries.sql`.
