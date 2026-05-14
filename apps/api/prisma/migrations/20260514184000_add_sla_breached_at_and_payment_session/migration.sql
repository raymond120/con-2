-- Add slaBreachedAt for idempotent SLA notifications
ALTER TABLE "tickets"
  ADD COLUMN IF NOT EXISTS "slaBreachedAt" TIMESTAMP(3);

-- Payment sessions table (provider-agnostic)
CREATE TABLE IF NOT EXISTS "payment_sessions" (
    "id"              TEXT NOT NULL,
    "tenantId"        TEXT NOT NULL,
    "ticketId"        TEXT NOT NULL,
    "customerId"      TEXT NOT NULL,
    "provider"        TEXT NOT NULL,
    "providerRef"     TEXT,
    "amountQar"       DECIMAL(14,2) NOT NULL,
    "currency"        TEXT NOT NULL DEFAULT 'QAR',
    "status"          TEXT NOT NULL DEFAULT 'PENDING',
    "redirectUrl"     TEXT,
    "metadata"        JSONB NOT NULL DEFAULT '{}',
    "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"       TIMESTAMP(3) NOT NULL,
    "completedAt"     TIMESTAMP(3),
    CONSTRAINT "payment_sessions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "payment_sessions_tenantId_status_idx"
  ON "payment_sessions"("tenantId", "status");
CREATE INDEX IF NOT EXISTS "payment_sessions_ticketId_idx"
  ON "payment_sessions"("ticketId");
CREATE INDEX IF NOT EXISTS "payment_sessions_provider_providerRef_idx"
  ON "payment_sessions"("provider", "providerRef");

ALTER TABLE "payment_sessions"
  ADD CONSTRAINT "payment_sessions_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payment_sessions"
  ADD CONSTRAINT "payment_sessions_ticketId_fkey"
  FOREIGN KEY ("ticketId") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payment_sessions"
  ADD CONSTRAINT "payment_sessions_customerId_fkey"
  FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
