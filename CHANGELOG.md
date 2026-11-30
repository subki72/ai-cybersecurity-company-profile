# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-11-30

### Added
- Modular TypeScript + Express web gateway and REST API (`src/config.ts`, `src/logger.ts`, `src/metrics.ts`, `src/validation.ts`, `src/storage.ts`, `src/middleware.ts`, `src/app.ts`, `src/server.ts`).
- REST endpoints: `GET /health`, `GET /api/health`, `GET /metrics` (Prometheus exposition), `GET /api/stats`, `POST /api/contact`, and `POST /api/newsletter`.
- SQL migration schema (`migrations/001_init_inquiries.sql`) defining `contact_inquiries`, `newsletter_subscribers`, and `audit_logs`.
- Security controls: Helmet CSP/HSTS/frameguard, CORS allowlisting, sliding-window rate limiter, request timeouts, masked JSON error handler, and allowlisted static route serving.
- Six offline Vitest suites covering validation, storage/caching/audit logs, middleware, Express API routes, static boundary security, and client DOM scripts.
- Multi-stage non-root `Dockerfile`, `docker-compose.yml`, `Makefile`, ESLint + Prettier configs, `.pre-commit-config.yaml`, Dependabot, and GitHub Actions CI + release workflows.
- Governance documentation: `LICENSE`, `SECURITY.md`, `CONTRIBUTING.md`, `docs/PRIVACY.md`, `docs/runbook.md`, and `docs/adr/001-express-static-security-gateway.md`.

### Fixed
- Guarded `toggleMenu()` and smooth-scroll anchor selectors in `script.js` against `href="#"` selector syntax errors and missing DOM targets; added `aria-expanded` state updates and newsletter form validation.
- Loaded `script.js` in `contact.html` so mobile hamburger navigation works consistently across all pages, and removed inline `onclick` handlers to comply with strict CSP.
- Trimmed whitespace inputs, enforced regex email validation, eliminated potential XSS vectors by using `textContent`, and added `/api/contact` integration with graceful `file://` offline fallback in `contact.js`.
- Renamed `readme.md` to `README.md` cleanly and removed template repository placeholders.

## [0.1.0] - 2026-04-17

### Added
- Initial responsive Dark Glassmorphism company profile website (`index.html`, `side.html`, `contact.html`, CSS themes, and brand imagery in `assets/`).
