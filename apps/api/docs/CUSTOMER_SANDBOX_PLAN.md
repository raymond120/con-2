# Customer Experience Sandbox — BE plan

Owner: BE platform · Status: draft · Scope: build every BE capability the mobile app needs (see [`FE/docs/BE_COVERAGE.md`](../../../FE/docs/BE_COVERAGE.md)) **inside an isolated, feature-flagged sandbox module** so the existing live API surface is never disturbed. Promote feature-by-feature once each one is verified.

> **Principle.** Zero changes to existing routes, modules, controllers, or tables until a feature has been built, tested, security-reviewed, and verified against the FE in a sandbox tenant. Only then is it "promoted" by physically moving the controller out of the sandbox module into the regular customer-portal module and dropping the `/x/` URL prefix.

---

## 1. Why a sandbox

The mobile app needs a substantial new surface — customer notifications, push delivery, customer payments, ticket cancel/modify, attachments, addresses, payment-method tokens, wallet, stats, full catalog. Building those directly into `apps/api/src/customer-portal/` carries three risks:

1. **Regression risk** to the existing operator/supplier/customer routes that are already in production use (the WhatsApp + AI flow depends on them).
2. **Schema risk** — Prisma migrations applied to the live DB can't be cheaply reverted; mistakes can corrupt customer or ticket rows.
3. **Security risk** — new customer-scoped endpoints that mishandle `tenantId`/`customerId` derivation are how cross-customer data leaks happen.

The sandbox isolates new code on five axes (module, URL, env flag, tenant allowlist, DB tables that are additive-only), so any one of them can be reverted without touching the rest of the system.

---

## 2. Five-layer isolation

| Layer | Mechanism | Default in production |
|---|---|---|
| Code | Separate Nest module `CustomerExperienceSandboxModule` (CES) at `apps/api/src/customer-experience-sandbox/`. One import line in `app.module.ts`. | imported (idle) |
| URL | Prefix `/v1/customer/x/*`. The `x` makes it obvious in logs and access reports. | served |
| Env flag | Master `FF_CES_ENABLED` + per-feature `FF_CES_*` (notifications, push, payments, modify, attachments, prefs, stats, catalog). All default **false**. | all off |
| Tenant | New routes refuse to run unless the caller's `tenantId` is in `SANDBOX_TENANT_IDS` (comma-separated env, default empty). | empty allowlist → 403 |
| Data | All new models are **additive** (CREATE TABLE only). No existing column ever altered. Migration names prefixed `*_ces_*` so they're easy to scan/revert. | no impact on existing data |

Belt and braces: if all flags are on but `tenantId` is not allowlisted, every endpoint returns 403. If flags are off, every endpoint returns 404. If the module is removed from `app.module.ts`, the routes disappear entirely with no migration needed.

---

## 3. Module layout

```
apps/api/src/customer-experience-sandbox/
  customer-experience-sandbox.module.ts
  config/
    ces-flags.ts                            # typed reader for FF_CES_*
  guards/
    sandbox-tenant.guard.ts                 # 403 unless tenantId ∈ SANDBOX_TENANT_IDS
    feature-flag.guard.ts                   # 404 unless flag enabled (Reflector key)
  common/
    ces-throttler.ts                        # stricter throttler (60/min vs 300/min global)
    ces-audit.ts                            # wraps AuditService with { sandbox: true } tag
    idempotency.service.ts                  # (customerId, key) → cached response
    ces-logger.ts                           # pino child logger with { module: "ces" }

  notifications/
    customer-notifications.controller.ts    # GET/PATCH/POST list+count+read+read-all
    customer-notifications.service.ts
    notification-emitter.service.ts         # subscribes to TicketEvent + Conversation events
    notification-kinds.ts                   # CustomerNotificationKind union
  devices/
    customer-devices.controller.ts          # POST/DELETE /devices, GET /devices
    customer-devices.service.ts
    push/
      expo-push.adapter.ts                  # wraps expo-server-sdk
      push.processor.ts                     # BullMQ worker on customer-push queue
  payments/
    customer-payments.controller.ts         # POST checkout, GET :id
    customer-payments.service.ts            # delegates to existing PaymentProviderInterface
  tickets/
    customer-ticket-actions.controller.ts   # POST :id/cancel, POST :id/modify
    customer-ticket-actions.service.ts      # enforces customer-allowed state transitions
    ticket-state-machine.ts                 # which transitions a customer may request
  messages/
    customer-message.controller.ts          # POST /messages  (text + attachments)
    customer-message.service.ts             # wraps existing ConversationsService/MessagesService
  attachments/
    customer-attachments.controller.ts      # POST /uploads/presign
    customer-attachments.service.ts         # S3 presigned PUT; final read URL
  preferences/
    customer-preferences.controller.ts      # GET/PUT addresses, settings, prefs blob
    customer-preferences.service.ts
    customer-addresses.repository.ts
    customer-payment-methods.repository.ts  # tokens only; PCI scope explicitly excluded
    customer-wallet.repository.ts
  stats/
    customer-stats.controller.ts            # GET /me/stats
    customer-stats.service.ts
  catalog/
    public-catalog-full.controller.ts       # GET /public/x/services?wave=*
  realtime/
    customer-realtime.extension.ts          # extends RealtimeGateway with customer:<id> room
```

