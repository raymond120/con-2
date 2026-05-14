# Conserige — Admin Guide

> **For operators and system administrators.** No code knowledge required for daily operations.

---

## What is this?

Conserige is an AI-powered concierge operations console for luxury hospitality in Qatar. It connects to a WhatsApp number — either a self-hosted WAHA container (scan a QR, no Meta account) or Meta's official Cloud API — uses an LLM (OpenRouter, Anthropic, or any compatible provider) to handle customer service requests, creates tickets, dispatches suppliers, and tracks every transaction — all from a single web dashboard.

---

## Prerequisites

| Tool | Version | Download |
|------|---------|---------|
| Node.js | 20 or later | https://nodejs.org |
| pnpm | latest | `npm i -g pnpm` |
| Docker Desktop | latest | https://docker.com |
| Git | any | https://git-scm.com |

---

## First Run

```bash
# 1. Clone the repository
git clone <your-repo-url> conserige && cd conserige

# 2. Run the full setup (installs deps, generates keys, starts DB, seeds data)
bash scripts/conserige.sh setup

# 3. Create your admin account
bash scripts/conserige.sh create-admin

# 4. Start the application
bash scripts/conserige.sh start
```

Then open **http://localhost:3001** and sign in with the admin credentials you just created.

---

## Common Tasks

### Start / Stop

```bash
bash scripts/conserige.sh start   # Start everything
bash scripts/conserige.sh stop    # Stop everything
```

### Check System Health

```bash
bash scripts/conserige.sh health
```

**API dependency matrix (Postgres, Redis, MinIO, optional WAHA / LLM checks):**

```bash
curl -s http://localhost:4000/health/deep
```

JSON field `status` is `ok` or `degraded` when a critical dependency (database, Redis, or object storage) is unhealthy.

### Phase 1 portals (same origin as the dashboard)

- **Customer self-service:** `http://localhost:3001/account/login` (phone OTP). The Wave-1 service picker at `/account/new-request` loads from the public catalog API and does not require an operator session.
- **Supplier magic-link:** `http://localhost:3001/supplier/login` — the sign-in link is delivered over WhatsApp when the supplier user record has a phone number (in development the link may be logged if no phone is set).

### View Logs

```bash
bash scripts/conserige.sh logs api    # API server logs
bash scripts/conserige.sh logs infra  # Docker services
```

### Create Another Operator

1. Open the Conserige dashboard
2. Go to **Settings → Security**
3. Use the **Invite operator** button (or run `bash scripts/conserige.sh create-admin`)

### Update to Latest Version

```bash
bash scripts/conserige.sh update
```

### Backup the Database

```bash
bash scripts/conserige.sh backup /path/to/backups
```

### Restore from Backup

```bash
bash scripts/conserige.sh restore /path/to/backups/db_20260513_120000.sql.gz
```

---

## Connecting WhatsApp

There are **two paths**. Pick one — both work, both are already wired in the code. Switch between them any time by changing `WHATSAPP_PROVIDER` in `apps/api/.env`.

| Path | Setup time | Cost | Account needed | When to use |
|---|---|---|---|---|
| **A — WAHA (recommended for now)** | ~5 min | Free | None | Testing, demos, low-volume pilot |
| **B — Meta Cloud API** | 1–2 weeks | Free + per-message fees | Meta Business + WhatsApp Business | Real production at scale |

---

### Path A — WAHA (scan a QR with your phone, no Meta required)

WAHA is a self-hosted Docker container that exposes a clean HTTP API on top of WhatsApp. You scan a QR once with `+974 7207 2367` (or any other phone), and messages flow through the same conversations dashboard. No Meta account, no permissions, no waiting.

**Trade-off:** WAHA uses unofficial WhatsApp Web internals. Meta could ban a number that sends spammy or high-volume traffic. For demos, pilots, and conservative volumes, it works very well.

#### Step-by-step

1. Make sure Docker Desktop is running.
2. Start the stack (this also starts the WAHA container):
   ```powershell
   docker compose -f infra/docker-compose.yml up -d
   ```
3. Confirm `WHATSAPP_PROVIDER=waha` is set in `apps/api/.env` (it is by default).
4. Restart the API so it picks up the WAHA adapter:
   ```powershell
   cd apps/api ; pnpm dev
   ```
