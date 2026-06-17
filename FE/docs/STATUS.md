# Production Plan — Status

Live tracker for [PRODUCTION_PLAN.md](./PRODUCTION_PLAN.md). Updated 2026-05-23.

Legend: ✅ done · 🟨 partial · 🟥 blocked · ⬜ pending

## Milestones

| ID | Workstream | Status | Notes |
|---|---|---|---|
| M1 | Platform foundations | ✅ | env + flags, API contracts, axios client + interceptors + retry/redaction/error taxonomy, endpoints + React Query hooks, logger + breadcrumbs + screen audit, secure-store, device-id, dev overlay |
| M2 | Catalog + UX cleanup | 🟨 | Catalog drift fixed (24 services, `legal_services` added, `legal` category, dynamic count). Locale auto-detect + SecureStore persist. Tablet/web `maxWidth` dropped. Live-catalog hook gated on `flags.liveCatalog` — flip to wire BE catalog into UI. |
| M3 | Auth | 🟥 | Per instruction, deferred. Seams exist: `getAccessToken()` in client interceptor, `setOnUnauthenticated` callback hook, OTP endpoint stubs. Auth UI not built. |
| M4 | Tickets live | 🟥 | Blocked on M3. Hooks (`useCustomerTickets`, `useCustomerTicket`, `useConversation`) exist and are flag-gated. Status union mapped to BE Prisma enum in `contracts/customer.ts`. |
| M5 | New Request live | 🟥 | Blocked on M3. `useSubmitRequest` ready with idempotency-key + token-bucket protection. BE payload contract fixed (`{ serviceCode, text }` only). |
| M6 | Payments | 🟥 | Blocked on BE: customer checkout endpoint does not exist (`/v1/payments/checkout` is operator-only). `endpoints/payments.ts` shaped for `/v1/customer/payments/checkout` once BE PR lands. |
| M7 | Release engineering | 🟨 | `eas.json` profiles, `.env.example`, Sentry seam wired off `env.SENTRY_DSN` (SDK not installed yet — `// SENTRY:` markers in `lib/observability/sentry.ts`). Pending: install SDK, upload sourcemaps, store metadata. |

## Workstreams

| ID | Status | Notes |
|---|---|---|
| W1 Config + env | ✅ | `lib/env.ts` validates HTTPS in prod; reads `EXPO_PUBLIC_*`; freezes. |
| W2 API client + contracts | ✅ | `lib/api/` self-contained behind one barrel. ESLint forbids axios/secure-store direct imports outside this layer. |
| W3 Logger + audit | ✅ | Live in dev overlay; PII redaction; breadcrumb trail; screen audit emits `nav` events. |
| W4 Security primitives | ✅ | SecureStore wrapper, persistent device-id, token-bucket rate limiter. Auth helpers stubbed (M3). |
| W5 Auth | 🟥 | Deferred. |
| W6 Catalog sync | 🟨 | Local catalog matches BE codes (24/24). Live hook ready. Wiring is a one-line flag flip plus joining BE shape with the icon/image map. |
| W7 Tickets live | 🟥 | Blocked on M3. |
| W8 New Request live | 🟥 | Blocked on M3. |
| W9 Payments | 🟥 | Blocked on BE. |
| W10 Notifications | 🟨 | **FE inbox sheet shipped** (bell-tap pull-up, unread badge, mark-read, mark-all-read, deep-link to settings, EN/AR). Live data behind mock until BE customer-notifications endpoint exists. `expo-notifications` push registration still pending (M4). See [BE_COVERAGE.md](./BE_COVERAGE.md). |
| W11 UX polish + RTL | 🟨 | Critical fixes shipped: native `Switch`, a11y labels on every IconButton/Header/TabBar, contrast tokens fixed, tablet/web layout unblocked, `KeyboardAvoidingView` on form Screen, `pointerEvents` deprecation fixed, fake search input replaced. Pending: real splash hero (currently Unsplash hot-link), `I18nManager.forceRTL` for native RTL, 4-pt type scale cleanup, two-pane tablet layouts. |
| W12 Observability + crash | 🟨 | Sentry seam wired; SDK install pending. |
| W13 Release engineering | 🟨 | EAS profiles in place; store metadata, OTA channel, sourcemap upload pending. |
| W14 Quality gates | ✅ | ESLint, Prettier, Jest, redact tests, GH Actions workflow (`typecheck`, `lint`, `test`, gitleaks). |

## Security checklist deltas since plan-write

| Item | Status |
|---|---|
| HTTPS-only baseURL in production | ✅ enforced in `env.ts` |
| No tokens in logs | ✅ `redact.ts` strips Authorization/Bearer/JWT/Cookie/OTP/email/phone |
| SecureStore for sensitive data | ✅ wrapper ready (M3 will use it) |
| Idempotency keys on mutations | ✅ wired via axios `idempotencyKey` config |
| Client rate limiting | ✅ token buckets per sensitive endpoint |
| Per-env API base URL | ✅ via `EXPO_PUBLIC_API_BASE_URL` + `eas.json` |
| Cert pinning | ⬜ M3/M7 |
| CSP for web | ⬜ M7 |

## File map (added in this stream)

```
FE/
  docs/
    PRODUCTION_PLAN.md
    STATUS.md
  eas.json
  .env.example
  .eslintrc.json
  .prettierrc
  .prettierignore
  jest.config.js
  jest.setup.js
  .github/workflows/fe-ci.yml
  src/
    lib/
      env.ts
      featureFlags.ts
      api/                   # full barrel (client, contracts, endpoints, hooks)
      logger/                # logger, transports, breadcrumbs, screenAudit, redact
      security/              # secureStore, deviceId, rateLimit, session
      observability/sentry.ts
      logger/__tests__/redact.test.ts
    devtools/LoggerOverlay.tsx
```

## Blocked items checklist (when M3 lands)

- [ ] Pick cookie vs Bearer transport (see `PRODUCTION_PLAN.md §11`)
- [ ] Build `app/(auth)/phone.tsx` + `app/(auth)/otp.tsx`
- [ ] Wire `setAccessToken` after `verifyOtp`
- [ ] Wire `setOnUnauthenticated` to navigate to `/(auth)/phone`
- [ ] Flip `EXPO_PUBLIC_FF_AUTH=true` in `preview` profile

## Blocked items checklist (when BE customer checkout lands)

- [ ] Confirm path: `/v1/customer/payments/checkout`
- [ ] Verify request body shape against `contracts/payments.ts`
- [ ] Wire deep-link return URL `qatarconcierge://payments/return`
- [ ] Add allowlist check on deep-link return params
