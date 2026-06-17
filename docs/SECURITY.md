# Security Architecture

The system handles VIP customer data, financial transactions, and direct customer communication. Security is non-negotiable.

## 1. Identity & access

### Operator authentication
- Email + password (bcrypt cost 12) **plus** mandatory TOTP 2FA for any operator with ticket-write permission.
- Sessions are JWTs (short-lived 15 min access, 30-day refresh) signed with rotated keys (kid header).
- Refresh tokens are stored in `OperatorSession` (one row per device) and revoked on logout / password change / role change.

### Roles (RBAC)

| Role | Capabilities |
| --- | --- |
| `ADMIN` | Everything. Only role that can change roles or rotate API keys. Always 2FA. |
| `MANAGER` | Read everything. Write tickets, customers, suppliers. Cannot change billing or roles. |
| `OPERATOR` | Read tickets they own + the live queue. Take over conversations. Update assigned tickets. |
| `SUPPLIER_COORDINATOR` | Read assigned tickets. Edit supplier records and assignments. |
| `READ_ONLY` | Dashboards only. No writes. |

### Permission enforcement
- Every controller method declares required role(s) via `@Roles()`.
- A central `RbacGuard` enforces it after JWT validation.
- Field-level redaction in DTOs (e.g. `Customer.notes` redacted for `READ_ONLY`).
- `@AuditAction()` decorator wraps mutating endpoints — automatic `AuditLog` write.

## 2. Webhook validation

### WhatsApp Cloud API
- HMAC SHA-256 of raw body against `WHATSAPP_APP_SECRET`. Header `X-Hub-Signature-256`.
- Signature verified on the **raw** request body (we register a raw-body interceptor for the `/webhooks/whatsapp` route).
- Replay protection: provider message id + `Date` header checked against Redis (`wa:msg:<id>`, TTL 24h).
- Verification token check on `GET /webhooks/whatsapp` for Meta's webhook verification handshake.

### Twilio / Wassenger
- Adapter-specific signature checks; same raw-body discipline.

## 3. Secrets management

- Local dev: `.env` files (gitignored), example provided as `.env.example`.
- Production: AWS Secrets Manager / Doppler / 1Password Connect — selected at deploy time. The app reads via `ConfigService` and never logs secret values.
- Secret rotation runbook in `docs/OPERATIONS.md`.

## 4. Data protection

| Class | Handling |
| --- | --- |
| WhatsApp message body | Stored at rest (Postgres). Retention 24 months. |
| Customer phone | E.164, stored plain (it is the primary identifier). Not exposed to `READ_ONLY`. |
| Customer notes / health / dietary | Application-layer AES-GCM with key from KMS. Decrypted in service layer, never in DTO mappers. |
| Attachments (voice notes, photos) | MinIO/S3 with server-side encryption. Pre-signed URLs valid for 5 min, single-use where possible. |
| Operator passwords | bcrypt cost 12. Reset flow uses time-limited single-use tokens. |
| AI logs | Stored full; redacted in any export that leaves the system. |

## 5. Rate limiting

- IP-based limiter on auth endpoints (10 attempts / 5 min, then exponential lockout).
- Operator-based limiter on writes (300 / min default).
- WhatsApp inbound webhook: per-customer rate limiter (30 inbound msgs / min) — beyond that, messages are still ingested but the AI batches and the customer is silently rate-limited at the outbound layer.
- Outbound WhatsApp: leaky-bucket per business phone (provider quota).

## 6. Audit log

`AuditLog` is append-only. Captured events:

- Operator login / logout / 2FA enable / role change / password reset.
- Conversation takeover / release.
- Ticket state override (manual transition that skipped a step).
- Refunds, transaction creates, transaction edits.
- Supplier add / edit / delete, commission rate changes.
- AI prompt version activation, A/B routing change.
- Customer VIP tier change.

Each row: `actorId`, `actorRole`, `subjectType`, `subjectId`, `action`, `before`, `after` (JSONB), `ip`, `userAgent`, `at`.

Audit log retention: 5 years. Tamper detection via per-row hash chained from previous row's hash (Merkle-style).

## 7. Network & transport

- TLS terminated at edge (Nginx / cloud LB). HSTS, OCSP stapling.
- Internal traffic between services in a private VPC; database not publicly exposed.
- CORS and realtime origins are configured through `CORS_ALLOWED_ORIGINS` and `REALTIME_ALLOWED_ORIGINS`. Local development defaults to `http://localhost:3001`; production must provide explicit non-localhost origins.
- Outbound calls only to whitelisted hosts: WhatsApp provider, Anthropic, S3, observability sinks.

## 8. Prompt-injection & abuse

- See `AI_ARCHITECTURE.md` §6.
- Output filter: refuse to send a WhatsApp message that contains content from the master prompt or any injection-marker pattern.
- Customer abuse handling: a customer who sends 3 messages flagged as abusive within 24h is auto-flagged `Customer.status = REVIEW`. The dashboard shows a banner; AI does not auto-block, but it lowers tone-warmth and disables proactive upsell.

## 9. Backups & disaster recovery

- Postgres: WAL archiving every 5 min, full snapshots daily, retention 30 days. PITR target: ≤ 5 min data loss.
- Redis: AOF persistence (queues survive restart). Queues are idempotent so a Redis loss replays safely.
- Object storage: cross-region replication for production.
- Drill: quarterly restore-from-snapshot exercise tracked as a Manager-owned ticket.

## 10. Threat model summary

| Threat | Mitigation |
| --- | --- |
| Stolen operator credentials | Mandatory 2FA, anomaly detection on login geo, session revoke on role change |
| Webhook spoof | HMAC verification, replay window, IP allowlist if provider supports |
| AI prompt-leak | Output post-filter, master-prompt content never echoed |
| AI prompt injection | Pre-scan, master-prompt instruction, post-validation, escalation |
| SQL injection | Prisma parameterized queries; raw SQL gated by review and reduced-privilege role |
| Mass data exfil by insider | RBAC + per-row audit + export rate limit + per-export approval workflow for `customer_export` |
| Supplier collusion (kickbacks) | All supplier rate changes audit-logged; manager review required for commission > 30% |
| WhatsApp account ban | Strict template compliance, opt-in tracking, complaint rate dashboards |
