# Contributing

Thank you for contributing to **CyberAI Secure — Company Profile & Security Gateway**.

## Development Setup

```bash
git clone https://github.com/subki72/ai-cybersecurity-company-profile.git
cd ai-cybersecurity-company-profile
cp .env.example .env
npm ci
```

## Coding Standards

1. **TypeScript & JavaScript**:
   - Strict TypeScript (`strict: true`, no `any`, no unused locals/parameters).
   - Never use `console.log` or `var`; emit server diagnostics through `logger.info/warn/error`.
   - Keep functions cohesive (`< 50` lines), avoid deep nesting (`< 3`), and never swallow exceptions silently.
   - Keep browser DOM feedback XSS-safe (`textContent`, never `innerHTML`).
2. **Formatting & Linting**:
   - Follow `.prettierrc` (`double quotes`, `2` spaces, `100` char print width, LF endings).
   - Pass all local verification checks before opening a pull request.

## Local Verification Gate

```bash
make verify
# Equivalent to:
# npm run lint && npm run format:check && npm run typecheck && npm test && npm run build
```

## Pull Request Workflow

- Create a focused feature branch off `main`.
- Keep commits descriptive (at least 3 words explaining *what* and *why*).
- Ensure all CI checks and tests pass with zero warnings or skipped assertions.
- Complete the checklist in `.github/PULL_REQUEST_TEMPLATE.md`.
