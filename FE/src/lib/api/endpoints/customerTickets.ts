import { http } from "../client";
import type { ConversationFeed, Ticket, TicketDetail } from "../contracts";

/**
 * GET /v1/customer/tickets
 * Customer-scoped ticket list. Requires customer cookie / Bearer.
 */
export function listTickets(): Promise<Ticket[]> {
  return http.get<Ticket[]>("/customer/tickets");
}

/**
 * GET /v1/customer/tickets/:id
 */
export function getTicket(id: string): Promise<TicketDetail> {
  return http.get<TicketDetail>(`/customer/tickets/${encodeURIComponent(id)}`);
}

/**
 * GET /v1/customer/messages
 * The customer's primary conversation thread (mirrors WhatsApp).
 */
export function getConversation(): Promise<ConversationFeed> {
  return http.get<ConversationFeed>("/customer/messages");
}
