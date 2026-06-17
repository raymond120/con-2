import type { ISODate } from "./common";

/**
 * Customer notification kinds. Mirrors what the BE `Notification` model
 * uses for operators, narrowed to events relevant to a customer.
 *
 * NOTE: As of 2026-05, the BE only exposes operator-scoped notifications
 * (`/v1/notifications`, indexed on `operatorId`). There is no
 * `/v1/customer/notifications` endpoint yet, and no `CustomerNotification`
 * model. These types are the **target contract** for the BE PR that adds
 * customer-side notifications (tracked in M4).
 */
export type CustomerNotificationKind =
  | "TICKET_CREATED"
  | "TICKET_STATUS"
  | "TICKET_QUOTE_READY"
  | "PAYMENT_REQUESTED"
  | "PAYMENT_CONFIRMED"
  | "PAYMENT_FAILED"
  | "CONCIERGE_MESSAGE"
  | "VIP_OFFER"
  | "SYSTEM";

export type CustomerNotification = {
  id: string;
  kind: CustomerNotificationKind;
  title: string;
  body: string | null;
  /** Internal deep-link path (e.g. `/request/TCK-2026-0142`). */
  link: string | null;
  readAt: ISODate | null;
  createdAt: ISODate;
  /** Free-form server payload, e.g. ticket id, amount, etc. */
  payload: Record<string, unknown> | null;
};

export type CustomerNotificationCount = {
  unread: number;
};
