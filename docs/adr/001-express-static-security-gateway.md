# ADR 001: Express Static Security Gateway and Allowlisted API Architecture

- **Status**: Accepted
- **Date**: 2026-11-30
- **Authors**: subki72

## Context

The original repository served three static HTML pages (`index.html`, `side.html`, `contact.html`), Dark Glassmorphism CSS, and two small JavaScript files (`script.js`, `contact.js`) directly from the filesystem. While clean visually, the project lacked server-side validation, HTTP security headers (CSP, HSTS, X-Frame-Options), abuse rate limiting, observability (`/health`, `/metrics`, structured logs), and automated test coverage, and had client-side DOM/selector bugs (`querySelector("#")`, missing `toggleMenu()` on `contact.html`, un-trimmed contact inputs).

## Decision

1. **Preserve Root Static Pages & `file://` Compatibility**: Keep `index.html`, `side.html`, `contact.html`, CSS themes, and `assets/` at repository root so opening pages directly via `file://` continues working seamlessly without requiring a bundler step.
2. **Introduce a Modular TypeScript + Express Security Gateway (`src/`)**:
   - Serve static root files strictly through an explicit route allowlist (`PUBLIC_STATIC_ALLOWLIST`) plus `/assets` (`dotfiles: "ignore"`), never mounting `express.static('.')` over repository root.
   - Add Zod-validated `POST /api/contact` and `POST /api/newsletter` endpoints backed by bounded storage (`InquiryStore`) and SQL schema migration (`migrations/001_init_inquiries.sql`).
   - Enforce Helmet CSP (`script-src 'self'`), allowlisted CORS, sliding-window rate limiting, explicit request timeouts (`timeoutMs`), structured JSON logging with PII redaction, Prometheus metrics (`/metrics`), and masked `500` error boundaries.
3. **Remove Inline Event Handlers**: Replace inline `onclick="toggleMenu()"` attributes with unobtrusive `addEventListener` bindings in `script.js` so strict CSP requires zero `'unsafe-inline'` script exemptions.

## Consequences

- **Positive**: Zero source/config file exposure via HTTP, strict CSP enforcement, full unit + Supertest integration coverage (`vitest`), and production non-root Docker packaging.
- **Trade-off**: Introducing TypeScript compilation (`dist/`) adds a lightweight `npm run build` step for server deployment, automated via `Makefile`, `Dockerfile`, and GitHub Actions CI.
