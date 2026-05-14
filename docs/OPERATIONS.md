# Operations Runbook

Day-to-day playbooks for the operations team running the concierge.

## 1. Operator daily routine

1. **Login** to dashboard (`ops.conserige.qa`). Take note of unread escalations on the bell icon.
2. **Live Conversations** screen — check `PENDING_HUMAN` queue first. Any conversation older than 2 minutes is colored red.
3. **Ticket kanban** — review your assigned column. Anything in `INFO_GATHERING` for > 1h needs a nudge.
4. **VIP banner** — Platinum customer mentions are pinned at top of the conversation list.

## 2. Taking over a conversation

When the AI escalates or a customer is frustrated:

1. Open the conversation. The AI badge shows a pulsing dot indicating an in-flight AI response.
2. Click **Take over**. The system suspends AI within ≤ 1 round-trip (token check).
3. Add an internal note describing why you took over — this powers AI training reviews.
4. Reply normally. The composer pre-fills the AI's draft so you can edit instead of starting fresh.
5. When done, click **Release to AI**. The next inbound message will go back to the agent.

## 3. Escalation playbook

| Signal | Action |
| --- | --- |
| Sentiment = angry | Take over within 60s. Apologize, offer a manager, log refund risk. |
| Confidence < 0.55 twice | Take over, fill missing fields manually, mark `AI Note: ambiguous`. |
| Emergency keyword | Already auto-escalated. Call the customer directly if phone-call permitted. Notify on-call manager. |
| Platinum first message | Personally greet within 90 s with name and last preference recall. |
| Refund / complaint | Manager joins. Log everything to `TicketEvent`. Refunds require Manager role. |

## 4. Ticket dispatch to suppliers

1. From a `READY_TO_DISPATCH` ticket, choose suppliers from the Suppliers panel — the panel is filtered by service type and ranked by performance score.
2. Click **Dispatch** and select 1–3 suppliers (we negotiate in parallel for fast services).
3. The system sends each supplier an outbound message (template) with ticket reference and required fields. Their response goes into the ticket timeline.
4. When a supplier confirms, choose them and click **Confirm Supplier**. Other invitations are auto-cancelled with a polite template.
5. Ticket transitions to `IN_PROGRESS`.

## 5. Customer status updates

The system already sends key checkpoints automatically (template messages):

- `dispatch_update_v1` — "We're coordinating your request."
- `confirmation_v1` — "Your private chef is confirmed for Friday 8pm."
- `ready_v1` — "Your driver is at the lobby."
- `completion_v1` — "Hope you enjoyed your evening. Anything else?"

Operators can send free-text within the 24h window. Outside the window, they must pick from approved templates.

## 6. Refunds

1. Open the ticket → Transactions tab.
2. Click **Refund**, fill amount, reason, and method.
3. Manager approval required (system blocks otherwise).
4. Refund triggers a customer notification template `refund_v1` and audit log row.

## 7. AI Monitoring (manager / admin)

The AI Monitoring screen shows:

- Last 24h: AI calls, fail rate, escalation rate, avg confidence, avg cost / message, p95 latency.
- Failed extractions list — click to see the message, the prompt version, the raw Claude output, and a "Resend with new prompt" option (for prompt iteration).
- Escalation reasons breakdown.
- A/B experiments table with conversion (ticket completion within 24h).

## 8. Adding a new service

When the team rolls out a new luxury service (e.g. wave 2 of the launch plan):

1. Add the service definition in `packages/ai-prompts/services/<code>.ts` (system prompt, fields, examples).
2. Add field schema in `packages/shared/src/ai/services/<code>.ts` (Zod).
3. Add a row in `ServiceType` (DB) — pricing rules, color, icon.
4. Add the code to the Router prompt allowed list.
5. Add 3–5 starter suppliers.
6. Run staging shadow for 1 week (AI sees real messages but doesn't reply; we compare its proposed response to operator response).
7. Promote to active.

## 9. Adding a new operator

`Admin → Team → Invite operator` → choose role → email invite is sent. The operator sets password, enrols in TOTP, signs the data-handling acknowledgment (audit-logged). All within 10 minutes.

## 10. Incident response

| Severity | Definition | Response |
| --- | --- | --- |
| SEV-1 | WhatsApp inbound or outbound completely down | Page on-call. Status banner in app. Switch to `Manual mode` (AI off, all to PENDING_HUMAN). |
| SEV-2 | AI fail rate > 25% for 10 min | Page on-call. Switch active prompt version to last-known-good. |
| SEV-3 | Single supplier unresponsive / poor performance | Operator marks supplier `PAUSED`, notifies manager. |

Postmortem within 48 hours, written in `docs/incidents/<date>-<slug>.md`.

## 11. Data exports

`Admin → Tools → Export` allows full or filtered customer / ticket exports. Each export:

- Requires Manager+ role.
- Records purpose (free text required).
- Audit-logged with row count and SHA-256 of the resulting file.
- Exports older than 30 days auto-purged.
