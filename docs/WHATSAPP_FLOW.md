# WhatsApp Flow

End-to-end behavior for inbound and outbound WhatsApp traffic.

## 1. Provider abstraction

The codebase is provider-agnostic via `WhatsAppAdapter`:

```ts
interface WhatsAppAdapter {
  verifyWebhookSignature(req): boolean;
  parseInbound(payload): InboundMessage[];        // 0..n normalized messages
  send(to, content): Promise<{ providerMessageId: string }>;
  setTyping(to: string, on: boolean): Promise<void>;
  markRead(providerMessageId: string): Promise<void>;
  uploadMedia(buffer, mime): Promise<{ id: string; url: string }>;
  fetchMedia(id): Promise<{ buffer: Buffer; mime: string }>;
}
```

Implementations: `WhatsAppCloudAdapter` (default), `WassengerAdapter`, `TwilioAdapter`. The adapter is selected at boot from `WHATSAPP_PROVIDER` env.

## 2. Inbound

```
Provider ──HTTPS──► /webhooks/whatsapp
                  ├─ verify signature (HMAC SHA-256, see SECURITY.md)
                  ├─ ack 200 immediately (must be < 5s for Cloud API)
                  └─ enqueue {payload} on `whatsapp.inbound`

Worker `whatsapp.inbound`:
  parse → for each InboundMessage:
    - dedupe by provider message id (Redis `wa:msg:<id>` TTL 24h)
    - upsert Customer by phone (set language from message, default Arabic)
    - open or resume Conversation
    - persist Message(direction=INBOUND, sender=CUSTOMER)
    - emit realtime `message.created`
    - if attachment: download to MinIO, persist Attachment
    - if Conversation.status != HUMAN_TAKEOVER:
        enqueue ai.process { conversationId, messageId }
    - else:
        emit realtime `human.required` (operator only)
```

## 3. AI processing

```
Worker `ai.process`:
  acquire Redis lock `conv:<id>` (so messages process in order, one at a time)
  load context (master + summary + profile + active ticket + last K messages)
  call Router (Haiku) → {service_type, confidence, language, ...}
  if router suggests new service: open or update DRAFT ticket
  call Service prompt (Sonnet) → JSON
  validate JSON → if fail, retry once → if fail, escalate
  apply orchestrator overrides (deterministic escalation rules)
  persist AiLog
  update Conversation.aiSummary if it's a summarization turn
  upsert Ticket fields based on extracted_data
  if next_action != 'wait_customer' && response_to_customer.length > 0:
      enqueue whatsapp.outbound { conversationId, text }
  release lock
```

## 4. Outbound

```
Worker `whatsapp.outbound`:
  re-check Conversation.status; if HUMAN_TAKEOVER, drop unless senderId is the takeover operator
  call adapter.setTyping(true) before send (Cloud API supports it)
  adapter.send(to, content)
  persist Message(direction=OUTBOUND, sender=AI|OPERATOR)
  emit realtime `message.created`
  on rate-limit 429: requeue with exp backoff
```

## 5. Operator takeover protocol

The takeover is racy by nature — the AI may have an in-flight call. The protocol:

1. Operator presses **Take over** in the conversation panel.
2. UI calls `POST /conversations/:id/takeover` with the operator's id and a short note.
3. API in a Postgres transaction:
   - Acquires advisory lock on the conversation row.
   - Sets `Conversation.status = HUMAN_TAKEOVER`, `currentOperatorId = me`, increments `takeoverToken`.
   - Writes `AuditLog`.
4. The increment of `takeoverToken` is the key — every AI worker, before sending, re-reads the conversation and aborts if the token has changed since the job was enqueued.
5. UI receives `conversation.takenover` over Socket.IO; AI badge replaces with operator avatar.

To **release** back to AI:

- `POST /conversations/:id/release` returns the conversation to `ACTIVE_AI` with an audit entry. The next inbound message goes back through the AI orchestrator.

## 6. Templates and proactive messages

- All operator-initiated outbound that goes outside the WhatsApp 24-hour customer-care window must use a pre-approved Template.
- Templates are managed in the dashboard (Settings → Templates) and synchronized with the provider's template registry.
- Tickets have built-in checkpoints that send templates: e.g. when a ticket transitions to `DISPATCHED_TO_SUPPLIER`, the template `dispatch_update_v1` is queued for the customer with the ticket reference.

## 7. Voice notes & images

- The adapter downloads media into MinIO under `wa/<conversationId>/<messageId>/<filename>`.
- Voice notes are transcribed by a separate worker (`media.transcribe`) using the provider's audio API. Transcript becomes the `Message.text` so the AI orchestrator can read it; the original media stays attached.
- Images attached to a ticket (e.g. inspiration photos for home beauty) are linked from `Attachment` to the ticket.

## 8. Customer experience guarantees

- The AI sends typing indicators before any reply.
- The AI never replies in less than 700 ms (we add small jitter so it doesn't feel mechanical).
- The AI never sends more than one message per turn unless explicitly composing a structured handoff.
- If the system detects more than 4 inbound messages from a customer within 2 seconds, it batches them into a single AI turn so the customer doesn't get four out-of-context replies.