One module, one import line in `app.module.ts`:

```ts
// app.module.ts
import { CustomerExperienceSandboxModule } from "./customer-experience-sandbox/customer-experience-sandbox.module";
// ...
imports: [ /* ... */ CustomerExperienceSandboxModule ],
```

The module's `providers` array is gated internally — if `FF_CES_ENABLED === false`, the controllers register but every endpoint returns 404 via `FeatureFlagGuard`. Removing the import line entirely is the nuclear rollback.

---

## 4. Env config additions

New keys appended to [`config.ts`](../src/config/config.ts) (all `Joi.boolean().default(false)` or `Joi.string().default("")`):

```
FF_CES_ENABLED=false                    # master switch
FF_CES_NOTIFICATIONS=false
FF_CES_PUSH=false
FF_CES_PAYMENTS=false
FF_CES_TICKET_MODIFY=false
FF_CES_TICKET_CANCEL=false
FF_CES_MESSAGES=false
FF_CES_ATTACHMENTS=false
FF_CES_PREFS=false
FF_CES_STATS=false
FF_CES_CATALOG_FULL=false
FF_CES_REALTIME=false

SANDBOX_TENANT_IDS=                     # comma-sep allowlist, e.g. "qa-doha-sandbox"
SANDBOX_REQUIRE_FLAG=true               # fail-closed: refuse if flag missing

EXPO_ACCESS_TOKEN=                      # for expo-server-sdk push delivery
EXPO_PUSH_MAX_BATCH=100
EXPO_PUSH_RETRY_LIMIT=3

CES_AUDIT_VERBOSE=true                  # extra audit detail in sandbox
```

Production `.env`: every `FF_CES_*=false`, `SANDBOX_TENANT_IDS=""`. Sandbox staging `.env`: every `FF_CES_*=true`, `SANDBOX_TENANT_IDS="qa-doha-sandbox"`.

---

## 5. Sandbox tenant

Provision a new `Tenant` row at seed time:

```ts
// seed.ts addition
await prisma.tenant.upsert({
  where: { id: "qa-doha-sandbox" },
  update: {},
  create: {
    id: "qa-doha-sandbox",
    name: "Qatar Concierge — Sandbox",
    timezone: "Asia/Qatar",
    defaultLanguage: "ar",
    active: true,
  },
});
```

The sandbox tenant lives in the same DB as production data but is logically separated by `tenantId` (the existing scope on every table). Customer rows created against the sandbox tenant are clearly tagged in audit logs (`tenant: qa-doha-sandbox`) and the operator console can filter them out.

If at any point we want literal physical separation, a separate Postgres schema (`sandbox.customer_*`) is a future option — the current Prisma model design already keeps every customer table tenant-scoped, so the migration cost would be low.

---

## 6. Database — new models (additive only)

All new models live in [`schema.prisma`](../prisma/schema.prisma) but are grouped at the bottom under a `// ─── CES ──` banner so they're trivially severable. Every migration file name uses the `_ces_` segment for grep-ability.

### 6.1 Customer notifications

```prisma
enum CustomerNotificationKind {
  TICKET_CREATED
  TICKET_STATUS
  TICKET_QUOTE_READY
  PAYMENT_REQUESTED
  PAYMENT_CONFIRMED
  PAYMENT_FAILED
  CONCIERGE_MESSAGE
  VIP_OFFER
  SYSTEM
}

model CustomerNotification {
  id          String                   @id @default(cuid())
  tenantId    String
  customerId  String
  customer    Customer                 @relation(fields: [customerId], references: [id], onDelete: Cascade)
  kind        CustomerNotificationKind
  title       String
  body        String?                  @db.Text
  link        String?                  // app deep-link path, e.g. /request/TCK-...
  readAt      DateTime?
  payload     Json?
  // Delivery audit fields (push attempts, dedupe, etc.)
  pushedAt    DateTime?
  pushError   String?
  createdAt   DateTime                 @default(now())

  @@index([tenantId, customerId, readAt])
  @@index([customerId, createdAt])
  @@map("customer_notifications")
}
```

### 6.2 Customer devices (push tokens)

