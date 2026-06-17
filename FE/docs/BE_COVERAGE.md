# FE → BE coverage matrix

Source of truth: every customer-facing feature the FE renders, mapped to the BE endpoint that backs it (or the gap, if any). Read together with [PRODUCTION_PLAN.md](./PRODUCTION_PLAN.md) and [STATUS.md](./STATUS.md).

Legend: ✅ supported · 🟨 partial · 🟥 missing on BE · 🔒 deferred (waiting on auth, M3)

## Per-screen coverage

### Splash · `app/index.tsx`
| Feature | BE | Notes |
|---|---|---|
| Brand intro | — | Static |

### Home · `app/(tabs)/home.tsx`
| Feature | BE | Notes |
|---|---|---|
| Greeting + name | 🔒 `GET /v1/customer/me` | Exists; gated on M3 |
| Time-of-day greeting | 🟥 | FE hardcodes "Good morning". Need a local time helper, not BE |
| Search field (nav-only) | — | Local |
| Quick actions | — | Nav |
| Popular services | 🟨 `GET /v1/public/wave1-services` | BE returns `{id, code, nameAr, nameEn, active, launchWave}` — no `popular` flag. FE marks popularity locally |
| Concierge CTA | — | Nav |

### Services · `app/(tabs)/services.tsx`
| Feature | BE | Notes |
|---|---|---|
| Catalog list | 🟨 `GET /v1/public/wave1-services` | BE returns **only wave-1 active** (~12). FE shows all 24 from local catalog. Wave 2–4 lives only in `packages/shared/service-catalog.ts` (not in DB) |
| Category filter | 🟥 | Categories are FE-only labels; BE schema has different categories (`booking`, `legal`, `other`) than FE (`stays`, `dining`, `property`) |
| Search box | 🟨 | FE filters locally. `/v1/search` exists but is operator-only |

### Bookings · `app/(tabs)/bookings.tsx`
| Feature | BE | Notes |
|---|---|---|
| Ticket list | 🔒 `GET /v1/customer/tickets` | Exists; `take: 200` cap, no pagination cursor |
| Tab filter (upcoming/past/cancelled) | 🟨 | Local filter on BE `status` enum. FE statuses (`confirmed`, `pending`, `inProgress`, `cancelled`, `completed`) need mapping to BE Prisma enum (`CREATED`, `ROUTED`, `ASSIGNED`, `IN_PROGRESS`, `AWAITING_PAYMENT`, `AWAITING_CUSTOMER`, `COMPLETED`, `CANCELLED`, `FAILED`) |
| Pull-to-refresh | 🟥 | Not implemented client-side; trivial |

### New Request · `app/(tabs)/new.tsx`
| Feature | BE | Notes |
|---|---|---|
| Service picker | uses catalog | — |
| Submit | 🔒 `POST /v1/customer/requests` | Schema is whitelist: `{ serviceCode, text }`. FE's structured fields (`preferredAt`, `location`, `notes`) are **discarded** — they must be folded into `text` for the AI to parse, or BE schema extended |
| Date / location pickers | 🟥 | Currently fake `<Text>` lines. Need real pickers + a new BE schema that accepts structured fields |
| Attachments | 🟥 | BE has no file upload for customer requests. Would need S3 / GCS presigned URL flow |

### Concierge · `app/concierge.tsx`
| Feature | BE | Notes |
|---|---|---|
| Read messages | 🔒 `GET /v1/customer/messages` | Exists, returns conversation feed |
| **Send text message** | 🟥 | **No customer-side send endpoint.** `POST /v1/conversations/:id/messages` is operator-only. BE design: customer "messages" are actually new requests (`POST /v1/customer/requests`) that get folded into the conversation via the AI |
| Send photo | 🟥 | No customer upload endpoint |
| Send voice note | 🟥 | No customer upload endpoint |
| Online indicator | 🟥 | Fake. No presence channel exposed to customers |
| WhatsApp CTA | — | External `wa.me` link |
| Realtime new-message events | 🟨 | Realtime gateway supports `conversation:join` for customers ([realtime.gateway.ts:83-104](apps/api/src/realtime/realtime.gateway.ts)). FE does not connect yet |

