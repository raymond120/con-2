import type { ISODate, Locale, MoneyQar } from "./common";

/**
 * Customer self profile from `GET /v1/customer/me`.
 * Mirrors `apps/api/src/customer-auth/customer-auth.service.ts#getMe`.
 */
export type CustomerSelf = {
  id: string;
  fullName: string | null;
  preferredName: string | null;
  email: string | null;
  phoneE164: string;
  language: Locale;
  preferences: Record<string, unknown>;
};

/**
 * The BE ticket status enum is mapped here so screens can switch on a
 * stable union. Source: `apps/api/prisma/schema.prisma` -> `TicketStatus`.
 */
export type TicketStatus =
  | "CREATED"
  | "ROUTED"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "AWAITING_PAYMENT"
  | "AWAITING_CUSTOMER"
  | "COMPLETED"
  | "CANCELLED"
  | "FAILED";

export type TicketPriority = "LOW" | "NORMAL" | "HIGH" | "VIP";

/** Slim shape returned by `GET /v1/customer/tickets`. */
export type Ticket = {
  id: string;
  reference: string;
  title: string;
  status: TicketStatus;
  priority: TicketPriority;
  createdAt: ISODate;
  responseSlaAt: ISODate | null;
  completedAt: ISODate | null;
  cancelledAt: ISODate | null;
  finalValueQar: MoneyQar | null;
  estimatedValueQar: MoneyQar | null;
  serviceType: {
    code: string;
    nameEn: string;
    nameAr: string;
    icon: string | null;
  };
};

/** Detailed shape from `GET /v1/customer/tickets/:id`. */
export type TicketDetail = Ticket & {
  extractedData: Record<string, unknown> | null;
  missingFields: string[] | null;
  dispatchedAt: ISODate | null;
  inProgressAt: ISODate | null;
  events: Array<{
    id: string;
    kind: string;
    message: string | null;
    fromStatus: TicketStatus | null;
    toStatus: TicketStatus | null;
    createdAt: ISODate;
  }>;
  /** BE explicit "fields we hide from customers" markers. */
  _hidden?: string[];
};

/**
 * BE-validated payload for `POST /v1/customer/requests`.
 * Source: `customer-portal.controller.ts#newRequestSchema`.
 *
 * The BE schema is **whitelisted** (`forbidNonWhitelisted: true` in
 * `main.ts`) so we must send EXACTLY these fields. The "auto" code is
 * accepted server-side as a router hint.
 */
export type SubmitRequestBody = {
  serviceCode: string | "auto";
  /** 5–4000 chars; the AI router reads this as the customer message. */
  text: string;
};

export type SubmitRequestResponse = {
  conversationId: string;
  messageId: string;
};

export type ConversationMessage = {
  id: string;
  direction: "INBOUND" | "OUTBOUND";
  sender: "CUSTOMER" | "AGENT" | "AI" | "SYSTEM";
  kind: "text" | "image" | "audio" | "file" | "location";
  text: string | null;
  language: Locale | null;
  createdAt: ISODate;
};

export type ConversationFeed = {
  conversationId: string | null;
  messages: ConversationMessage[];
};
