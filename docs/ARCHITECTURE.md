# System Architecture

Production architecture for the Qatar Concierge AI WhatsApp platform.

## 1. Goals

- Carry every customer interaction through WhatsApp with luxury-grade conversational quality.
- Run an internal ops dashboard that lets operators monitor, take over, and fulfil tickets without ever switching tools.
- Keep the AI agent reliable, observable, and replaceable (Claude today, multi-model tomorrow).
- Enforce a clear separation between **conversation** (real-time, bursty) and **fulfilment** (operational, transactional).

## 2. Runtime topology

```
WhatsApp Cloud API  ──webhook──►  Edge (TLS terminator / Nginx)
                                  │
                                  ▼
                       ┌──────────────────────────┐
                       │   apps/api (NestJS)      │
                       │   - HTTP (REST, OpenAPI) │
                       │   - WebSocket (Socket.IO)│
                       │   - BullMQ workers       │
                       └────────────┬─────────────┘
                                    │
   ┌────────────────────────────────┼────────────────────────────────┐
   │                                │                                │
   ▼                                ▼                                ▼
Postgres (Prisma)              Redis (cache,                  Object Storage
- transactional truth          queues, presence,              (MinIO local /
- single writer per record)    takeover locks)                S3 prod)

                      ┌──────────────────────────┐
                      │  apps/web (Next.js)      │
                      │  Server Components +     │
                      │  Edge-rendered shell     │
                      └────────────┬─────────────┘
                                   │
                                   ▼
                            Operators / Managers
```

### Logical layers in `apps/api`

| Layer | Modules | Responsibility |
| --- | --- | --- |
| **Ingress** | `webhooks`, `whatsapp` | Verify signatures, normalize provider payloads into `InboundMessage` events |
| **Domain** | `customers`, `conversations`, `messages`, `tickets`, `suppliers`, `operators`, `transactions` | Business rules, state machines, persistence |
| **AI** | `ai/orchestrator`, `ai/router`, `ai/memory`, `ai/extraction`, `ai/safety`, `ai/claude.client` | Drives the conversation: route → service prompt → Claude → validated JSON → side-effects |
| **Async** | `queues` (BullMQ) | `ai.process`, `whatsapp.outbound`, `tickets.sla`, `notifications.dispatch` |
| **Realtime** | `realtime/gateway` | Socket.IO rooms per conversation/ticket/operator |
| **Cross-cutting** | `auth`, `rbac`, `audit`, `rate-limit`, `config`, `logging` | Security, observability |

## 3. Inbound message lifecycle

1. **WhatsApp → `/webhooks/whatsapp`** — HMAC verified, idempotency key from provider stored in Redis (`wa:msg:<id>`).
2. **Normalization** — provider-specific payload mapped to internal `InboundMessage` shape.
3. **Persistence** — `Customer` upserted by phone, `Conversation` opened or resumed, `Message(direction=INBOUND)` written.
4. **Realtime broadcast** — Socket.IO emits `message.created` to operators watching that conversation.
5. **AI gate** —
   - If conversation is in `HUMAN_TAKEOVER` state, the AI is **not invoked**; only operators reply.
   - Otherwise, a job is enqueued onto `ai.process` with `{conversationId, messageId}`.
6. **AI worker** runs the orchestrator (see `AI_ARCHITECTURE.md`):
   - Builds context window from compressed memory + last N messages.
   - Calls **Router prompt** to detect service / status / urgency.
   - Calls **Service prompt** for the detected service.
   - Validates JSON response against Zod schema.
   - Persists `AiLog` (prompt, response, tokens, latency, confidence).
   - Updates conversation extracted-data state and may create / update a `Ticket`.
   - Enqueues `whatsapp.outbound` with the `response_to_customer` text.
   - If `next_action == "escalate"` or confidence < threshold, raises `EscalationRaised` (operator notified).
7. **Outbound worker** sends through the WhatsApp adapter, persists `Message(direction=OUTBOUND, sender=AI|OPERATOR)`, broadcasts realtime.
8. **SLA worker** updates ticket SLA timers and raises overdue alerts.

## 4. Conversation state machine

```
        new inbound msg
              │
              ▼
        [ACTIVE_AI] ──── operator clicks "Take over" ───►  [HUMAN_TAKEOVER]
              │                                                  │
              │ AI raises escalation / low confidence / VIP       │
              ▼                                                   │
        [PENDING_HUMAN]  ◄──────────── operator releases ─────────┘
              │
              ▼
        [RESOLVED]   (after ticket fulfilled and inactivity > 24h)
              │
              ▼
         [ARCHIVED]
```

Transitions are written through `ConversationsService.transition()` so they are auditable, idempotent, and broadcast over Socket.IO.

## 5. Ticket workflow

Tickets are **the operational unit of value**. One conversation can produce many tickets.

