# Qatar Concierge — AI WhatsApp Concierge Platform

> Luxury concierge platform built around an AI WhatsApp agent and an internal operations dashboard. Customers interact **only** through WhatsApp. Operators run the business through the admin panel.

This repository is a TypeScript monorepo containing:

| App / Package | Stack | Purpose |
| --- | --- | --- |
| `apps/api` | NestJS · Prisma · Postgres · Redis · BullMQ · Socket.IO | Backend, AI orchestrator, WhatsApp webhooks, ticket workflow, operator API |
| `apps/web` | Next.js 14 (App Router) · TypeScript · Tailwind · shadcn/ui · Framer Motion | Internal operations dashboard (operators, managers, admins) |
| `packages/shared` | TypeScript · Zod | Cross-app types, enums, AI contracts, validation schemas |
| `packages/ai-prompts` | TypeScript | Prompt registry: master, router, 23 service-specific prompts, safety prompts |
| `infra/` | Docker · Docker Compose · Nginx | Local dev stack and deployment artifacts |
| `docs/` | Markdown | Architecture, AI, DB, security, deployment, operations |

The system replaces the existing Airtable + Make.com prototype with a real, scalable platform that can handle live VIP traffic in Qatar with Arabic + English support.

## What this product is

- **Primary surface:** WhatsApp. Customers never see a website or chatbot UI.
- **The AI concierge agent** receives every message, understands intent, asks intelligent follow-ups, extracts structured data, creates tickets, routes them to operators, and never feels robotic.
- **The admin dashboard** is internal-only. Operators monitor live conversations, take over from the AI, manage tickets on a kanban, coordinate suppliers, review AI behavior, and see analytics.
- **Service catalog:** 23 luxury services (restaurant, hotel, flights, government paperwork, translation, delivery, shopping, luxury car rental, chauffeur, car care, yacht charter, private jet, VIP events, home spa, personal trainer, home beauty, home healthcare, wellness retreats, event planning, private chef, airport VIP, visa & travel, real estate concierge).
- **Market:** Qatar. Bilingual Arabic / English first. VIP tiers: Regular / Silver / Gold / Platinum.

## Documentation map

Start here:

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — system overview, data flow, runtime topology
- [`docs/AI_ARCHITECTURE.md`](docs/AI_ARCHITECTURE.md) — prompt routing, JSON contract, memory, escalation, safety
- [`docs/DATABASE.md`](docs/DATABASE.md) — schema, relationships, indexes, retention
- [`docs/WHATSAPP_FLOW.md`](docs/WHATSAPP_FLOW.md) — inbound/outbound message lifecycle, takeover protocol
- [`docs/SECURITY.md`](docs/SECURITY.md) — RBAC, secrets, webhook signatures, rate limiting, audit
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — environments, Docker, CI/CD, rollouts
- [`docs/OPERATIONS.md`](docs/OPERATIONS.md) — operator runbooks, takeover, escalation playbook

## Quick start (local dev)

```bash
# 1. Install deps (uses pnpm workspaces)
pnpm install

# 2. Bring up Postgres, Redis, MinIO
docker compose -f infra/docker-compose.yml up -d

# 3. Build shared TS packages once so consumers get types
pnpm build:packages

# 4. Push schema + seed demo data (Qatar VIPs, suppliers, sample tickets)
pnpm --filter @conserige/api prisma:migrate
pnpm --filter @conserige/api prisma:seed

# 5. Run API + Web (and shared package watchers) in parallel
pnpm dev
```

Without an `ANTHROPIC_API_KEY` the AI client runs in **mock mode** — every Claude call returns a deterministic stub so you can drive the whole flow end-to-end locally. Plug a real key in to take the AI live.

To simulate inbound WhatsApp during local dev:

```bash
pnpm tsx scripts/simulate-wa.ts +97455500001 "أبي أستأجر سيارة فاخرة للأسبوع الجاي"
```

API runs at `http://localhost:4000`, Admin at `http://localhost:3001`.
Default seeded admin: `admin@conserige.qa` / `Admin@2026!` (rotate immediately in any non-local env).

Quality gates:

```bash
pnpm -r lint
pnpm -r typecheck
pnpm --filter @conserige/api test
pnpm -r build
```

## High-level architecture

```
                       ┌────────────────────┐
   Customer (WA)  ───► │  WhatsApp Cloud API│
                       └────────┬───────────┘
                                │ webhook (HMAC-signed)
                                ▼
   ┌──────────────────────────────────────────────────────────┐
   │                      apps/api  (NestJS)                  │
   │ ┌──────────────┐ ┌─────────────┐ ┌─────────────────────┐ │
   │ │ webhooks/    │ │ whatsapp/   │ │  ai/ orchestrator   │ │
   │ │  ingress     │►│  adapter    │►│  router → service   │ │
   │ └──────┬───────┘ └─────┬───────┘ │  prompt → Claude    │ │
   │        ▼               ▼         │  → JSON response    │ │
   │ ┌──────────────────────────┐     └────────┬────────────┘ │
   │ │ BullMQ queues (Redis)    │              ▼              │
   │ │ - ai.process             │     ┌─────────────────────┐ │
   │ │ - whatsapp.outbound      │     │  tickets / customers│ │
   │ │ - tickets.sla            │     │  / suppliers        │ │
   │ └──────────────────────────┘     └─────────────────────┘ │
   │ ┌──────────────────────────────────────────────────────┐ │
   │ │ Prisma → Postgres (primary store)                    │ │
   │ │ Redis (cache, queues, presence, takeover locks)      │ │
   │ │ MinIO/S3 (attachments, voice notes)                  │ │
   │ └──────────────────────────────────────────────────────┘ │
   │ ┌──────────────────────────────────────────────────────┐ │
   │ │ Socket.IO gateway → operators in real-time           │ │
   │ └──────────────────────────────────────────────────────┘ │
   └──────────────────────────────────────────────────────────┘
                                ▲
                                │ JWT + RBAC + audit
                                │
                       ┌────────┴───────────┐
                       │ apps/web (Next.js) │
                       │ Operator Dashboard │
                       └────────────────────┘
```

## Engineering principles

1. **Production-minded.** Real schemas, queues, auth, audit, and tenant boundaries are implemented, while mock/demo integrations are explicitly labeled.
2. **The AI must never block.** All Claude calls run on a queue with retries, timeouts, fallbacks, and a human escalation path.
3. **Human-in-the-loop is a first-class feature.** Operator takeover suspends AI within one round-trip. The conversation state machine is explicit.
4. **Bilingual by default.** Every customer-visible string is language-aware (`ar` / `en`). The AI maintains the customer's chosen tone.
5. **Audit everything sensitive.** Operator takeovers, supplier changes, refunds, role changes, AI overrides — all logged immutably.
6. **Tenancy ready.** Schema and code are written so a second concierge brand could be onboarded without rewrites.

## Status

Codebase is structured as production scaffolding: complete schema, AI prompt architecture, backend module wiring, admin UI for the core operator surfaces, and demo seed data. Payments are not live in this build: the mock provider is for local demos only, and Stripe/SkipCash adapters are guarded from production until real integrations are implemented and tested.

Before production, confirm:

- `CORS_ALLOWED_ORIGINS` and `REALTIME_ALLOWED_ORIGINS` are explicit HTTPS origins.
- WhatsApp webhooks use a production provider with raw-body signature verification enabled.
- `PAYMENT_PROVIDER=mock` is disabled, or the environment is explicitly a controlled demo.
- Stripe/SkipCash are not enabled until real checkout, refund, and webhook implementations are present.
- Operator seed credentials are rotated and 2FA policy is enforced.