```prisma
enum CustomerDevicePlatform {
  IOS
  ANDROID
  WEB
}

model CustomerDevice {
  id              String                 @id @default(cuid())
  tenantId        String
  customerId      String
  customer        Customer               @relation(fields: [customerId], references: [id], onDelete: Cascade)
  platform        CustomerDevicePlatform
  expoPushToken   String
  // Reported by the FE on register:
  appVersion      String
  osVersion       String?
  deviceModel     String?
  // Server-side bookkeeping:
  lastSeenAt      DateTime               @default(now())
  disabledAt      DateTime?              // set when Expo says token is invalid
  failureCount    Int                    @default(0)
  createdAt       DateTime               @default(now())
  updatedAt       DateTime               @updatedAt

  @@unique([customerId, expoPushToken])
  @@index([tenantId, customerId])
  @@map("customer_devices")
}
```

### 6.3 Customer addresses

```prisma
enum CustomerAddressType {
  HOME
  OFFICE
  MARINA
  HOTEL
  OTHER
}

model CustomerAddress {
  id            String              @id @default(cuid())
  tenantId      String
  customerId    String
  customer      Customer            @relation(fields: [customerId], references: [id], onDelete: Cascade)
  type          CustomerAddressType
  label         String              // user-facing label, e.g. "The Pearl"
  addressLine1  String
  addressLine2  String?
  area          String?
  city          String              @default("Doha")
  country       String              @default("QA")
  lat           Float?
  lng           Float?
  notes         String?             @db.Text
  isDefault     Boolean             @default(false)
  createdAt     DateTime            @default(now())
  updatedAt     DateTime            @updatedAt
  deletedAt     DateTime?

  @@index([customerId, isDefault])
  @@map("customer_addresses")
}
```

### 6.4 Customer payment methods (tokens only — PCI scope)

```prisma
enum CustomerPaymentBrand {
  VISA
  MASTERCARD
  AMEX
  MADA
  OTHER
}

model CustomerPaymentMethod {
  id                 String                @id @default(cuid())
  tenantId           String
  customerId         String
  customer           Customer              @relation(fields: [customerId], references: [id], onDelete: Cascade)
  provider           String                // "mock" | "stripe" | "skipcash"
  providerCustomerId String                // tokenized customer ref on the provider
  providerMethodId   String                // tokenized PM ref on the provider
  brand              CustomerPaymentBrand
  last4              String                // display only — last four digits
  expMonth           Int
  expYear            Int
  holderName         String?
  isDefault          Boolean               @default(false)
  createdAt          DateTime              @default(now())
  updatedAt          DateTime              @updatedAt
  deletedAt          DateTime?

  // PCI: we NEVER store PAN, CVV, magnetic-stripe, or full track data.
  // last4 + brand are the only display fields allowed.

  @@unique([provider, providerMethodId])
  @@index([customerId, isDefault])
  @@map("customer_payment_methods")
}
```

### 6.5 Wallet (optional — feature-gated)

```prisma
model Wallet {
  id          String        @id @default(cuid())
  tenantId    String
  customerId  String        @unique
  customer    Customer      @relation(fields: [customerId], references: [id], onDelete: Cascade)
  balanceQar  Decimal       @default(0) @db.Decimal(14, 2)
  currency    String        @default("QAR")
  status      String        @default("ACTIVE")  // ACTIVE | FROZEN | CLOSED
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt

  txns        WalletTxn[]

  @@map("customer_wallets")
}

enum WalletTxnKind { TOPUP REFUND HOLD RELEASE CAPTURE ADJUSTMENT }

model WalletTxn {
  id          String        @id @default(cuid())
  walletId    String
  wallet      Wallet        @relation(fields: [walletId], references: [id], onDelete: Cascade)
  kind        WalletTxnKind
  deltaQar    Decimal       @db.Decimal(14, 2)
  reason      String
  ticketId    String?
  externalRef String?
  createdAt   DateTime      @default(now())

  @@index([walletId, createdAt])
  @@map("customer_wallet_txns")
}
```

### 6.6 Ticket customer actions (cancel / modify request log)

```prisma
enum TicketCustomerActionKind {
  CANCEL_REQUESTED
  CANCEL_CONFIRMED
  MODIFY_REQUESTED
  MODIFY_APPLIED
  MODIFY_REJECTED
}

model TicketCustomerAction {
  id          String                   @id @default(cuid())
  ticketId    String
  ticket      Ticket                   @relation(fields: [ticketId], references: [id], onDelete: Cascade)
  customerId  String
  kind        TicketCustomerActionKind
  reason      String?                  @db.Text
  payload     Json?                    // structured diff for MODIFY_REQUESTED
  decidedBy   String?                  // operator id when applied/rejected
  decidedAt   DateTime?
  createdAt   DateTime                 @default(now())

  @@index([ticketId, createdAt])
  @@map("customer_ticket_actions")
}
```

### 6.7 Idempotency cache

