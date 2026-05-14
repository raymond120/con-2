import type {
  ConversationStatus,
  Language,
  TicketPriority,
  TicketStatus,
  VipLevel,
} from "./enums";

// Lightweight DTOs shared between API responses and Web rendering.

export interface CustomerSummary {
  id: string;
  phoneE164: string;
  fullName: string | null;
  preferredName: string | null;
  language: Language;
  vipLevel: VipLevel;
  totalTickets: number;
  completedTickets: number;
  totalRevenueQar: number;
  lastOrderAt: string | null;
}

export interface ConversationSummary {
  id: string;
  customer: Pick<
    CustomerSummary,
    "id" | "phoneE164" | "fullName" | "preferredName" | "vipLevel" | "language"
  >;
  status: ConversationStatus;
  language: Language;
  unreadCount: number;
  pinned: boolean;
  injectionFlagged: boolean;
  lastMessagePreview: string | null;
  lastMessageAt: string | null;
  currentOperatorId: string | null;
}

export interface TicketSummary {
  id: string;
  reference: string;
  title: string;
  serviceCode: string;
  serviceNameEn: string;
  serviceNameAr: string;
  serviceColor: string;
  status: TicketStatus;
  priority: TicketPriority;
  assignedOperatorId: string | null;
  assignedOperatorName: string | null;
  customer: Pick<CustomerSummary, "id" | "fullName" | "preferredName" | "phoneE164" | "vipLevel">;
  estimatedValueQar: number;
  responseSlaAt: string | null;
  fulfilmentSlaAt: string | null;
  aiConfidence: number | null;
  missingFieldsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AiCallSummary {
  id: string;
  kind: "ROUTER" | "SERVICE" | "SUMMARIZER" | "SAFETY" | "EXTRACTION_REPAIR";
  promptCode: string;
  promptVersion: string;
  model: string;
  outcome:
    | "OK"
    | "RETRY_PARSE"
    | "FAILED_PARSE"
    | "REFUSED"
    | "TIMEOUT"
    | "UPSTREAM_ERROR"
    | "ESCALATED"
    | "FALLBACK";
  fallbackUsed: boolean;
  injectionFlagged: boolean;
  confidence: number | null;
  finalConfidence: number | null;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number | null;
  conversationId: string | null;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}