### Request detail · `app/request/[id].tsx`
| Feature | BE | Notes |
|---|---|---|
| Ticket detail | 🔒 `GET /v1/customer/tickets/:id` | Exists, customer-scoped; strips operator-private fields |
| Progress steps | 🟨 | BE has `dispatchedAt`, `inProgressAt`, `completedAt`, `cancelledAt`, plus filtered event stream — FE must derive the 4-step bar from these |
| Timeline | 🟨 `events` | BE filters `kind: { not: "NOTE" }` so customers never see operator notes ✅ |
| Concierge call | — | `tel:` deep link |
| Concierge message | — | `wa.me` link |
| **Modify request** | 🟥 | No customer-side modify endpoint. Operator `PATCH /v1/tickets/:id/...` is RBAC-protected |
| **Cancel request** | 🟥 | Same — no customer-side cancel endpoint |
| Realtime status updates | 🟨 | BE emits `ticket.updated` only to the `ops` room ([realtime.gateway.ts:127](apps/api/src/realtime/realtime.gateway.ts)). Customers would need a `customer:<id>` room to receive updates |

### Profile · `app/(tabs)/profile.tsx`
| Feature | BE | Notes |
|---|---|---|
| Name + tier | 🔒 `GET /v1/customer/me` | Tier is not in BE shape; would need `loyalty_tier` field |
| **Stats (requests / upcoming / completed)** | 🟥 | Hardcoded `18 / 3 / 15`. No `/customer/me/stats` endpoint. Could derive client-side from `/customer/tickets` but expensive |
| Language toggle | 🔒 `PATCH /v1/customer/me { language }` | Endpoint exists; FE persists locally only |

### Menu drawer · `app/menu.tsx`
| Feature | BE | Notes |
|---|---|---|
| All entries | — | Nav-only |
| "Notifications" entry → settings | 🔒 `/profile-detail/notifications` | Toggle persistence is BE 🟥 (see below) |

### Notifications inbox (NEW: pull-up sheet) · `src/components/NotificationsSheet.tsx`
| Feature | BE | Notes |
|---|---|---|
| List notifications | 🟥 | **BE has no customer notifications.** `Notification` Prisma model has `operatorId` FK only ([schema.prisma:732](apps/api/prisma/schema.prisma)). Endpoints `/v1/notifications*` require operator JWT + RBAC role. FE uses mock data |
| Unread count badge | 🟥 | Same — derives from mock |
| Mark one read | 🟥 | — |
| Mark all read | 🟥 | — |
| Realtime delivery | 🟥 | No `notification.created` event ever emitted to a `customer:<id>` room |

### Profile detail · `app/profile-detail/[section].tsx`
| Section | BE | Notes |
|---|---|---|
| Preferences (concierge style / car / dining / travel) | 🟨 | Could store in `customerSelf.preferences` JSON via `PATCH /v1/customer/me`. FE currently keeps in local state only |
| Private notes | 🟨 | Same — `preferences.notes` |
| Saved addresses | 🟥 | **No `CustomerAddress` model.** Could nest in `preferences.addresses` JSON, or add a real model |
| Payment methods | 🟥 | **No `CustomerPaymentMethod` model.** Payment provider tokenization missing too |
| Wallet balance | 🟥 | No wallet entity at all |
| Notification toggles (WhatsApp / booking / payment / VIP / quiet hours) | 🟥 | Would need `preferences.notifications` JSON + BE respect for opt-outs in dispatch |
| Help / FAQ | — | Static |
| App lock / location / privacy | — | Device-only |
| Sign out | 🔒 `POST /v1/customer/auth/logout` | Exists |