```prisma
model IdempotencyKey {
  id          String   @id @default(cuid())
  customerId  String
  scope       String                  // e.g. "customer:requests"
  key         String                  // client-generated UUID
  responseStatus  Int
  responseBody    Json
  createdAt   DateTime @default(now())
  expiresAt   DateTime

  @@unique([customerId, scope, key])
  @@index([expiresAt])
  @@map("idempotency_keys")
}
```

A cron drops `expiresAt < now()` rows nightly.

### 6.8 Migration plan

One migration per phase, naming `YYYYMMDDHHMMSS_ces_<phase>`:

- `*_ces_init` — IdempotencyKey, sandbox tenant seed helper
- `*_ces_notifications` — CustomerNotification + enum
- `*_ces_devices` — CustomerDevice + enum
- `*_ces_ticket_actions` — TicketCustomerAction + enum
- `*_ces_addresses` — CustomerAddress + enum
- `*_ces_payment_methods` — CustomerPaymentMethod + enum
- `*_ces_wallet` — Wallet, WalletTxn, enum

All migrations are pure `CREATE TABLE` / `CREATE TYPE`. No existing column, type, or row ever touched. Rollback per phase is `DROP TABLE` (issued via a generated `down` SQL kept alongside each migration in `docs/rollback/`).

---

## 7. Endpoint surface

All under `/v1/customer/x/`, all guarded by `[CustomerJwtGuard, SandboxTenantGuard, FeatureFlagGuard]`. Every mutation requires `Idempotency-Key` header.

### Notifications  (`FF_CES_NOTIFICATIONS`)
```
GET    /v1/customer/x/notifications?unread=true   → CustomerNotification[]
GET    /v1/customer/x/notifications/count         → { unread: number }
PATCH  /v1/customer/x/notifications/:id/read      → { ok: true }
POST   /v1/customer/x/notifications/read-all      → { ok: true }
```

### Devices / push  (`FF_CES_PUSH`)
```
GET    /v1/customer/x/devices                     → CustomerDevice[]
POST   /v1/customer/x/devices                     → register
            body: { platform, expoPushToken, appVersion, osVersion?, deviceModel? }
DELETE /v1/customer/x/devices/:id                 → unregister
```

### Payments  (`FF_CES_PAYMENTS`)
```
POST   /v1/customer/x/payments/checkout           → { sessionId, hostedUrl, provider, expiresAt }
            body: { ticketId, returnUrl, idempotencyKey }
GET    /v1/customer/x/payments/:sessionId         → { status, ticketId, amountQar, ... }
```

### Ticket actions  (`FF_CES_TICKET_CANCEL` / `FF_CES_TICKET_MODIFY`)
```
POST   /v1/customer/x/tickets/:id/cancel          → { ok: true, status: TicketStatus }
            body: { reason?: string }
POST   /v1/customer/x/tickets/:id/modify          → { ok: true, actionId }
            body: { changes: Record<string, unknown>, reason?: string }
```

### Customer messages  (`FF_CES_MESSAGES`)
Closes the "customer can't send a real message" gap. Internally calls the same `ConversationsService.openOrResume()` + `MessagesService.recordInbound()` chain that WhatsApp uses.
```
POST   /v1/customer/x/messages                    → { conversationId, messageId }
            body: { text?, attachments?: { url, mime, sizeBytes }[] }
```

### Attachments  (`FF_CES_ATTACHMENTS`)
```
POST   /v1/customer/x/uploads/presign             → { uploadUrl, headers, assetUrl, expiresAt }
            body: { filename, contentType, sizeBytes, purpose: "message"|"request"|"profile" }
```
Server-enforced limits: contentType in allowlist, sizeBytes ≤ 25 MB, per-customer hourly cap.

### Preferences  (`FF_CES_PREFS`)
```
GET    /v1/customer/x/me/preferences              → { concierge, notifications, dining, travel, ... }
PUT    /v1/customer/x/me/preferences              → merged write

GET    /v1/customer/x/addresses
POST   /v1/customer/x/addresses
PATCH  /v1/customer/x/addresses/:id
DELETE /v1/customer/x/addresses/:id
POST   /v1/customer/x/addresses/:id/set-default

GET    /v1/customer/x/payment-methods
POST   /v1/customer/x/payment-methods             → tokenize via provider, store ref
DELETE /v1/customer/x/payment-methods/:id
POST   /v1/customer/x/payment-methods/:id/set-default

GET    /v1/customer/x/wallet                      → balance + recent txns
```

### Stats  (`FF_CES_STATS`)
```
GET    /v1/customer/x/me/stats                    → { totalRequests, upcoming, completed, totalSpendQar }
```

### Full catalog  (`FF_CES_CATALOG_FULL`)
```
GET    /v1/public/x/services                      → all waves, with icon/color/category
GET    /v1/public/x/services?wave=2
```

