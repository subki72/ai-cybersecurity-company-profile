# Operations Runbook — CyberAI Secure Gateway

## Service Overview

- **Service Name**: `cyberai-secure-profile`
- **Runtime**: Node.js 22 (TypeScript compiled to `dist/`)
- **Default Port**: `3000`
- **Health Endpoints**: `GET /health` and `GET /api/health`
- **Metrics Endpoint**: `GET /metrics` (Prometheus text format `0.0.4`)

## Startup & Verification

### Local Bare Metal

```bash
cp .env.example .env
npm ci
npm run build
npm start
curl -f http://localhost:3000/api/health
```

### Containerized (Docker / Compose)

```bash
docker compose up --build -d
docker compose ps
curl -f http://localhost:3000/api/health
curl -s http://localhost:3000/metrics
```

## Key Operational Metrics & Thresholds

| Metric | Expected Healthy Signal | Action on Anomaly |
|---|---|---|
| `GET /api/health` | HTTP `200`, `"status": "ok"` | Inspect container logs via `docker logs cyberai-secure-profile` |
| `cyberai_http_errors_total` | `0` or near `0` | Filter JSON logs for `"level":"error"` and inspect `requestId` |
| `cyberai_rate_limit_blocks_total` | Low baseline | Check `clientIp` in `"API rate limit exceeded"` warnings; tune `RATE_LIMIT_MAX` if legitimate burst |

## Incident Response Playbooks

### 1. Elevated 429 Rate Limit Responses
1. Check structured warn logs for `"API rate limit exceeded"` to distinguish abusive traffic from legitimate office NAT bursts.
2. Adjust `RATE_LIMIT_MAX` and `RATE_LIMIT_WINDOW_MS` in environment configuration if warranted, then restart gracefully (`SIGTERM`).

### 2. Request Timeouts (HTTP 503)
1. Inspect `"Request exceeded timeout threshold"` warnings and downstream socket latency.
2. Verify `REQUEST_TIMEOUT_MS` (default `5000` ms) and verify container CPU/memory saturation via `docker stats`.

### 3. Rollback Procedure
1. Stop current container: `docker compose down`.
2. Check out the previous verified release tag (e.g., `git checkout v1.0.0`).
3. Rebuild and start: `docker compose up --build -d`.
4. Confirm `GET /api/health` returns `200` and smoke-test `/contact.html` + `POST /api/contact`.
