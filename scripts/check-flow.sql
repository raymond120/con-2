SELECT 'customer  ', "phoneE164", "fullName", language FROM customers WHERE "phoneE164" = '+97455500088';
SELECT '---';
SELECT 'msgs      ', direction, sender, text FROM messages WHERE "conversationId" IN (SELECT id FROM conversations WHERE "customerId" IN (SELECT id FROM customers WHERE "phoneE164" = '+97455500088')) ORDER BY "createdAt";
SELECT '---';
SELECT 'ticket    ', reference, status, title, "extractedData", "missingFields", "aiConfidence" FROM tickets WHERE "customerId" IN (SELECT id FROM customers WHERE "phoneE164" = '+97455500088');
SELECT '---';
SELECT 'ai_log    ', kind, "promptCode", outcome, confidence, "finalConfidence", "latencyMs" FROM ai_logs ORDER BY "createdAt";