5. Get the pairing QR — pick **one**:

   **Option 1 — terminal helper (opens the QR as an image):**
   ```powershell
   node scripts/waha-qr.cjs
   ```
   The script polls WAHA, downloads the QR as `waha-qr.png` in the project root, and opens it with your default image viewer.

   **Option 2 — WAHA dashboard:**
   Open [http://localhost:3030](http://localhost:3030) in your browser, log in with `dev` / `dev`, click the `default` session → **Show QR**.

   **Option 3 — container logs (ASCII QR):**
   ```powershell
   docker logs -f conserige-waha
   ```
   Wait ~10 seconds — a black-and-white QR appears in the logs.

6. On the phone you want to use as the bot (e.g. `+974 7207 2367`):
   **WhatsApp → Settings → Linked devices → Link a device → scan the QR.**

7. Within 1–2 seconds the WAHA dashboard or terminal helper reports `WORKING`. You're paired.

8. **Test it:** from a *different* phone, message the paired number. The conversation appears at [http://localhost:3001/dashboard/conversations](http://localhost:3001/dashboard/conversations) and the AI replies via OpenRouter.

#### Switching the paired number

To pair a different phone, click **Logout** in the WAHA dashboard or:
```powershell
curl.exe -X POST -H "X-Api-Key: conserige-waha-dev-key" http://localhost:3030/api/sessions/default/logout
```
Then re-run `node scripts/waha-qr.cjs`.

#### Troubleshooting

| Problem | Fix |
|---|---|
| `Cannot reach WAHA` from the helper script | `docker compose -f infra/docker-compose.yml ps` — WAHA should be listed as up. |
| Session stuck in `STARTING` | Wait 30s. If still stuck: `docker compose -f infra/docker-compose.yml restart waha`. |
| QR scanned but immediately disconnects | Your phone can only have 4 linked devices. Remove an old one in WhatsApp → Linked devices. |
| Messages arrive in API logs but no AI reply | Check `OPENROUTER_API_KEY` in `apps/api/.env`. |
| Want to scan a fresh QR | Hit `POST /api/sessions/default/logout` (above), then re-run the helper. |

---

### Path B — Meta Cloud API (official, for real production)

Use this when you've validated demand and want a number that can never be banned. **Onboarding is genuinely tedious; budget a full afternoon.**

1. Go to [developers.facebook.com](https://developers.facebook.com) → My Apps → **Create App** → Business.
2. Add the **WhatsApp** product to the app.
3. In the WhatsApp setup panel:
   - Find your **Phone Number ID** (looks like `123456789012345`)
   - Find your **WhatsApp Business Account ID**
   - Under **App Settings → Basic**, copy the **App Secret**
4. Generate a **permanent token** (so you never have to refresh it):
   - Go to **Business Settings → System Users** → Add a System User with Admin role
   - Assign the WhatsApp app to the system user with `whatsapp_business_messaging` + `whatsapp_business_management` permissions
   - Click **Generate Token** — copy it (shown only once)
5. Choose any random string for `WHATSAPP_VERIFY_TOKEN` (e.g. `mySecretVerifyToken123`)
6. Edit your `.env`:
   ```
   WHATSAPP_PROVIDER=cloud
   WHATSAPP_PHONE_NUMBER_ID=<Phone Number ID from step 3>
   WHATSAPP_ACCESS_TOKEN=<System User token from step 4>
   WHATSAPP_APP_SECRET=<App Secret from step 3>
   WHATSAPP_VERIFY_TOKEN=<your chosen string from step 5>
   WHATSAPP_BUSINESS_ACCOUNT_ID=<WABA ID from step 3>
   WHATSAPP_GRAPH_VERSION=v20.0
   WEB_BASE_URL=https://your-domain.com   # used in password-reset and invite links
   ```
7. Expose the local API to Meta (during development only):
   ```bash
   # In a separate terminal:
   ngrok http 4000
   # Copy the https URL — e.g. https://abc123.ngrok.app
   ```
8. In Meta dashboard → WhatsApp → Configuration → Webhook:
   - Set **Callback URL** to `https://abc123.ngrok.app/webhooks/whatsapp`
   - Set **Verify Token** to the string you chose above
   - Click Verify, then **Subscribe** to `messages`
9. Restart the API: `bash scripts/conserige.sh stop && bash scripts/conserige.sh start`
10. Send **"Marhaba"** from your personal phone to +974 7207 2367 — a conversation appears in the dashboard and the AI replies.

> **24-hour window:** WhatsApp only allows free-form outbound messages within 24 hours of the customer's last message. After that, you must use an approved **template message**. Template approval takes 2–3 business days via Meta Business Manager.

> **Operator notifications via WhatsApp:** Password-reset links and invite links are delivered to operators via WhatsApp. Each operator must register their WhatsApp number in **Settings → Security** before they can receive these messages.

### Troubleshooting

| Problem | Fix |
|---------|-----|
| Webhook verify fails | Check `WHATSAPP_VERIFY_TOKEN` matches exactly. Check ngrok is running. |
| Messages arrive but no AI reply | Check API logs: `bash scripts/conserige.sh logs api`. Usually missing `OPENROUTER_API_KEY`. |
| Message sent but customer doesn't receive | Check if you're outside the 24h window. Use a template message instead. |
| "Recipient phone number not in allowed list" | You're on a test number — add the recipient's number in Meta dashboard → Phone Numbers → Manage. |

---

## Connecting AI (OpenRouter)

Conserige uses [OpenRouter](https://openrouter.ai) — a single API that routes to any AI model (Claude, GPT-4o, Gemini, DeepSeek, Llama, etc.). You pick the model via an env var with no redeploy.

### Step-by-step setup

1. Create an account at [openrouter.ai](https://openrouter.ai)
2. Go to **API Keys** → Create a new key
3. Add credit under **Credits** (minimum $5 recommended)
4. Edit your `.env`:
   ```
   LLM_PROVIDER=openrouter
   OPENROUTER_API_KEY=sk-or-v1-...
   LLM_ROUTER_MODEL=openai/gpt-4o-mini
   LLM_SERVICE_MODEL=anthropic/claude-sonnet-4.5
   LLM_SUMMARIZER_MODEL=openai/gpt-4o-mini
   ```
5. Restart the API

> **Default models:** `gpt-4o-mini` for the fast classifier (~$0.15/1M tokens), `claude-sonnet-4.5` for the main service brain — the strongest available model for Gulf Arabic. You can change any of these in `.env` without restarting.

> **To switch to a cheaper single model** (e.g. for early testing): set all three `LLM_*_MODEL` vars to `deepseek/deepseek-chat` (~$0.27/1M tokens, excellent Arabic).

> **In development** without a key: the API runs in mock mode — all AI replies are canned stub responses. This is safe for local testing.

> ⚠️ **In production** (`NODE_ENV=production`), the API refuses to start without a valid `OPENROUTER_API_KEY`.

### Switching back to Anthropic directly

If you prefer to use Anthropic's SDK without going through OpenRouter:
```
LLM_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_SERVICE_MODEL=claude-3-5-sonnet-20241022
```

---

## What To Do When It Breaks

### "API not responding"
```bash
bash scripts/conserige.sh health
bash scripts/conserige.sh logs api
```

### "Database connection failed"
```bash
cd infra && docker compose ps   # Check if postgres is running
docker compose restart postgres
```

### "Redis connection failed"
```bash
cd infra && docker compose restart redis
```

### "Can't log in"
```bash
bash scripts/conserige.sh create-admin   # Reset admin account
```

### "Migrations failed"
```bash
cd apps/api && npx prisma migrate deploy
```

---

## Environment Variables

See `.env.example` for a fully annotated list. The critical production-required variables are:

| Variable | Required in Prod | Description |
|----------|-----------------|-------------|
| `ANTHROPIC_API_KEY` | ✅ | Claude AI API key |
| `JWT_PRIVATE_KEY` | ✅ | RSA private key for JWT signing |
| `JWT_PUBLIC_KEY` | ✅ | RSA public key for JWT verification |
| `ENCRYPTION_KEY` | ✅ | 32-byte hex key for 2FA secret encryption |
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `WHATSAPP_ACCESS_TOKEN` | ✅ | WhatsApp Cloud API token |

---

## Security Checklist

- [ ] Change default admin password immediately after first login
- [ ] Enable 2FA for all admin accounts (Settings → Security)
- [ ] Rotate JWT keys every 90 days (`node scripts/gen-keys.cjs`)
- [ ] Set up regular database backups
- [ ] Never commit `.env` to git

---

*Conserige · Built for Qatar's luxury hospitality sector*
