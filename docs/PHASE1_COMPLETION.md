# Phase 1 — Completion report

**Scope:** Production hardening per the Phase 1 plan (customer + supplier portals, ticket/payment states, AI prompts including Legal Services, notification spine, payment abstraction, admin wiring, security, tests, docs).

## Shipped

| Theme | Deliverable |
|-------|-------------|
| Audit trail | [`PHASE1_AUDIT.md`](./PHASE1_AUDIT.md) updated with baseline + current implementation map |
| Catalog & AI | 24th service `legal_services`; dedicated prompts for gov/translation/delivery/shopping/legal; router routes legal intake to `legal_services` |
| State machine | Quote/payment/refund/escalation statuses in Prisma + `TICKET_TRANSITIONS` + Jest coverage |
| Customer portal | Phone OTP auth, account pages, new request flow; **public** `GET /v1/public/wave1-services` for anonymous service picker |
| Supplier portal | Magic-link auth, assignments, accept/reject/quote/status, payouts read model |
| Operator dispatch | `POST /v1/suppliers/dispatch`; ticket UI uses `serviceCode` for supplier filter |
| Notifications | Emitter used on ticket transitions, SLA processor, supplier actions, payment-related paths |
| Payments | Provider interface, mock/stripe/skipcash stubs, webhook route skeleton |
| Admin | Sessions page, templates/operators/services/legal/escalations surfaces; dead-button cleanup per plan |
| Security | RBAC tightened on invite, transactions, templates render, settings, search, notifications; Redis login lockout; supplier magic link returns **410 Gone** when expired (`GoneException`) |
| Health | `/health/deep` dependency matrix |
| Tests | New API specs (legal Zod, payment router); auth spec fixed for Redis; Playwright customer portal smoke |

## Deferred (documented in plan)

- Production Stripe / SkipCash live charges
- Subscription / VIP auto-tier / B2B contracts
- Activating Wave 2+ services beyond seed
- SMTP for email magic-link (WhatsApp-first today)
- Full multi-persona Playwright suite (beyond smoke + existing specs)

## Quick smoke (local)

1. Infra up: Postgres, Redis, MinIO, optional WAHA & Ollama.
2. `GET http://localhost:4000/health/deep` — expect `ok` or `degraded` with per-check detail.
3. Open `http://localhost:3001/account/new-request` — Wave-1 service cards without operator login.
4. Operator login → dispatch supplier on a ticket → supplier portal accepts/quotes (magic link from dev logs if no phone).

## Related env vars

See root `.env.example`: `MAGIC_LINK_TTL_MIN`, `PAYMENT_PROVIDER`, `STRIPE_*`, `SKIPCASH_*`, `CUSTOMER_JWT_TTL`, `SUPPLIER_JWT_TTL`, LLM/WAHA keys as already documented.
