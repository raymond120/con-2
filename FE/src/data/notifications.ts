import type { CustomerNotification } from "@/lib/api";

/**
 * Mock notifications used until the BE customer-notifications endpoint
 * lands. The hook (`useNotifications`) falls back to this when
 * `flags.liveApi` is off, keeping the sheet usable in development.
 */
export const mockNotifications: CustomerNotification[] = [
  {
    id: "n-1",
    kind: "TICKET_STATUS",
    title: "Driver assigned",
    body: "Your luxury car rental is being dispatched.",
    link: "/request/TCK-2026-0142",
    readAt: null,
    createdAt: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
    payload: { ticketId: "TCK-2026-0142" },
  },
  {
    id: "n-2",
    kind: "CONCIERGE_MESSAGE",
    title: "Concierge replied",
    body: "Sarah from your concierge team has a recommendation for tonight.",
    link: "/concierge",
    readAt: null,
    createdAt: new Date(Date.now() - 55 * 60 * 1000).toISOString(),
    payload: null,
  },
  {
    id: "n-3",
    kind: "TICKET_QUOTE_READY",
    title: "Quote ready · QAR 850",
    body: "Tap to review the proposed itinerary for your airport VIP arrival.",
    link: "/request/TCK-2026-0120",
    readAt: null,
    createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    payload: { ticketId: "TCK-2026-0120", amountQar: 850 },
  },
  {
    id: "n-4",
    kind: "PAYMENT_CONFIRMED",
    title: "Payment received",
    body: "Thank you. Your dinner reservation at Hakkasan is confirmed.",
    link: "/request/TCK-2026-0131",
    readAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString(),
    payload: { ticketId: "TCK-2026-0131" },
  },
  {
    id: "n-5",
    kind: "VIP_OFFER",
    title: "Private yacht — weekend availability",
    body: "Pearl marina slot opened this Friday. Want us to hold it?",
    link: null,
    readAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    payload: null,
  },
];
