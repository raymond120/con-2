SELECT id, "phoneE164", "fullName" FROM customers WHERE "phoneE164" = '+97455500099';
SELECT id, status, "customerId" FROM conversations WHERE "customerId" IN (SELECT id FROM customers WHERE "phoneE164" = '+97455500099');
SELECT id, direction, sender, text FROM messages WHERE "conversationId" IN (SELECT id FROM conversations WHERE "customerId" IN (SELECT id FROM customers WHERE "phoneE164" = '+97455500099')) ORDER BY "createdAt";
SELECT count(*) FROM ai_logs;
