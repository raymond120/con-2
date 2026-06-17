# Qatar Concierge Mobile — Production Readiness Plan

Owner: FE team · Status: draft · Scope: turn the current mocked Expo prototype into a production-grade customer app with a clean BE contract, observability, and security primitives.

This plan is opinionated. It assumes a senior team with one release cadence (EAS Update), CI on every PR, and the BE running at parity with `apps/api`. It defers the authentication implementation to a later workstream (see §11) but leaves seams ready.

---

## 0. North star

A customer can open the app, browse the live service catalog, authenticate (later), submit a real concierge request, watch it progress in real time, pay, and contact concierge — in Arabic or English, on iOS, Android, and the public web build, on phone and tablet, online and degraded-network, with PII-safe logs and a measurable error budget.

Definition of "production ready" (exit criteria):

1. Zero mock data on user-visible screens; every list/detail screen renders from the typed API client or a typed offline cache.
2. Crash-free sessions ≥ 99.5 % weekly; p95 cold start ≤ 2.5 s on a mid-range Android.
3. All BE contracts are typed end-to-end with no `any` at the network boundary.
4. All network errors funnel through one taxonomy and one user-visible error surface.
5. Locale + theme + auth state persist across cold starts.
6. RTL renders correctly on iOS *and* Android (text alignment, gesture direction, icons).
7. WCAG AA: 4.5:1 body, 3:1 large text, every actionable element has a label.
8. EAS Build pipeline green for `ios`, `android`, and `web`, with separate `development`, `preview`, `production` profiles.
9. Logger redacts PII, ships breadcrumbs with every crash, and never logs auth tokens.
10. Security checklist (§10) all green.

---

## 1. Workstreams

| # | Workstream | Owner | Blocks | Done when |
|---|---|---|---|---|
| W1 | Config + env | FE platform | — | Per-env base URL, validated env, feature flags |
| W2 | API contract + client | FE platform | W1 | Typed DTOs, axios client w/ interceptors, error taxonomy, hooks scaffolded, **not consumed yet** |
| W3 | Logger + audit | FE platform | — | Structured logger, ring buffer, screen audit, dev overlay |
| W4 | Security primitives | FE platform | W1 | SecureStore wrapper, device-id, client rate limiter |
| W5 | Auth (DEFERRED) | TBD | W2, W4 | OTP flow, cookie/Bearer transport decided, session refresh |
| W6 | Service catalog sync | FE app | W2 | Catalog fetched from `/v1/public/wave1-services`, local metadata join, `legal_services` added |
| W7 | Tickets / Bookings live | FE app | W2, W5 | Bookings + Request Detail from `/v1/customer/tickets[/:id]`, status mapping, realtime gateway |
| W8 | New Request live | FE app | W2, W5, W6 | Real form (date picker, places, validation), submit via `POST /v1/customer/requests` |
| W9 | Payments | FE app + BE | W2, W5 | New BE customer-checkout endpoint, webview/SCA handoff, return URL deep link |
| W10 | Notifications | FE app + BE | W5 | `expo-notifications` token registration, BE delivery, in-app handler, badge counts |
| W11 | UX polish + RTL | FE app | W3 | Theme cleanup, tablet/web layouts, a11y pass, contrast fixes, animated switch, real loaders/empty states |
| W12 | Observability + crash | FE platform | W3 | Sentry (or equivalent) wired w/ release versioning, source maps uploaded by EAS, key user funnels instrumented |
| W13 | Release engineering | FE platform | W1, W12 | EAS profiles, OTA updates channel strategy, app store metadata, privacy nutrition labels |
| W14 | Quality gates | FE platform | W2 | ESLint, Prettier, tsc --noEmit, Jest + RTL, Maestro smoke flows, GitHub Actions CI |

---

## 2. Milestones

**M1 — Platform foundations (this PR)** · W1 + W2 (scaffold) + W3 + W4 + dev overlay
*Output: env layer, API client + contracts + hooks (not consumed), logger w/ audit, secure-store wrapper, dev-only overlay. Auth and screen wiring deferred.*

**M2 — Catalog + UX cleanup** · W6 + W11 (partial)
*Replace `src/data/services.ts` with the live BE catalog (joined with local icon/image map). Add `legal_services`. Fix the 23/24 drift. Persist locale, auto-detect device locale. Drop `maxWidth: 430` mobile lock on tablet/web.*

