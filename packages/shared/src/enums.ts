// Mirror of Prisma enums for consumption from non-Prisma code (web app, AI prompts).
// Keep in sync with apps/api/prisma/schema.prisma.

export const OperatorRole = {
  ADMIN: "ADMIN",
  MANAGER: "MANAGER",
  OPERATOR: "OPERATOR",
  SUPPLIER_COORDINATOR: "SUPPLIER_COORDINATOR",
  READ_ONLY: "READ_ONLY",
} as const;
export type OperatorRole = (typeof OperatorRole)[keyof typeof OperatorRole];

export const Language = {
  ar: "ar",
  en: "en",
  mixed: "mixed",
} as const;
export type Language = (typeof Language)[keyof typeof Language];

export const VipLevel = {
  REGULAR: "REGULAR",
  SILVER: "SILVER",
  GOLD: "GOLD",
  PLATINUM: "PLATINUM",
} as const;
export type VipLevel = (typeof VipLevel)[keyof typeof VipLevel];

export const ConversationStatus = {
  ACTIVE_AI: "ACTIVE_AI",
  PENDING_HUMAN: "PENDING_HUMAN",
  HUMAN_TAKEOVER: "HUMAN_TAKEOVER",
  RESOLVED: "RESOLVED",
  ARCHIVED: "ARCHIVED",
} as const;
export type ConversationStatus = (typeof ConversationStatus)[keyof typeof ConversationStatus];

export const TicketStatus = {
  DRAFT: "DRAFT",
  INFO_GATHERING: "INFO_GATHERING",
  READY_TO_DISPATCH: "READY_TO_DISPATCH",
  QUOTED: "QUOTED",
  AWAITING_PAYMENT: "AWAITING_PAYMENT",
  PAID: "PAID",
  DISPATCHED_TO_SUPPLIER: "DISPATCHED_TO_SUPPLIER",
  IN_PROGRESS: "IN_PROGRESS",
  AWAITING_CONFIRMATION: "AWAITING_CONFIRMATION",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
  FAILED: "FAILED",
  BLOCKED: "BLOCKED",
  ESCALATED: "ESCALATED",
  REFUNDED: "REFUNDED",
} as const;
export type TicketStatus = (typeof TicketStatus)[keyof typeof TicketStatus];

export const TicketPriority = {
  LOW: "LOW",
  NORMAL: "NORMAL",
  HIGH: "HIGH",
  URGENT: "URGENT",
  EMERGENCY: "EMERGENCY",
} as const;
export type TicketPriority = (typeof TicketPriority)[keyof typeof TicketPriority];

export const MessageDirection = {
  INBOUND: "INBOUND",
  OUTBOUND: "OUTBOUND",
} as const;
export type MessageDirection = (typeof MessageDirection)[keyof typeof MessageDirection];

export const MessageSender = {
  CUSTOMER: "CUSTOMER",
  AI: "AI",
  OPERATOR: "OPERATOR",
  SYSTEM: "SYSTEM",
} as const;
export type MessageSender = (typeof MessageSender)[keyof typeof MessageSender];

export const AiCallKind = {
  ROUTER: "ROUTER",
  SERVICE: "SERVICE",
  SUMMARIZER: "SUMMARIZER",
  SAFETY: "SAFETY",
  EXTRACTION_REPAIR: "EXTRACTION_REPAIR",
} as const;
export type AiCallKind = (typeof AiCallKind)[keyof typeof AiCallKind];

export const AiOutcome = {
  OK: "OK",
  RETRY_PARSE: "RETRY_PARSE",
  FAILED_PARSE: "FAILED_PARSE",
  REFUSED: "REFUSED",
  TIMEOUT: "TIMEOUT",
  UPSTREAM_ERROR: "UPSTREAM_ERROR",
  ESCALATED: "ESCALATED",
  FALLBACK: "FALLBACK",
} as const;
export type AiOutcome = (typeof AiOutcome)[keyof typeof AiOutcome];

// State transition graphs (used by API service + Web kanban guard rails).

export const TICKET_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  DRAFT: ["INFO_GATHERING", "CANCELLED"],
  INFO_GATHERING: ["READY_TO_DISPATCH", "BLOCKED", "ESCALATED", "CANCELLED"],
  READY_TO_DISPATCH: [
    "QUOTED",
    "DISPATCHED_TO_SUPPLIER",
    "INFO_GATHERING",
    "ESCALATED",
    "CANCELLED",
  ],
  QUOTED: ["AWAITING_PAYMENT", "READY_TO_DISPATCH", "CANCELLED"],
  AWAITING_PAYMENT: ["PAID", "CANCELLED"],
  PAID: ["DISPATCHED_TO_SUPPLIER", "REFUNDED"],
  DISPATCHED_TO_SUPPLIER: [
    "IN_PROGRESS",
    "AWAITING_CONFIRMATION",
    "FAILED",
    "BLOCKED",
    "ESCALATED",
    "CANCELLED",
  ],
  IN_PROGRESS: [
    "AWAITING_CONFIRMATION",
    "COMPLETED",
    "FAILED",
    "BLOCKED",
    "ESCALATED",
    "CANCELLED",
  ],
  AWAITING_CONFIRMATION: ["COMPLETED", "FAILED", "IN_PROGRESS"],
  COMPLETED: ["REFUNDED"],
  CANCELLED: [],
  FAILED: ["ESCALATED", "INFO_GATHERING", "CANCELLED"],
  BLOCKED: [
    "INFO_GATHERING",
    "DISPATCHED_TO_SUPPLIER",
    "IN_PROGRESS",
    "CANCELLED",
  ],
  ESCALATED: ["READY_TO_DISPATCH", "INFO_GATHERING", "CANCELLED"],
  REFUNDED: [],
};

export const CONVERSATION_TRANSITIONS: Record<ConversationStatus, ConversationStatus[]> = {
  ACTIVE_AI: ["PENDING_HUMAN", "HUMAN_TAKEOVER", "RESOLVED"],
  PENDING_HUMAN: ["HUMAN_TAKEOVER", "ACTIVE_AI", "RESOLVED"],
  HUMAN_TAKEOVER: ["ACTIVE_AI", "RESOLVED"],
  RESOLVED: ["ACTIVE_AI", "ARCHIVED"],
  ARCHIVED: [],
};