### Realtime (cross-cutting)
| Channel | BE | Notes |
|---|---|---|
| Conversation messages | 🟨 | `conversation:join` accepts customer JWT; events `message.created`, `conversation.takenover` emitted to `conv:<id>` |
| Ticket updates | 🟥 | `ticket.updated` only sent to `ops` — needs an additional emit to `customer:<customerId>` |
| Notifications | 🟥 | No notification channel for customers |
| Presence | 🟥 | No presence indicators |

### Payments
| Feature | BE | Notes |
|---|---|---|
| Customer-side checkout | 🟥 | `POST /v1/payments/checkout` is operator-only (`@Roles(ADMIN, MANAGER, OPERATOR)`). Need new `POST /v1/customer/payments/checkout` |
| Payment status read | 🟥 | No customer-scoped read endpoint |
| Return URL handler | — | FE-side deep link |
| Wallet / saved cards | 🟥 | Models don't exist |

### Push notifications (cross-cutting)
| Feature | BE | Notes |
|---|---|---|
| Device token registration | 🟥 | **No `CustomerDevice` / `PushToken` model**; no endpoint |
| Send push on ticket update | 🟥 | — |
| Send push on quote ready | 🟥 | — |
| Send push on payment confirmed | 🟥 | — |

---

## Summary — what the BE needs to build for the FE to be production-ready

Priority order (after auth lands):

### P0 — required for core customer flow
1. **`/v1/customer/tickets/:id/cancel`** — customer cancel within allowed states
2. **`/v1/customer/tickets/:id/modify`** — or document that all changes go through the AI conversation
3. **Emit `ticket.updated` to `customer:<id>` socket room** — small one-line addition in [realtime.gateway.ts:127](apps/api/src/realtime/realtime.gateway.ts)

### P1 — notifications surface
4. **`CustomerNotification` model** mirroring `Notification` but on `customerId` FK
5. **`/v1/customer/notifications` controller** (`GET`, `GET count`, `PATCH :id/read`, `POST read-all`) mirroring [notifications.controller.ts](apps/api/src/modules/notifications/notifications.controller.ts)
6. **`NotificationEmitter`** hooks in: ticket status transitions, quote ready, payment events, conversation messages → write a `CustomerNotification` AND emit a socket event
7. **`CustomerDevice` model + `POST /v1/customer/devices`** for Expo push tokens; integrate with Expo Push Service

### P2 — payments
8. **`POST /v1/customer/payments/checkout`** — opens hosted-checkout session for the customer
9. **`GET /v1/customer/payments/:id`** — read-only status
10. **Provider webhook → emit `payment.updated` to `customer:<id>`**

### P3 — preferences + addresses + cards
11. **Extend `customerSelf.preferences` JSON or add `CustomerAddress` model**
12. **`CustomerPaymentMethod` model + tokenized add-card flow**
13. **Respect `preferences.notifications.*` in NotificationEmitter and WhatsApp dispatch**

### P4 — wave 2–4 catalog
14. **Seed `ServiceType` rows for wave 2–4** so `/public/wave1-services` (or a new `/public/services?wave=*`) can return the full catalog
15. **Add `popular` flag (or compute it) on `ServiceType`** so FE doesn't hand-curate

### P5 — derived data
16. **`GET /v1/customer/me/stats`** — `{ totalRequests, upcoming, completed }` to back the profile counters

---

## What the FE has already built on speculation (will hot-swap when BE lands)

Every item above with a 🟥 has a typed contract and an endpoint stub in [src/lib/api/](FE/src/lib/api):

- `contracts/customer.ts` — ticket modify / cancel signatures TODO
- `contracts/notifications.ts` — `CustomerNotification`, `CustomerNotificationKind`, `CustomerNotificationCount`
- `contracts/payments.ts` — `CheckoutRequest`, `CheckoutSession`, `PaymentStatus`
- `endpoints/customerNotifications.ts` — all four routes wired
- `endpoints/payments.ts` — `startCheckout()` flagged as not-yet-existing
- `hooks/useNotifications.ts` — serves mock data until `flags.liveApi && flags.auth`, then live

Wiring effort once BE lands: typically one constant flip (`flags.liveApi`) + a 1-line per endpoint sanity check.
