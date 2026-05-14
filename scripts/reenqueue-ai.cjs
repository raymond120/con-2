#!/usr/bin/env node
/**
 * Re-enqueue an AI job for an existing inbound message. Used to retry a
 * conversation after fixing an LLM provider outage. Reads conv state from
 * Postgres so we don't depend on the API being able to import its own modules.
 *
 * Usage:
 *   node scripts/reenqueue-ai.cjs <messageId>
 */
const { Queue } = require("bullmq");
const { PrismaClient } = require("@prisma/client");

(async () => {
  const messageId = process.argv[2];
  if (!messageId) {
    console.error("Usage: node scripts/reenqueue-ai.cjs <messageId>");
    process.exit(1);
  }

  const prisma = new PrismaClient();
  const msg = await prisma.message.findUnique({
    where: { id: messageId },
    include: { conversation: true },
  });
  if (!msg) {
    console.error(`Message ${messageId} not found`);
    process.exit(1);
  }
  if (msg.direction !== "INBOUND") {
    console.error(`Message ${messageId} is ${msg.direction}, refusing to re-enqueue.`);
    process.exit(1);
  }

  const redisUrl = process.env.REDIS_URL || "redis://localhost:6381";
  const url = new URL(redisUrl);
  const queue = new Queue("ai.process", {
    connection: { host: url.hostname, port: Number(url.port) || 6379 },
  });

  const job = await queue.add(
    "process",
    {
      conversationId: msg.conversationId,
      messageId: msg.id,
      takeoverTokenAtEnqueue: msg.conversation.takeoverToken,
      tenantId: msg.conversation.tenantId,
    },
    { removeOnComplete: 50, removeOnFail: 50 },
  );

  console.log(
    `Enqueued AI job id=${job.id} for conv=${msg.conversationId} msg=${msg.id}`,
  );
  await queue.close();
  await prisma.$disconnect();
})();