**M3 — Auth** · W5
*Decide cookie vs Bearer. If cookie, switch web to `withCredentials` and native to manual cookie via interceptor; if Bearer, store in SecureStore. Build OTP request + verify screens.*

**M4 — Tickets live** · W7 + W10
*Bookings list + Request detail. Socket.IO gateway for live status. Notification permissions + token registration.*

**M5 — New Request live** · W8
*Real date picker, location picker, required-field validation, multipart attachments, optimistic UI.*

**M6 — Payments** · W9
*Build BE customer checkout endpoint, in-app browser handoff, deep-link return, idempotency.*

**M7 — Release** · W12 + W13 + W14
*Sentry, EAS profiles, store submission.*

Estimated calendar: M1 1 wk · M2 1 wk · M3 2 wk · M4 2 wk · M5 1 wk · M6 2 wk · M7 1 wk. Two engineers, parallel where possible.

---

## 3. Architecture (target)

```
app/                       expo-router screens (presentation only)
src/
  components/              dumb UI primitives
  features/                feature folders (catalog, tickets, requests, ...)
    <feature>/
      api.ts               re-exports the slice of lib/api this feature uses
      hooks.ts             feature-specific React Query hooks
      screens/             feature screens (lifted out of app/ over time)
      components/          feature-private components
  lib/
    api/                   transport, contracts, endpoints, hooks
      client.ts            axios instance + interceptors
      config.ts            base URL + timeouts + retry policy
      errors.ts            AppError taxonomy
      contracts/           BE-mirrored types (zod schemas optional)
      endpoints/           one file per BE controller area
      hooks/               React Query hooks per endpoint
      index.ts             public surface
    logger/                logger, transports, breadcrumbs, screen audit
    security/              secure-store, device-id, client rate limiter
    i18n/                  locale + RTL utilities
  store/                   zustand stores (persisted via SecureStore where sensitive)
  theme/                   tokens
  devtools/                dev-only UI (overlay, debug screens)
docs/
  PRODUCTION_PLAN.md       this document
  RUNBOOK.md               on-call procedures (post-M7)
```

Rule: screens must only depend on `components/`, `features/<f>/hooks`, `lib/i18n`, `theme`. They must not import axios, `lib/api/client`, `lib/logger/transports`, or `lib/security/secureStore` directly. Boundaries are enforced by ESLint `no-restricted-imports`.

---

## 4. Connection layer (M1 — this PR)

The connection layer is built and self-contained. **No screen consumes it yet** — that's M2+. Building it now de-risks the contract and lets the BE team review.

### 4.1 Contracts

