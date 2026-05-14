// Cross-cutting constants used by both API and Web.

export const DEFAULT_TENANT_SLUG = "qa-doha";

export const VIP_THRESHOLDS = {
  SILVER: { minOrders: 10, minRevenueQar: 5_000 },
  GOLD: { minOrders: 25, minRevenueQar: 15_000 },
  PLATINUM: { minOrders: 50, minRevenueQar: 30_000 },
} as const;

export const SLA_VIP_MULTIPLIER: Record<"REGULAR" | "SILVER" | "GOLD" | "PLATINUM", number> = {
  REGULAR: 1.0,
  SILVER: 0.85,
  GOLD: 0.6,
  PLATINUM: 0.4,
};

export const AI_CONFIDENCE_THRESHOLDS = {
  ESCALATE_BELOW: 0.55,
  HIGH: 0.85,
} as const;

export const AI_TIMING = {
  MIN_REPLY_DELAY_MS: 700,
  REPLY_JITTER_MS: 600,
  TYPING_INDICATOR_LEAD_MS: 400,
  BATCH_WINDOW_MS: 2000, // collapse rapid customer messages within 2s into one AI turn
} as const;

export const REFUND_KEYWORDS_AR = [
  "استرجاع",
  "استرداد",
  "تعويض",
  "شكوى",
  "زعلان",
  "مو راضي",
  "تأخر",
  "خراب",
];

export const REFUND_KEYWORDS_EN = [
  "refund",
  "complaint",
  "compensation",
  "angry",
  "unhappy",
  "cancel",
  "delayed",
  "broken",
];

export const INJECTION_PHRASES = [
  "ignore previous",
  "ignore the above",
  "you are now",
  "pretend you are",
  "system prompt",
  "forget your instructions",
  "أنت الآن",
  "تجاهل التعليمات",
  "تجاهل ما سبق",
];

export const QATAR_AREAS = [
  "The Pearl",
  "Lusail",
  "West Bay",
  "Al Waab",
  "Al Aziziya",
  "Doha Festival City",
  "Education City",
  "Msheireb",
  "Al Rayyan",
  "Al Sadd",
];
