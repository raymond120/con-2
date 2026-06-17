# Deployment

## 1. Environments

| Env | Purpose | Differences |
| --- | --- | --- |
| `local` | Developer machine | Docker Compose, MinIO, no real WhatsApp (mock/WAHA adapter), Anthropic/OpenRouter optional (mock client). |
| `staging` | QA + ops rehearsal | Real WhatsApp test number, real LLM provider, explicit CORS/realtime origins, separate DB. |
| `production` | Live | Real WhatsApp business number, real LLM provider, explicit origins, multi-AZ Postgres, S3 with cross-region replication. Payments require a real provider implementation before enablement. |

## 2. Local stack

`infra/docker-compose.yml` brings up:

- `postgres` (16-alpine) on `:5432`, persisted volume `pgdata`.
- `redis` (7-alpine) on `:6379`, AOF on, persisted volume.
- `minio` on `:9000` (S3 API) and `:9001` (console). Credentials in `.env.example`.
- Optional `mailhog` on `:8025` for transactional mail testing.

```bash
docker compose -f infra/docker-compose.yml up -d
pnpm install
pnpm --filter @conserige/api prisma migrate dev
pnpm --filter @conserige/api prisma:seed
pnpm dev
```

## 3. Containers

`infra/docker/api.Dockerfile` and `infra/docker/web.Dockerfile` are multi-stage:

1. `deps` — install workspace deps with pnpm and a corepack-pinned version.
2. `build` — `pnpm --filter ... build`.
3. `runtime` — node:20-alpine, non-root user, dumb-init as PID 1, only built artifacts.

Healthchecks:

- API: `GET /health/live` (process up), `GET /health/ready` (DB + Redis reachable).
- Web: `GET /api/health` (Next.js route returning build version).

## 4. CI/CD pipeline

Minimum pipeline (GitHub Actions / GitLab CI compatible):

```
on: pull_request, push to main

jobs:
  install:        pnpm install --frozen-lockfile
  typecheck:      pnpm -r typecheck
  lint:           pnpm -r lint
  test:           pnpm -r test
  prisma_check:   prisma migrate diff --exit-code
  build:          pnpm -r build
  docker_build:   build api + web images, tag with sha
  e2e:            spin up compose, run smoke (only on main)
  deploy_staging: on push to main, push tagged images, run prisma migrate deploy, rolling deploy
  manual_promote: tag-driven prod deploy (requires Manager approval)
```

## 5. Migrations

- Forward-only Prisma migrations.
- Each migration must be backwards-compatible for one release: deploy code that handles both shapes, then migrate, then remove old shape in the next release. (Expand-contract pattern.)
- Long migrations run with `pg_repack` or in a maintenance window — escalation rule documented in `OPERATIONS.md`.

## 6. Configuration

All config flows through `ConfigService` (`apps/api/src/config`). Required env:

```
# Core
NODE_ENV=production
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
S3_ENDPOINT=
S3_BUCKET=
S3_KEY=
S3_SECRET=

# Auth
JWT_PRIVATE_KEY=
JWT_PUBLIC_KEY=
ENCRYPTION_KEY=                     # 32 bytes, base64

# WhatsApp
WHATSAPP_PROVIDER=cloud             # cloud | wassenger | twilio
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_APP_SECRET=                # for HMAC
WHATSAPP_VERIFY_TOKEN=              # for GET handshake

# Anthropic
ANTHROPIC_API_KEY=
ANTHROPIC_ROUTER_MODEL=claude-haiku-4-5
ANTHROPIC_SERVICE_MODEL=claude-sonnet-4-5
ANTHROPIC_SUMMARIZER_MODEL=claude-haiku-4-5

# Public URLs
PUBLIC_API_URL=https://api.conserige.qa
PUBLIC_WEB_URL=https://ops.conserige.qa
PUBLIC_WEB_ORIGIN=https://ops.conserige.qa
CORS_ALLOWED_ORIGINS=https://ops.conserige.qa
REALTIME_ALLOWED_ORIGINS=https://ops.conserige.qa

# Payments
PAYMENT_PROVIDER=mock
PAYMENT_ALLOW_MOCK_IN_PRODUCTION=false
PAYMENT_LIVE_PROVIDERS_ENABLED=false
```

Schema-validated config refuses to boot if required keys are missing or malformed. This build intentionally refuses `PAYMENT_PROVIDER=mock` in production unless `PAYMENT_ALLOW_MOCK_IN_PRODUCTION=true` is set for a controlled demo, and refuses `stripe`/`skipcash` unless `PAYMENT_LIVE_PROVIDERS_ENABLED=true` after real provider code has been implemented.

## 7. Scaling

- **API HTTP**: 2..N replicas behind LB, sticky session not required (JWT).
- **Socket.IO**: Redis adapter shared with cache, so multiple replicas form one room cluster.
- **Workers**: separate deployment per queue (`ai`, `whatsapp.outbound`, `tickets.sla`, `media`). Each scales independently.
- **DB**: vertical first, then read replicas for analytics queries (the dashboard reads `analytics.*` views).
- **AI**: concurrency capped per Anthropic plan; if hit, the queue absorbs the spike.

## 8. Observability stack

- Logs → Loki (or CloudWatch) via Pino + JSON.
- Metrics → Prometheus → Grafana with two dashboards: **Live Ops** (queues, ticket states, WA outbound) and **AI Health** (call rate, fail rate, cost, latency, escalations).
- Traces → OpenTelemetry, end-to-end from webhook → AI → outbound.
- Alerts (PagerDuty / OpsGenie):
  - WhatsApp outbound failure rate > 5% over 5 min.
  - AI fail rate > 10% over 5 min.
  - Conversation backlog `PENDING_HUMAN` count > 10 with no operator online.
  - DB or Redis health probe failing.

## 9. Cutover plan from the existing Airtable + Make.com prototype

1. Bring the new system up against the staging WhatsApp number; run side-by-side for 1 week.
2. Import historical customers from Airtable via `scripts/import-airtable.ts` (idempotent by phone).
3. Freeze writes on Airtable; keep it readable for 30 days.
4. Switch the WhatsApp Business number to point at the new webhook URL.
5. Run for 7 days under operator supervision before retiring Make.com scenarios.