Typed DTOs mirror what the BE actually returns. The Nest API uses `class-validator` + Zod; we mirror only the *response* shape on the FE (we don't import Nest types) so the BE can keep its own internal representation.

Files in `src/lib/api/contracts/`:
- `common.ts` — `ISODate`, `Cursor`, `Page<T>`, `Money`, etc.
- `public.ts` — `PublicServiceType`
- `customer.ts` — `CustomerSelf`, `Ticket`, `TicketDetail`, `Conversation`, `Message`
- `payments.ts` — `CheckoutSession`, `PaymentStatus` (intentionally marked TODO — current BE endpoint is operator-only)
- `auth.ts` — `OtpRequest`, `OtpVerify`, `SessionMeta` (stubbed; deferred)

### 4.2 Endpoints

Files in `src/lib/api/endpoints/`, one per BE controller. Every function returns a typed value and never `any`. Every function has a short JSDoc citing the BE route.

### 4.3 Hooks

Files in `src/lib/api/hooks/`. React Query keys are derived via `queryKeys.ts` to avoid stringly typing. Hooks expose `data`, `error: AppError`, `isLoading`. Mutations return `mutate` with optimistic-update helpers where they make sense.

### 4.4 Error taxonomy (`src/lib/api/errors.ts`)

```
AppError
├── NetworkError       no response (offline, DNS, timeout)
├── ApiError           HTTP 4xx/5xx with a parsed body
│   ├── AuthError      401/403 (session expired or forbidden)
│   ├── ValidationError 400/422 with field errors
│   ├── NotFoundError  404
│   ├── ConflictError  409
│   ├── RateLimitError 429 (carries retry-after)
│   └── ServerError    5xx
└── UnknownError       anything else, with the original error attached
```

Every error carries `requestId` and `endpoint`. Screens render off `AppError`'s `userMessage()` which is locale-aware.

### 4.5 Interceptors

Request interceptor:
- Inject `x-request-id` (uuid v4)
- Inject `x-client` = `qatar-concierge-mobile/<version>` (`Constants.expoConfig.version`)
- Inject `Accept-Language` from `usePreferencesStore`
- Inject `Authorization` IF a session token exists (auth deferred — slot is wired but empty)
- Start a logger breadcrumb with method+url and a timestamp

Response interceptor:
- Close the breadcrumb with status + duration
- Log slow requests (>1.5 s) at `warn`
- Map errors → `AppError` via `errors.ts`
- Trigger session-refresh hook on 401 (slot empty for now)

Retry policy:
- GETs: 2 retries with exponential backoff (200ms, 800ms) on `NetworkError` and 5xx only
- Non-idempotent verbs: zero retries (consumer must use idempotency keys)

Timeout: 15 s default, overridable per call.

### 4.6 What's intentionally NOT in this PR

- Auth flow (M3)
- Realtime / Socket.IO (M4)
- Offline cache hydration (M4+)
- File upload presigning (M5+)
- Sentry transport in the logger (M7)

---

## 5. Logger + audit (M1)

`src/lib/logger/` ships now and is wired into the root layout immediately, so we can see screens, navigation, network, and user actions during the rest of the build-out.

### 5.1 Surface

```ts
import { log } from "@/lib/logger";
log.debug("scope", "message", { meta })
log.info("scope", "message", { meta })
log.warn("scope", "message", { meta })
log.error("scope", "message", error, { meta })
```

`scope` is a short kebab tag (`api`, `nav`, `auth`, `payments`, …). All entries carry `ts`, `level`, `scope`, `msg`, `data`, `requestId?`, `userId?`, `sessionId`, `appVersion`, `platform`.

### 5.2 Transports

- `consoleTransport` — pretty colored output in dev (`__DEV__` only)
- `memoryTransport` — fixed-size ring buffer (default 500 entries) backing the dev overlay
- `remoteTransport` — placeholder, no-op for now; will become Sentry breadcrumbs + log batches in M7

Transports are pluggable; production builds disable `consoleTransport` and reduce the memory buffer to 100.

### 5.3 Redaction (`redact.ts`)

A small allow/deny system. Anything matching `phone`, `email`, `token`, `password`, `secret`, `authorization`, `cookie`, `code` (OTP) in keys is replaced with `"[REDACTED]"`. Strings matching E.164 or known-token regexes are scrubbed everywhere.

### 5.4 Breadcrumbs

A separate ring buffer of compact (scope, message, ts) tuples, capped at 50, attached to every `error` log and (later) every Sentry crash. Cheap to write, expensive to lose.

### 5.5 Screen audit

A small component mounted in `app/_layout.tsx` listens to expo-router's `usePathname()` / `useSegments()` and emits:
- `log.info("nav", "screen", { from, to, durationMs })`
- pushes a breadcrumb `nav: A → B`

This is how we see screens for the rest of the build-out.

### 5.6 Dev overlay (`src/devtools/LoggerOverlay.tsx`)

A floating toggle (only in `__DEV__`) that opens a modal with:
- Live log stream (filterable by level + scope)
- Breadcrumb trail
- Screen audit timeline
- "Copy to clipboard" for the current buffer

Never rendered in production builds.

---

## 6. Security primitives (M1)

- `src/lib/security/secureStore.ts` — typed wrapper around `expo-secure-store` with sane defaults (`WHEN_UNLOCKED_THIS_DEVICE_ONLY` keychain access), JSON serialization, and a `memoryFallback` for the web build (warning logged on use).
- `src/lib/security/deviceId.ts` — generate-once UUID stored in SecureStore; included as `x-device-id` on every request, surfaced in logs.
- `src/lib/security/rateLimit.ts` — client-side token bucket; protects against accidental tap storms (e.g., submitting a new request three times because the network is slow).

Auth-specific helpers (refresh, key rotation) land in M3.

---

## 7. UX / RTL / a11y (M2 + M11)

### 7.1 Theming
- Consolidate hex literals into `theme/colors.ts` (no `#E8D7C6` sprinkled across files)
- Pick a 4 pt type scale; remove fractional font sizes (12.5, 13.25, …)
- Normalize radii to 12/16/20/24/28
- Define a single `shadows.cardSm` / `shadows.cardMd` / `shadows.cta` set

### 7.2 RTL
- Drop manual `flexDirection: rowDirection(locale)` everywhere — use `I18nManager.forceRTL(true)` on locale change + native flex flips
- Replace `MoveLeft`/`MoveRight` swap with a single chevron that flips via `transform: scaleX(-1)` in RTL
- Move `writingDirection` out of inline styles (no-op on Android) and rely on `I18nManager`

### 7.3 Tablet / web
- Drop `maxWidth: 430` on `Screen`, `splash`, and `BottomTabBar` except behind `Platform.OS === "web" && width < 480`
- Build a two-pane tablet layout for `/services` and `/bookings` (list + detail)

### 7.4 a11y
- `accessibilityRole` + `accessibilityLabel` on every `IconButton` (consume it as a required prop)
- Replace custom toggle with `<Switch>` (animated, has proper a11y semantics)
- Fix `textMuted` (#A29B94 on cream) and gold-on-cream contrast failures
- Audit all `numberOfLines` placements; ensure long Arabic strings don't clip

### 7.5 Empty / loading / error states
- `Screen` to accept `state="loading" | "empty" | "error"` props with default UIs
- Pull-to-refresh on all list screens (`RefreshControl`)
- `KeyboardAvoidingView` on every form screen

---

## 8. Performance budget

- Cold start p95 ≤ 2.5 s on a 2021-tier Android
- Time-to-interactive on Home ≤ 1.2 s
- Bundle size ≤ 8 MB iOS, ≤ 10 MB Android (Hermes + ProGuard)
- No screen renders > 16 ms median frame; long lists use `FlatList` with `getItemLayout`
- All remote images go through `expo-image` with `cachePolicy="memory-disk"` and explicit width/height (no Unsplash hot-links in production — bundled or own CDN)

---

## 9. Offline + resilience

- React Query persister via `@tanstack/query-async-storage-persister` (storage = MMKV or SecureStore for sensitive)
- Mutations queued via `MutationCache.onError` retry on reconnect
- `NetInfo` banner via a tiny `ConnectivityProvider`
- Idempotency keys on every non-GET mutation (uuid stored until ack)

---

## 10. Security checklist

| Item | Status today | Owner | Done when |
|---|---|---|---|
| HTTPS-only `apiBaseUrl` in production | ❌ http localhost in app.json | W1 | env-validated, `https://` enforced in `production` profile |
| Token storage in SecureStore (never AsyncStorage) | n/a (no auth) | M3 | done in auth workstream |
| No tokens in logs (redaction) | n/a | W3 | redaction list includes `authorization`, `cookie`, `token`, `code` |
| Cert pinning (iOS/Android) | ❌ | M3 | pinned via expo-trust-kit or RN config plugin |
| Jailbreak/root detection (warn-only) | ❌ | M3 | `expo-device` + heuristics, log only |
| Deep-link allowlist | ❌ | M6 | only `qatarconcierge://` schemes accepted; payment return validated |
| CSP for web build | ❌ | M7 | `next.config.js` or static headers |
| 3rd-party SDK audit | ❌ | M7 | one-page list with purpose + data sent |
| PII inventory | ❌ | M2 | doc of what we collect, where it goes |
| Privacy policy + ATT prompt | ❌ | M7 | store-ready |
| App Transport Security strict | partial | M7 | no exceptions in iOS Info.plist |
| Android `usesCleartextTraffic=false` | default | M7 | verified in EAS prebuild |
| OWASP MASVS L1 sweep | ❌ | M7 | checklist signed |
| Secret scanning in CI | ❌ | W14 | gitleaks on PRs |
| Dependency vulnerability scan | ❌ | W14 | `npm audit` + Snyk in CI |
| Telemetry opt-out | ❌ | M7 | settings toggle, persisted |

---

## 11. Auth — deferred, but slot-ready

We are not building auth in this PR. The connection layer leaves clean seams:

- `client.ts` interceptor reads a token via `getAccessToken()` from `lib/security/session.ts` (returns `null` for now).
- 401 response → `onUnauthenticated()` callback hook (no-op for now).
- `endpoints/customerAuth.ts` is a typed stub with the BE shape, ready to call.
- `SecureStore` wrapper is ready to hold tokens.

When the auth workstream starts, the decision matrix is:
1. **Cookie + CSRF (matches current BE).** Pros: BE already does this for web. Cons: native cookie handling is brittle; need a custom `CookieManager` and `withCredentials: true`. Web build benefits automatically.
2. **Bearer + refresh (recommended for native).** Pros: standard, no cookie plumbing. Cons: requires BE to issue a Bearer alongside the cookie or behind a `client_type=mobile` flag.

Either way, OTP-only — `POST /v1/customer/auth/request-otp` → `/verify-otp` is already implemented BE-side.

---

## 12. Telemetry + crash (M7)

- Sentry RN SDK; `dsn` from env; release = `${name}@${version}+${buildNumber}`
- Source maps uploaded via EAS post-build hook
- Logger `remoteTransport` becomes Sentry `addBreadcrumb` + `captureMessage` for `warn`+
- Unhandled promise rejection + global error handler routed through `log.error`
- Funnels instrumented: `app_open`, `signin_started/completed/failed`, `request_submitted`, `payment_started/completed/failed`

---

## 13. Release engineering (M7)

EAS profiles in `eas.json`:
- `development` — dev client, `EXPO_PUBLIC_API_BASE_URL=http://<lan-ip>:4000/v1`, logger console on
- `preview` — internal QA, staging API, OTA channel `preview`
- `production` — store builds, prod API, OTA channel `production`, source maps uploaded

Versioning: SemVer; `version` in app.json is user-facing; `runtimeVersion: { policy: "fingerprint" }`. Build number auto-incremented by EAS.

App Store: privacy nutrition labels, screenshots in EN + AR (rtl), age 4+, category Lifestyle.

Play Store: data safety form, screenshots EN + AR, content rating questionnaire.

---

## 14. Quality gates / CI (W14)

`.github/workflows/fe.yml`:
1. `pnpm install --frozen-lockfile`
2. `pnpm -F qatar-concierge-mobile typecheck`
3. `pnpm -F qatar-concierge-mobile lint`
4. `pnpm -F qatar-concierge-mobile test`
5. `gitleaks detect`
6. `npm audit --omit=dev --audit-level=high`
7. EAS preview build on PR label `eas-preview`

Local hooks via `husky` + `lint-staged`: prettier on staged, eslint on staged, typecheck on `pre-push`.

---

## 15. Risk register

| Risk | Severity | Mitigation |
|---|---|---|
| BE contract drift mid-build | High | M1 freezes contracts in `contracts/`; BE team reviews PR; weekly diff against `apps/api` |
| Realtime gateway changes shape | Med | Wrap socket events in a `mapServerEvent` adapter; contract test |
| Apple rejects WhatsApp-only "support" UX | Med | Add native chat (M4+) or escalate as concierge call |
| Cookie auth incompatible with mobile in M3 | Med | Plan B: BE issues Bearer for `x-client: mobile` |
| RTL breaks third-party views (date picker, browser) | Med | Use `expo-localization` + `I18nManager.forceRTL`; verify on real devices |
| Unsplash blocks our CDN traffic | Low (today)/High (prod) | Move to own CDN before M7 |
| Single-locale ICU plural fallback | Low | Add `intl-messageformat` in M2 if any plural keys appear |

---

## 16. Definition of done — per workstream PR

Every PR closing a workstream item must include:
- Updated types + tests
- `docs/` entry if there's a contract or operational change
- Screenshot or screen recording for UI changes (EN + AR)
- Logger output snippet showing the new surface
- A11y check note (`accessibilityRole`, contrast, dynamic type)
- Bundle-size diff if the change adds a dependency

---

## 17. Out of scope (explicit)

- Operator/supplier mobile experience
- Web operator console
- Multi-tenant white-label
- Loyalty/gamification
- Crypto payments

---

## 18. Appendix — current FE → BE alignment gaps (from audit)

| Gap | Fix in |
|---|---|
| `mobileApi` never imported by any screen | M2+ replace mocks |
| `apiBaseUrl: http://localhost:4000/v1` hardcoded | W1 (this PR) |
| `POST /v1/customer/requests` payload mismatch (FE sends extra fields, BE has `forbidNonWhitelisted`) | W2 contract fix (this PR); M5 wiring |
| `POST /v1/payments/checkout` is operator-only | W9: build customer endpoint BE-side |
| Catalog drift (23 FE vs 24 BE; missing `legal_services`; different categories) | M2 |
| No auth wiring; no SecureStore use | M3 |
| Realtime gateway not connected | M4 |
| Notifications dep installed, not initialised | M4 |
| Locale defaults to `ar`, not persisted, device locale ignored | M2 |
| `expo-localization` declared, never imported | M2 |
| `maxWidth: 430` on every screen | M2 / M11 |
| Custom toggle has no a11y semantics, no animation | M11 |
| Many a11y label gaps + contrast failures | M11 |
| Unsplash hot-linked splash + service images | M11 / M13 |
| No CI, no tests, no lint | W14 |
