# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| 1.0.x   | Yes       |
| < 1.0   | No        |

## Reporting a Vulnerability

If you discover a security vulnerability in this repository:

1. **Do NOT open a public GitHub issue** for undisclosed vulnerabilities.
2. Submit a private report via GitHub Security Advisories (`Security -> Advisories -> Report a vulnerability`).
3. Include affected file paths, line numbers, reproduction steps, and estimated severity.
4. Initial acknowledgement will be provided within **48 hours**.

## Security Controls

- **Secret Hygiene**: `.env`, `.env.*`, and private key extensions are excluded via `.gitignore`; zero active credentials are committed in source control.
- **Allowlisted Static Serving**: Express serves only explicit public pages (`index.html`, `side.html`, `contact.html`), stylesheets, client scripts, and `assets/`, blocking access to manifests, server TypeScript sources, and dotfiles.
- **HTTP Hardening**: Helmet enforces strict CSP (`script-src 'self'`), HSTS, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy`.
- **Input & Abuse Protection**: Zod schema validation, text angle-bracket stripping, sliding-window IP rate limiting (`429`), request timeouts (`503`), and masked `500` error boundaries.
- **Automated Scanning**: Weekly Dependabot security updates (`semver-major` ignored), Semgrep SAST, and Trivy container vulnerability scanning in CI.
