-- Add optional WhatsApp phone number to operators (for password-reset and invite delivery)
ALTER TABLE "operators" ADD COLUMN "phoneE164" TEXT;

-- Add optional WhatsApp phone number to operator_invites (so the invite link can be delivered via WhatsApp)
ALTER TABLE "operator_invites" ADD COLUMN "phoneE164" TEXT;