States: `DRAFT → INFO_GATHERING → READY_TO_DISPATCH → DISPATCHED_TO_SUPPLIER → IN_PROGRESS → AWAITING_CONFIRMATION → COMPLETED | CANCELLED | FAILED`.

- `DRAFT` is the AI's working ticket while it's still extracting fields. It becomes visible to operators on the kanban as soon as `service_type` is known.
- The kanban swimlanes are bound to ticket state. Drag-and-drop triggers `TicketsService.transition()` which validates the transition graph and writes an audit entry.
- SLA timers fire on entry into `INFO_GATHERING` (response SLA) and `DISPATCHED_TO_SUPPLIER` (fulfilment SLA), differentiated per VIP tier.

## 6. AI architecture (high level)

See `AI_ARCHITECTURE.md` for full detail.

- **Prompt registry** in `packages/ai-prompts`, one file per service. All prompts versioned (semantic version + git hash).
- **Master prompt** sets brand voice, language rules, JSON contract, safety rules, never-do list.
- **Router prompt** classifies into one of 23 service codes or `unknown / smalltalk / out_of_scope`.
- **Service prompts** are specialized (e.g. `luxury_car_rental`) and own the field schema.
- **Memory** is a rolling summary maintained by a small Claude call every N messages, plus the last K raw messages.
- **Validation** uses Zod schemas (`packages/shared/ai-contracts`).
- **Fallbacks** triggered on: invalid JSON, exception, low confidence, empty response, profanity / abuse, prompt-injection markers.

## 7. Tech choices and why

| Choice | Why |
| --- | --- |
| **NestJS** | Module boundaries match domain decomposition; first-class DI for swapping WhatsApp / AI providers; strong testability. |
| **Prisma + Postgres** | Strong types end-to-end with `packages/shared`; row-level locks for the takeover protocol; JSONB for AI logs and extracted data. |
| **Redis + BullMQ** | Reliable queues with retries, exponential backoff, observability via Bull Board. Also handles presence and takeover locks. |
| **Next.js App Router** | Server Components for fast operator dashboards; Edge-rendered shell; React Server Actions kept off the hot path (we call the API). |
| **shadcn/ui + Tailwind + Framer Motion** | Premium feel without theme lock-in. Easy to enforce dark-first design. |
| **Socket.IO** | Operator dashboards need realtime; falls back gracefully through proxies that strip WebSocket. |
| **WhatsApp Cloud API (default)** | Direct from Meta, lower latency, official media handling. Adapter abstraction allows swapping to Twilio or Wassenger. |
| **Anthropic Claude** | Best-in-class structured-JSON adherence and Arabic fluency for the concierge tone. Adapter allows swapping models. |

## 8. Tenancy & scaling notes

- Every domain table carries a `tenantId` (default `qa-doha`). The product is single-tenant in v1 but the schema is ready for multi-brand expansion.
- Read replicas are safe: writes only happen through `apps/api`. The web app is read-only against the API; it never touches the DB directly.
- The AI worker is horizontally scalable. Per-conversation ordering is enforced through Redis-backed locks (one in-flight AI job per conversation).
- Outbound WhatsApp is rate-limited per provider quota with leaky-bucket per business phone number.

## 9. Observability

- **Structured logs** via Pino. Every request carries `traceId`, `conversationId`, `ticketId`, `customerId` when applicable.
- **Metrics**: Prometheus-style `/metrics` endpoint, key counters: `ai_calls_total`, `ai_failures_total`, `ai_latency_ms`, `whatsapp_outbound_total`, `tickets_state_transitions_total`, `escalations_total`.
- **AI traces**: every Claude call writes an `AiLog` with prompt, response, tokens, latency, model, confidence, fallback flag. The AI Monitoring screen replays these.
- **Audit log**: a separate immutable table tracks who did what (operator takeover, role change, supplier rate change, refund, ticket override).

## 10. Failure modes & responses

| Failure | Behavior |
| --- | --- |
| Claude 5xx / timeout | Job retries with exp. backoff; after 3 fails, conversation flips to `PENDING_HUMAN` and operators are notified. |
| Invalid JSON from AI | One automatic re-ask with stricter system message; on second failure, escalate. |
| WhatsApp outbound 429 | Token-bucket backoff, retry; if outage > 5 min, banner in admin UI. |
| Postgres degraded | API enters read-only mode for non-critical writes; webhook ingestion still queues to Redis as a buffer. |
| Operator clicks Take over | AI is suspended in-flight; any pending AI job for that conversation is cancelled by token check before send. |

## 11. Folder map (repo root)

```
conserige/
├── apps/
│   ├── api/                 # NestJS service
│   └── web/                 # Next.js admin
├── packages/
│   ├── shared/              # types, enums, Zod contracts
│   └── ai-prompts/          # master + 23 service prompts
├── infra/
│   ├── docker-compose.yml   # local Postgres, Redis, MinIO
│   └── docker/              # Dockerfiles
├── docs/                    # this folder
└── README.md
```