### Realtime  (`FF_CES_REALTIME`)
- Customer sockets auto-join `customer:<customerId>` on connection (in `realtime.gateway.ts`'s `handleConnection`, behind a flag check).
- New emits:
  - `notification.created` → `customer:<id>` whenever a `CustomerNotification` is inserted
  - `ticket.updated` → `customer:<id>` (in addition to existing `ops` emit) for tickets the customer owns
  - `payment.updated` → `customer:<id>` on payment webhook
- No new socket events for operators — operator-side stays exactly as-is.

---

## 8. Notification emitter wiring

`NotificationEmitterService` lives in `notifications/notification-emitter.service.ts` and is the single seam between domain events and customer notifications.

Subscribed signals (each one feature-gated):
| Source | Event | Emits |
|---|---|---|
| `TicketsService.transition()` | `TicketStatus` change | `TICKET_STATUS` + push |
| `TicketsService.createQuote()` | quote ready | `TICKET_QUOTE_READY` + push |
| `PaymentsService.handleWebhook()` | payment confirmed | `PAYMENT_CONFIRMED` + push |
| `PaymentsService.handleWebhook()` | payment failed | `PAYMENT_FAILED` + push |
| `ConversationsService.releaseHumanTakeover()` | operator → AI handoff | `CONCIERGE_MESSAGE` (only if customer hasn't seen the conversation in 5 min) |
| `MessagesService.recordOutbound()` | operator sends | `CONCIERGE_MESSAGE` (debounced, throttled) |
| Manual admin trigger | VIP offer | `VIP_OFFER` + push |
| Internal health | system maintenance | `SYSTEM` |

The emitter:
1. Writes `CustomerNotification` row.
2. Emits socket `notification.created` to `customer:<id>`.
3. Looks up the customer's active devices (`disabledAt IS NULL`).
4. Checks `customer.preferences.notifications.<channel>` opt-out.
5. Enqueues a job on the `customer-push` BullMQ queue with the device list.

The push worker (`devices/push/push.processor.ts`) batches up to 100 tokens per Expo Push request, handles `DeviceNotRegistered` responses by setting `disabledAt`, retries with backoff on transient errors.

---

## 9. Ticket cancel/modify state machine

Customers may only request transitions allowed by `ticket-state-machine.ts`:

```ts
const CUSTOMER_ALLOWED_CANCEL_FROM: TicketStatus[] = [
  "DRAFT",
  "INFO_GATHERING",
  "READY_TO_DISPATCH",
  "QUOTED",
  "AWAITING_PAYMENT",
];

const CUSTOMER_ALLOWED_MODIFY_FROM: TicketStatus[] = [
  "DRAFT",
  "INFO_GATHERING",
  "READY_TO_DISPATCH",
  "QUOTED",
];
```

After `DISPATCHED_TO_SUPPLIER`, neither is auto-applied — the customer's request becomes a `TicketCustomerAction` row in `CANCEL_REQUESTED` / `MODIFY_REQUESTED` and a `CONCIERGE_MESSAGE` notification fires to the operator's room. Operator confirms via existing `PATCH /v1/tickets/:id/transition` (no change to operator surface).

The customer is never told "request rejected" silently — the action row carries `decidedBy`/`decidedAt`/`reason` once an operator handles it, and another notification fires.

---

## 10. Security checklist (per-endpoint)

Every CES controller must pass these checks before promotion:

| Check | How |
|---|---|
| `customerId` derived from JWT only | `req.user.customerId`; never from path/body |
| `tenantId` derived from JWT only | `req.user.tenantId`; never from path/body |
| Sandbox tenant allowlisted | `SandboxTenantGuard` runs before controller |
| Feature flag enabled | `FeatureFlagGuard` runs before controller |
| Idempotency for mutations | `Idempotency-Key` header required; `IdempotencyKey` table consulted |
| Rate-limited | `@Throttle({ ces: { ttl: 60_000, limit: 30 } })` per controller |
| Body schema enforced | `class-validator` DTO + `forbidNonWhitelisted: true` (already global) |
| Audit row written | `cesAudit.record({ action, subject, payload })` on every write |
| No PII in logs | Pino redaction already covers `req.headers.authorization/cookie`; new fields added: `phoneE164`, `email`, `last4`, `expoPushToken` |
| No cross-customer reads | every Prisma query includes `{ tenantId, customerId }` |
| Webhook signatures verified | inherited from existing PaymentsWebhookController; new push provider webhooks (if any) get same treatment |
| File upload safety | presigned URL with content-type, content-length, and per-customer hourly cap; S3 bucket policy double-enforces mime/size; virus-scan hook deferred but slot ready |
| PCI scope minimised | payment methods store provider tokens only; PAN/CVV never touch our DB; checkout opens hosted page |
| Soft-delete | `deletedAt` on rows the customer may "delete" (addresses, payment methods); never hard-delete |

---

## 11. Test plan (per phase)

For every CES feature:

1. **Unit** — service-level tests under `apps/api/src/__tests__/ces/`, e.g.:
   - `notifications.service.spec.ts` — listing, mark-read, cross-customer denial
   - `ticket-state-machine.spec.ts` — every (status × action) pair
   - `push.processor.spec.ts` — DeviceNotRegistered → disabledAt
2. **Integration** — Supertest against a Postgres test container, using the seeded sandbox tenant. Covers happy path + four denial classes (wrong tenant, missing flag, missing idempotency, cross-customer).
3. **Contract** — JSON schema generated from the controllers' DTOs is compared against the FE `contracts/` types. Mismatch fails CI.
4. **Smoke (manual)** — runbook in [`apps/api/docs/CES_SMOKE.md`](./CES_SMOKE.md) (to be authored alongside each phase): how to hit each endpoint with curl using a sandbox customer JWT.

CI gate: each phase's PR cannot merge unless its unit + integration suites are green and a smoke run against a fresh sandbox tenant is captured (curl log attached to the PR).

---

## 12. Phased delivery

Each phase ships its own PR. Each PR includes: migrations, models, module, controllers, services, tests, runbook update, contract diff against FE.

### Phase 0 — Sandbox infrastructure (3 days)
**Deliverables**
- `CustomerExperienceSandboxModule` skeleton imported into `app.module.ts`
- `SandboxTenantGuard`, `FeatureFlagGuard`, `cesAudit`, `IdempotencyService`, `cesLogger`
- Sandbox tenant seed
- `IdempotencyKey` migration
- `GET /v1/customer/x/ping` — returns `{ ok: true, tenant, flags }` for verification
**Exit**
- Flags off in prod → endpoint 404
- Sandbox tenant + flag on → 200 with diagnostics

### Phase 1 — Notifications + push + realtime (2 weeks) · unblocks FE `NotificationsSheet`
**Deliverables**
- `CustomerNotification` + `CustomerDevice` migrations
- Notification controllers + service + emitter
- `expo-server-sdk` + push processor + BullMQ queue
- `customer:<id>` realtime room + `notification.created` emit
- Subscribers: ticket transition, quote ready, payment confirmed, payment failed
**Exit**
- E2E: create a request in sandbox → BE transitions through states → FE (with `FF_CES_NOTIFICATIONS=true`) receives socket events, push, and inbox rows
- FE flag `EXPO_PUBLIC_FF_LIVE_API=true` flipped against sandbox tenant; existing tenants unaffected

### Phase 2 — Ticket actions (1 week) · unblocks Request Detail "Modify"/"Cancel"
**Deliverables**
- `TicketCustomerAction` migration + state machine + controllers + service
- Auto-cancel for pre-dispatch states; queued action for post-dispatch
- Audit + notification for every action
**Exit**
- 12 state×action unit-test pairs green
- Operator console shows queued action with reason; manual verification in sandbox

### Phase 3 — Customer payments (2 weeks) · unblocks payment flow
**Deliverables**
- `CustomerPaymentsController` + service (delegates to existing `PaymentProviderInterface`)
- Customer-scoped checkout session creation + read
- Webhook fan-out to `customer:<id>` + `CustomerNotification`
- Mock provider works end-to-end in sandbox; stripe/skipcash gated on `PAYMENT_LIVE_PROVIDERS_ENABLED`
**Exit**
- Mock payment in sandbox: FE opens hosted URL → mock confirms → socket + push + notification fires → ticket transitions

### Phase 4 — Messages + attachments (1 week) · unblocks Concierge chat send
**Deliverables**
- `POST /v1/customer/x/messages` (text + optional attachments)
- Presign endpoint with S3 policy
- Existing `recordInbound` reused; AI router unchanged
**Exit**
- FE concierge screen can send text and a photo; both appear in operator console; AI continues to process

### Phase 5 — Saved entities (1 week) · unblocks profile-detail fully
**Deliverables**
- `CustomerAddress`, `CustomerPaymentMethod`, `Wallet`, `WalletTxn` migrations + repos + controllers
- Soft-delete + default-flag semantics
- PCI-bound payment-method tokenization (mock provider in sandbox)
**Exit**
- FE profile-detail saves addresses/cards against sandbox tenant; default-flag visible in operator console

### Phase 6 — Stats + catalog (3 days)
**Deliverables**
- `GET /me/stats` (denormalised counts)
- Wave 2–4 `ServiceType` seed (already defined in `packages/shared/service-catalog.ts`)
- Optional `/public/x/services?wave=*`
**Exit**
- FE profile counters reflect real ticket data
- Catalog screen displays all 24 services from the API

### Phase 7 — Promotion (1 week)
**Deliverables**
- Move each controller from `customer-experience-sandbox/<feature>/` to `customer-portal/<feature>/`
- Drop `/x/` URL prefix
- Drop `SandboxTenantGuard` from controllers (keep `FeatureFlagGuard` for staged rollout to real tenants)
- Update FE base URLs (one constant)
- Keep CES module idle for one release as a quick-revert harness
**Exit**
- Real customers on the production tenant can use every feature
- CES module removed in the following release after a no-issue week

Calendar estimate: 3d + 14d + 7d + 14d + 7d + 7d + 3d + 7d ≈ **9 weeks** with one BE engineer. Faster with two engineers parallelising Phases 1+2 and 3+4.

---

## 13. Promotion criteria (gate per feature)

A feature graduates from sandbox to main customer-portal only when **all** are true:

- [ ] All unit + integration tests green in CI
- [ ] Smoke runbook passed against sandbox tenant (curl log captured in PR)
- [ ] Security review of the feature's controller + service (checklist above)
- [ ] Contract diff against FE matches (auto-checked in CI)
- [ ] No new lint or `tsc` errors anywhere in `apps/api/`
- [ ] Pino redaction list covers any new sensitive fields added
- [ ] AuditService records every state-changing action with `sandbox: true`
- [ ] Realtime room scoping verified (no cross-customer event leak)
- [ ] Backwards compatibility: existing operator/supplier/customer-portal routes still pass their existing tests
- [ ] Owner sign-off in PR

If any box is unchecked, the feature stays in sandbox — flag off in prod, flag on in sandbox only.

---

## 14. Rollback

Per-feature rollback (least to most destructive):

1. **Disable**: set the feature's `FF_CES_*=false` in env. Endpoints return 404 within one process restart.
2. **Tenant restrict**: clear `SANDBOX_TENANT_IDS` in prod env. All CES endpoints return 403 for any tenant.
3. **Code remove**: remove `CustomerExperienceSandboxModule` from `app.module.ts`. Routes vanish, no DB change.
4. **Schema rollback**: only required if the schema is observed to harm something. Each migration has a `docs/rollback/<migration>.sql` with the matching `DROP TABLE` / `DROP TYPE`. Tables were additive so DROP is safe.

For data already written under the sandbox tenant: deleting the sandbox tenant cascades through `onDelete: Cascade` on all CES-created models. Production tenant data is never touched.

---

## 15. Observability + audit

- All CES log entries carry `module: "ces"` and a `flag: "<feature>"` field. Pino transport routes any `module: "ces"` entry to a dedicated stream (file or otel) so the sandbox traffic can be reviewed independently.
- `AuditService.record({ ..., metadata: { sandbox: true } })` on every state-changing CES action.
- New Grafana dashboard tile (or whatever the team uses) for "CES traffic by tenant / flag" — separate from production traffic.
- A daily report (BullMQ scheduled job) emails a CSV of all CES audit rows from the previous day to the on-call engineer for the first month of each phase.

---

## 16. FE coordination

For each phase, the FE flag flip and contract change goes in the same PR series:

| BE phase | FE flag(s) to flip | FE contract delta |
|---|---|---|
| 0 | none (debug only) | `lib/api/endpoints/health.ts` — add `pingSandbox()` |
| 1 | `EXPO_PUBLIC_FF_LIVE_API`, `_FF_AUTH` (when M3 lands), `_FF_NOTIFICATIONS` | `contracts/notifications.ts` already matches; remove "BE not built" caveat |
| 2 | `_FF_LIVE_TICKETS` for cancel/modify | add `customerTicketActions.ts` endpoint |
| 3 | `_FF_PAYMENTS` | replace `endpoints/payments.ts` 404 caveat with the new `/customer/x/payments/*` route |
| 4 | `_FF_LIVE_API` for messages screen | new `customerMessages.ts` endpoint; rewrite concierge.tsx |
| 5 | (preferences sections) | new `customerAddresses.ts`, `customerPaymentMethods.ts`, `customerWallet.ts` |
| 6 | `_FF_LIVE_CATALOG` | switch to `/public/x/services` |
| 7 | base path constant changes from `/v1/customer/x/...` to `/v1/customer/...` | one-line config swap |

The FE already has typed stubs for every contract listed (see [`FE/src/lib/api/contracts/`](../../../FE/src/lib/api/contracts/)). Each BE PR includes a "contract delta" section that lists exactly which FE files (if any) need to change — typically zero, since the FE shape is the design source.

---

## 17. Out of scope (explicit)

- Operator/supplier surfaces (no changes outside CES for operators or suppliers)
- WhatsApp adapter changes
- AI orchestrator changes
- Existing customer-portal routes (`/v1/customer/tickets`, `/v1/customer/messages`, `/v1/customer/requests`, `/v1/customer/me`) — left alone until Phase 7 promotion
- Multi-tenant federation
- Backwards-incompatible schema changes
- Live (non-mock) payment providers — gated behind existing `PAYMENT_LIVE_PROVIDERS_ENABLED` env

---

## 18. Risk register

| Risk | Severity | Mitigation |
|---|---|---|
| New CES route inadvertently exposed to production tenant | Critical | `SandboxTenantGuard` defaults to deny; integration test asserts 403 for non-allowlisted tenants |
| Push token leak via logs | High | Pino redaction list includes `expoPushToken`; field-level redaction in error reporters |
| Cross-customer notification delivery | High | Every emitter call passes `customerId` from the source event, never trusts client input; assert in tests |
| Schema migration corrupts production data | High | All migrations strictly additive; staging dry-run before prod; rollback SQL pre-committed |
| Realtime customer room hijack | High | `customer:<id>` derived only from JWT in `handleConnection`; integration test asserts unauthorized customer can't subscribe |
| Idempotency cache OOM | Med | `expiresAt` TTL + nightly purge job |
| Webhook replay attacks | Med | Existing payment webhook signature check covers it; document for any future provider |
| PCI scope creep | High | Code review checklist explicitly forbids PAN/CVV storage; CI lint rule: any new column matching `/pan|cvv|cvc|track1|track2/i` fails the build |
| FE / BE contract drift mid-phase | Med | Contract test in CI compares generated JSON Schema against FE `contracts/*.ts` |

---

## Appendix A — File-by-file change list (Phase 0)

```
apps/api/src/customer-experience-sandbox/customer-experience-sandbox.module.ts  NEW
apps/api/src/customer-experience-sandbox/config/ces-flags.ts                     NEW
apps/api/src/customer-experience-sandbox/guards/sandbox-tenant.guard.ts          NEW
apps/api/src/customer-experience-sandbox/guards/feature-flag.guard.ts            NEW
apps/api/src/customer-experience-sandbox/common/ces-throttler.ts                 NEW
apps/api/src/customer-experience-sandbox/common/ces-audit.ts                     NEW
apps/api/src/customer-experience-sandbox/common/idempotency.service.ts           NEW
apps/api/src/customer-experience-sandbox/common/ces-logger.ts                    NEW
apps/api/src/customer-experience-sandbox/health/ces-ping.controller.ts           NEW

apps/api/src/app.module.ts                                                        EDIT: +1 import
apps/api/src/config/config.ts                                                     EDIT: +FF_CES_*, SANDBOX_*, EXPO_*

apps/api/prisma/schema.prisma                                                     EDIT: +IdempotencyKey model under CES banner
apps/api/prisma/migrations/<ts>_ces_init/migration.sql                            NEW
apps/api/prisma/seed.ts                                                           EDIT: +sandbox tenant upsert

apps/api/docs/CUSTOMER_SANDBOX_PLAN.md                                            NEW (this doc)
apps/api/docs/CES_SMOKE.md                                                        NEW (Phase 0 runbook)
apps/api/docs/rollback/<ts>_ces_init.sql                                          NEW

apps/api/src/__tests__/ces/sandbox-tenant.guard.spec.ts                           NEW
apps/api/src/__tests__/ces/feature-flag.guard.spec.ts                             NEW
apps/api/src/__tests__/ces/ces-ping.controller.spec.ts                            NEW
```

No file under `apps/api/src/{auth,customer-auth,customer-portal,modules,payments,realtime,...}/` is modified in Phase 0. Phase 1 onwards keeps the same discipline: changes outside `customer-experience-sandbox/` are limited to (a) the one `app.module.ts` import, (b) Prisma schema additions, (c) optional `realtime.gateway.ts` extension for customer rooms — and the realtime change is itself behind `FF_CES_REALTIME`.

---

## Appendix B — Quick decision matrix for the BE team

| Question | Answer |
|---|---|
| Do I need to change an existing controller? | **No**. Build it in CES first. |
| Do I need to alter an existing column? | **No**. Add a new table or a new column with default. |
| Can I touch a route customers/operators already use? | **No**. Phase 7 is when promotion happens. |
| Should I add the FE contract type? | **No** — it's already in `FE/src/lib/api/contracts/`. Mirror the existing shape exactly. |
| Where do I put the unit test? | `apps/api/src/__tests__/ces/<feature>.spec.ts` |
| Where do I put the integration test? | `apps/api/src/__tests__/ces-int/<feature>.int-spec.ts`, against the Postgres test container |
| Where do I document my endpoint? | In the controller JSDoc and in `apps/api/docs/CES_SMOKE.md` with a curl example |
| Where do I document the rollback? | `apps/api/docs/rollback/<migration>.sql` |
| Do I need a new Prisma migration per PR? | If your phase introduces a model, yes — one named `*_ces_<phase>` |
| Am I allowed to log a JWT or push token? | **No**. Update the Pino redaction list before merging |
