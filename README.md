# CyberAI Secure — Company Profile & Hardened Web Gateway

[![CI Pipeline](https://github.com/subki72/ai-cybersecurity-company-profile/actions/workflows/ci.yml/badge.svg)](https://github.com/subki72/ai-cybersecurity-company-profile/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933.svg)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6.svg)](tsconfig.json)

A Dark Glassmorphism company profile web application for **CyberAI Secure** — an AI cybersecurity and blockchain integrity firm — backed by a production TypeScript + Express security gateway, Zod schema validation, structured observability, and Vitest verification.

---

## Architecture & Key Capabilities

- **Dark Glassmorphism Web Frontend** (`index.html`, `side.html`, `contact.html`, `style.css`, `side.css`, `contact.css`):
  - Responsive multi-page layout (Home, About/Services/Team, Contact) preserving offline `file://` usability alongside live API integration.
  - Hardened `script.js` and `contact.js` with null-guarded mobile navigation (`aria-expanded`), safe smooth anchor scrolling, strict email regex checks, trimmed input validation, and XSS-safe `textContent` feedback.
- **Hardened Express + TypeScript Gateway** (`src/`):
  - **Allowlisted Static Serving** (`src/app.ts`): Serves only approved public HTML, CSS, JS, and `/assets/*` files — preventing exposure of `.env`, `package.json`, `src/`, `migrations/`, or `.git/`.
  - **Security Middleware** (`src/middleware.ts`): Helmet strict CSP (`script-src 'self'`), HSTS, `X-Frame-Options: DENY`, `Permissions-Policy`, allowlisted CORS, sliding-window rate limiter (`429`), request timeout protection (`503`), and masked `500` error boundary.
  - **Input Validation & Storage** (`src/validation.ts`, `src/storage.ts`, `migrations/001_init_inquiries.sql`): Zod schemas, HTML angle-bracket sanitization, bounded FIFO capacity, cached statistics, and non-PII GDPR compliance audit logs.
  - **Observability** (`src/logger.ts`, `src/metrics.ts`): JSON leveled logging with automated secret/email redaction, `X-Request-Id` correlation, `/health` probes, and `/metrics` Prometheus exposition.

---

## Project Structure

```text
ai-cybersecurity-company-profile/
├── index.html                          # Homepage (Hero, Metrics, Services, Pricing, Testimonials, FAQ, CTA)
├── side.html                           # About Us, Core Services, Team Profiles, Service Details
├── contact.html                        # Contact inquiry page
├── style.css / side.css / contact.css  # Dark Glassmorphism design system stylesheets
├── script.js / contact.js              # Browser navigation, safe smooth scroll, newsletter & form handlers
├── assets/                             # Brand logo, hero office imagery, and leadership portraits
├── src/
│   ├── config.ts                       # Zod-validated runtime configuration
│   ├── logger.ts                       # Structured JSON logger with PII/secret redaction
│   ├── metrics.ts                      # Prometheus-compatible metrics registry
│   ├── validation.ts                   # Contact & newsletter Zod schemas + text sanitization
│   ├── storage.ts                      # Bounded InquiryStore with stats caching & GDPR audit logs
│   ├── middleware.ts                   # Helmet CSP, CORS, rate limiter, timeouts, error handler
│   ├── app.ts                          # Express app factory & allowlisted static/API routes
│   └── server.ts                       # HTTP server entrypoint with graceful SIGTERM/SIGINT shutdown
├── migrations/
│   └── 001_init_inquiries.sql          # Relational DDL for inquiries, subscribers, and audit_logs
├── tests/                              # 6 offline Vitest unit, API, client-DOM, and security boundary suites
├── docs/
│   ├── PRIVACY.md                      # GDPR & PII redaction policy
│   ├── runbook.md                      # Operational runbook & incident playbooks
│   └── adr/001-express-static-security-gateway.md
├── Dockerfile                          # Multi-stage non-root Node 22 Alpine container
├── docker-compose.yml                  # Hardened read-only container orchestration
├── Makefile                            # One-command lint, typecheck, test, build, and Docker runner
└── .github/workflows/                  # CI (ESLint, Prettier, tsc, Vitest, Semgrep, Trivy) & Release
```

---

## Quickstart

### Prerequisites

- Node.js `>= 20` (CI targets Node `22`) and npm `>= 10`
- Optional: Docker & Docker Compose for containerized deployment

### Local Development

1. **Clone the repository and configure environment**
   ```bash
   git clone https://github.com/subki72/ai-cybersecurity-company-profile.git
   cd ai-cybersecurity-company-profile
   cp .env.example .env
   ```

2. **Install locked dependencies**
   ```bash
   npm ci
   ```

3. **Run full verification suite (lint, format, typecheck, tests, build)**
   ```bash
   make verify
   ```

4. **Start the production gateway**
   ```bash
   make start
   # Server listens on http://localhost:3000
   ```

### Docker Deployment

```bash
docker compose up --build
```

Check health and Prometheus telemetry:

```bash
curl http://localhost:3000/api/health
curl http://localhost:3000/metrics
```

---

## API Reference

| Method | Endpoint | Description | Success Response |
|---|---|---|---|
| `GET` | `/health`, `/api/health` | Service liveness & uptime metadata | `200 OK` JSON |
| `GET` | `/metrics` | Prometheus text counters (`0.0.4`) | `200 OK` `text/plain` |
| `GET` | `/api/stats` | Cached aggregate inquiry/subscriber counts (no PII) | `200 OK` JSON |
| `POST` | `/api/contact` | Validate, sanitize, and store a contact inquiry | `201 Created` JSON |
| `POST` | `/api/newsletter` | Idempotent newsletter email subscription | `201 Created` / `200 OK` |

### Example Request (`POST /api/contact`)

```bash
curl -X POST http://localhost:3000/api/contact \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Jane Smith",
    "email": "jane.smith@company.com",
    "packageTier": "blockchain",
    "message": "Requesting a technical security audit for our inference pipeline."
  }'
```

---

## Environment Variables

See [`.env.example`](.env.example) for defaults:

| Variable | Default | Description |
|---|---|---|
| `NODE_ENV` | `development` | Runtime mode (`development`, `test`, `production`) |
| `PORT` | `3000` | HTTP listen port |
| `HOST` | `0.0.0.0` | Network bind interface |
| `CORS_ORIGIN` | `http://localhost:3000` | Comma-separated allowlisted CORS origins |
| `LOG_LEVEL` | `info` | Minimum structured log level (`debug`, `info`, `warn`, `error`) |
| `RATE_LIMIT_MAX` | `60` | Maximum `/api/*` requests per window per IP |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Sliding-window duration in milliseconds |
| `REQUEST_TIMEOUT_MS` | `5000` | Request execution timeout threshold in milliseconds |

---

## Testing & Quality Gates

All test suites run 100% offline with zero live sockets or external API dependencies:

```bash
npm run lint          # ESLint strict rules (no console, no var, clean TS/JS)
npm run format:check  # Prettier formatting check
npm run typecheck     # Strict TypeScript check across src/ and tests/
npm test              # Vitest unit, API Supertest, security boundary & client DOM suites
npm run build         # Compile production JS bundle to dist/
```

---

## Documentation & Governance

- [Operations Runbook](docs/runbook.md)
- [Privacy & GDPR Policy](docs/PRIVACY.md)
- [ADR 001: Express Static Security Gateway](docs/adr/001-express-static-security-gateway.md)
- [Security Policy](SECURITY.md)
- [Contributing Guide](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)
- [MIT License](LICENSE)
