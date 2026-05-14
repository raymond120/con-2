# Phase 1 Production Hardening — Audit

This file serves two purposes:

1. **Historical baseline** — what was incomplete at the start of the Phase 1 cycle (May 2026).
2. **Current truth** — what was implemented and where to look in the codebase.

For a checklist of shipped vs deferred work, see [`PHASE1_COMPLETION.md`](./PHASE1_COMPLETION.md).

---

## 1. Historical gap list (pre-implementation)

The following items were identified before Phase 1 engineering work:

| Area | Gap |
|------|-----|
| Customer self-service | No web login, profile, or ticket history for end customers |
| Supplier portal | No supplier auth or assignment acceptance / quoting UI |
| Ticket lifecycle | Missing quote / payment / escalation states in product flows |
| AI prompts | Generic prompts for several Wave-1 services; no dedicated Legal intake |
| Legal Services catalog | 24th service not in catalog / prompts |
| Admin UX | Dead buttons, wrong query params, missing pages (sessions, templates, etc.) |
| Notifications | `dispatch` not wired into ticket / SLA / supplier events |
| Payments | No provider abstraction or webhook shape |
| Security | Missing `@Roles` on several routes; throttler / lockout verification |
| Health checks | Liveness/readiness without optional WAHA / MinIO / LLM signal |

---

## 2. Implementation status (verified in repo)

### Data model & shared types

- **Ticket statuses** `QUOTED`, `AWAITING_PAYMENT`, `PAID`, `REFUNDED`, `ESCALATED` are in `apps/api/prisma/schema.prisma` and mirrored in `packages/shared/src/enums.ts` (`TICKET_TRANSITIONS`).
- **Legal Services** is the 24th row in `packages/shared/src/service-catalog.ts` (`legal_services`, Wave 1). Zod intake: `legalServicesFields` in `packages/shared/src/ai/service-fields.ts`.
- **Supplier users / magic links** — `SupplierUser`, `SupplierMagicLink` in Prisma.
- **Customer OTP auth** — `CustomerMagicLink` and related customer JWT cookie flow.
- **Login lockout** — Redis-backed failed-attempt counter in `AuthService`; `LoginAttempt` model exists for extended auditing where needed.

### AI prompts

- Dedicated prompts for **`government`**, **`translation`**, **`delivery`**, **`shopping`**, **`legal_services`** live under `packages/ai-prompts/src/services/` and are registered before the generic backfill in `services/index.ts`.
- Router hints in `packages/ai-prompts/src/router.ts` route legal matters to `legal_services` (coordinate lawyers; no AI legal advice).

### Portals & APIs

- **Customer:** `apps/web/src/app/account/*`; API `customer/auth/*`, `customer/*` (JWT `cg_customer`). Submit flow posts to `CustomerPortalController`.
- **Supplier:** `apps/web/src/app/supplier/*`; API `supplier/auth/*`, `supplier/*` (JWT `cg_supplier`); operator dispatch **`POST /v1/suppliers/dispatch`** is bound in `suppliers.controller.ts`.
- **Public catalog (anonymous):** `GET /v1/public/wave1-services` — active Wave-1 `ServiceType` rows for the configured tenant (used by `/account/new-request` so the page works without operator JWT).

### Notifications & SLA

- `NotificationEmitterService` wraps dispatch and is injected into tickets, conversations, supplier portal, payments, and `sla.processor.ts`.

### Payments

- `PaymentProvider` interface, Stripe / SkipCash stubs, mock provider, `PaymentRouter`, and `POST /webhooks/payments/:provider` (raw body) are under `apps/api/src/payments/`.

### Admin

- New / repaired routes include operators list, services grid, templates CRUD, settings sessions, legal-requests filter, escalations; many list filters and ticket/customer actions were wired per Phase 1 plan (see completion doc).
- Ticket detail uses **`serviceCode`** for supplier list query param (matches API).

### Security

- **`POST /v1/auth/invite`** — `ADMIN` only (`AuthController`).
- **Transactions GET** — `ADMIN`, `MANAGER`, `READ_ONLY`.
- **Templates render** — `ADMIN`, `MANAGER`, `OPERATOR`.
- **Settings GET** — `ADMIN`, `MANAGER` (read-only role excluded from tenant settings read).
- **Search & notifications** — `JwtAuthGuard` + `RbacGuard` + explicit `Roles` for all operator personas.
- **ThrottlerGuard** registered as `APP_GUARD` in `app.module.ts`.

### Observability

- **`GET /health/live`** — process up.
- **`GET /health/ready`** — Postgres + Redis (Terminus).
- **`GET /health/deep`** — JSON matrix: DB, Redis, MinIO bucket head, optional WAHA session ping, Ollama tags when `LLM_PROVIDER` is `ollama`/`hybrid`, OpenRouter models endpoint reachability when applicable. Overall `status`: `ok` | `degraded` (critical = DB/Redis/MinIO).

### Tests

- Jest: state machine, legal Zod, payment router, auth (with Redis mock), etc. under `apps/api/src/__tests__/`.
- Playwright: `tests/e2e/*` including `07-phase1-customer-portal.spec.ts` for public portal smoke.

---

## 3. Explicit deferrals (not Phase 1)

See plan “Out of scope” in the Phase 1 plan attachment: subscription billing, live PSP beyond stubs, B2B contracts, Wave 2+ service activation, OAuth, full Playwright matrix, etc.

---

## 4. How to verify a fix (for future contributors)

1. Note the **file path** and behavior change.
2. Run **`pnpm --filter @conserige/api test`** and any relevant **`pnpm playwright`** scenario.
3. Hit **`/health/deep`** on a staging API after infra changes.
