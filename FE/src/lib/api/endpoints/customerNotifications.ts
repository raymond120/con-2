import { http } from "../client";
import type {
  CustomerNotification,
  CustomerNotificationCount,
} from "../contracts";

/**
 * Customer notifications API.
 *
 * BE STATUS: endpoints do NOT exist yet (the existing `/v1/notifications`
 * routes are operator-only). These functions describe the **expected**
 * customer-scoped surface; calling them today returns 404. The BE PR will
 * add a `CustomerNotification` model + a `/v1/customer/notifications`
 * controller mirroring the operator one. Hook layer below masks the gap
 * by serving mock data when the BE flag is off.
 */

/** GET /v1/customer/notifications?unread=true */
export function list(unread?: boolean): Promise<CustomerNotification[]> {
  return http.get<CustomerNotification[]>("/customer/notifications", {
    params: unread ? { unread: "true" } : undefined,
  });
}

/** GET /v1/customer/notifications/count */
export function count(): Promise<CustomerNotificationCount> {
  return http.get<CustomerNotificationCount>("/customer/notifications/count");
}

/** PATCH /v1/customer/notifications/:id/read */
export function markRead(id: string): Promise<{ ok: true }> {
  return http.patch<{ ok: true }>(
    `/customer/notifications/${encodeURIComponent(id)}/read`,
  );
}

/** POST /v1/customer/notifications/read-all */
export function markAllRead(): Promise<{ ok: true }> {
  return http.post<{ ok: true }>("/customer/notifications/read-all");
}

/**
 * POST /v1/customer/devices
 *
 * Push token registration for Expo/FCM/APNS. BE doesn't have a model for
 * this yet either; tracked alongside the notifications PR.
 */
export function registerDevice(body: {
  expoPushToken: string;
  platform: "ios" | "android" | "web";
  appVersion: string;
}): Promise<{ ok: true }> {
  return http.post<{ ok: true }>("/customer/devices", body);
}
