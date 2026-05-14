# Database

Postgres 16 is the source of truth. Prisma is the ORM. Schema lives in `apps/api/prisma/schema.prisma`.

## Entities (high level)

| Entity | Purpose |
| --- | --- |
| `Tenant` | Multi-brand readiness (`qa-doha` is the default). |
| `Operator` | Internal user (admin / manager / operator / supplier-coordinator / read-only). |
| `Customer` | A WhatsApp end-user. Identified by `phoneE164`. Holds VIP tier, language, preferences, totals. |
| `Conversation` | An ongoing thread with a customer. Holds state (ai/human takeover/pending), AI summary, language, current operator. |
| `Message` | One inbound or outbound message. Stores raw provider payload, normalized text, language, sender (`CUSTOMER` / `AI` / `OPERATOR`), media refs. |
| `Ticket` | The operational unit — a service request derived from conversation. State machine, priority, SLA timers, supplier assignment, financials. |
| `TicketEvent` | Append-only timeline of everything that happened to the ticket (state changes, notes, attachments, supplier interactions, customer updates). |
| `Supplier` | Vendor catalog with categories, contacts, commission, performance KPIs. |
| `SupplierAssignment` | M:N between `Ticket` and `Supplier` with quoted price, status, response time. |
| `ServiceType` | The 23 supported services and their pricing rules. |
| `Transaction` | Money: client charges, supplier payouts, commissions, refunds. |
| `AiLog` | Every Claude call: prompts (versioned), input, output, validation result, tokens, latency, model, fallback. |
| `AiPromptVersion` | Active version per prompt code; supports rollback and A/B. |
| `AuditLog` | Immutable record of operator actions and sensitive changes. |
| `Notification` | Internal notifications (assignment, SLA, escalation). |
| `Attachment` | File metadata; bytes live in S3/MinIO. |

## Relationship diagram

```
Tenant ── 1..n ── Operator
        ── 1..n ── Customer
        ── 1..n ── Supplier
        ── 1..n ── ServiceType

Customer ── 1..n ── Conversation ── 1..n ── Message
                                ── 0..n ── Ticket
Ticket   ── n..1 ── ServiceType
         ── n..1 ── Operator (assignee)
         ── 1..n ── TicketEvent
         ── 0..n ── SupplierAssignment ── n..1 ── Supplier
         ── 0..n ── Transaction
         ── 0..n ── Attachment

Conversation/Message/Ticket ── 0..n ── AiLog (links by ids)
* ── 0..n ── AuditLog (polymorphic via subject_type/subject_id)
```

## Key indexes

- `Customer (tenantId, phoneE164)` unique.
- `Conversation (customerId, status)` and `Conversation (status, lastMessageAt)` for the live conversations dashboard.
- `Message (conversationId, createdAt)` for thread loading.
- `Ticket (status, priority, createdAt)` for kanban filtering.
- `Ticket (assignedOperatorId, status)` for operator workload views.
- `AiLog (conversationId, createdAt)` for AI Monitoring drilldown.
- Partial index on `Ticket (status) WHERE status NOT IN ('COMPLETED','CANCELLED','FAILED')` for the active board.

## State machines

### Conversation
`ACTIVE_AI → PENDING_HUMAN → HUMAN_TAKEOVER → ACTIVE_AI` (round-trip allowed).
Terminal: `RESOLVED → ARCHIVED`.

### Ticket
`DRAFT → INFO_GATHERING → READY_TO_DISPATCH → DISPATCHED_TO_SUPPLIER → IN_PROGRESS → AWAITING_CONFIRMATION → COMPLETED`.
Side branches: `CANCELLED`, `FAILED` from any state. `BLOCKED` is a soft state (the ticket is still on the board but waiting on the customer or supplier).

All transitions go through `TicketsService.transition(ticketId, to, actor, reason)` which:
1. Validates the transition graph.
2. Persists `TicketEvent`.
3. Broadcasts realtime.
4. Emits `AuditLog` for sensitive transitions (cancel, refund, override).

## Soft delete & retention

- `Customer`, `Operator`, `Supplier`: soft-deleted via `deletedAt`. Hard delete requires admin role and is audit-logged.
- `Message`, `AiLog`: never deleted. Retained 24 months minimum (compliance, training, dispute resolution). Older rows moved to a cold partition.
- `AuditLog`: append-only, never updated.

## Encryption

- Application-layer encryption (AES-GCM) for: `Customer.dietaryRestrictions`, `Customer.notes` (free-form may contain medical info), `Attachment.metadata` if marked sensitive.
- TLS in transit; pgcrypto for DB-side hashing (`Operator.passwordHash` already bcrypt).

## Demo data (`prisma/seed.ts`)

Seeds:

- 1 tenant (`qa-doha`) with brand profile.
- 6 operators (1 admin, 1 manager, 3 operators, 1 supplier-coordinator).
- 23 service types matching the planning doc, with pricing rules and field schemas.
- ~25 suppliers across categories (Carz Rental, Al Maha Services, IDAM Events, Engel & Völkers, Hamad Medical Home Care, Lusail Yacht Club, Qatar Executive, Anantara Spa, etc.).
- ~12 customers spanning Regular → Platinum.
- 10+ conversations with realistic Arabic / English / mixed transcripts.
- 15+ tickets in different states across the kanban.
- AI logs to populate AI Monitoring.
