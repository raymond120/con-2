import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { flags } from "../../featureFlags";
import {
  list as listNotifications,
  markAllRead as markAllReadEndpoint,
  markRead as markReadEndpoint,
} from "../endpoints/customerNotifications";
import { queryKeys } from "../queryKeys";
import type { AppError } from "../errors";
import type { CustomerNotification } from "../contracts";
import { mockNotifications } from "@/data/notifications";

/**
 * Customer notifications feed.
 *
 * Until the BE customer-notifications endpoint exists (see
 * `endpoints/customerNotifications.ts` header), this hook returns mock
 * data so the sheet is usable end-to-end in dev. Flip `flags.liveApi`
 * (and add `flags.auth`) to switch over.
 */
export function useNotifications() {
  return useQuery<CustomerNotification[], AppError>({
    queryKey: queryKeys.customer.notifications(),
    queryFn: async () => {
      if (flags.liveApi && flags.auth) {
        return listNotifications();
      }
      // Mock path — resolve next tick so the loading state still flashes.
      await new Promise<void>((resolve) => setTimeout(resolve, 50));
      return mockNotifications;
    },
    staleTime: 30 * 1000,
  });
}

export function useUnreadNotificationsCount(): number {
  const { data } = useNotifications();
  if (!data) return 0;
  return data.filter((n) => n.readAt == null).length;
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation<{ ok: true }, AppError, string>({
    mutationFn: async (id) => {
      if (flags.liveApi && flags.auth) return markReadEndpoint(id);
      return { ok: true };
    },
    onMutate: async (id) => {
      const key = queryKeys.customer.notifications();
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<CustomerNotification[]>(key);
      if (previous) {
        qc.setQueryData<CustomerNotification[]>(
          key,
          previous.map((n) =>
            n.id === id && n.readAt == null
              ? { ...n, readAt: new Date().toISOString() }
              : n,
          ),
        );
      }
      return { previous };
    },
    onError: (_err, _id, ctx) => {
      const previous = (ctx as { previous?: CustomerNotification[] } | undefined)?.previous;
      if (previous) qc.setQueryData(queryKeys.customer.notifications(), previous);
    },
  });
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation<{ ok: true }, AppError, void>({
    mutationFn: async () => {
      if (flags.liveApi && flags.auth) return markAllReadEndpoint();
      return { ok: true };
    },
    onMutate: async () => {
      const key = queryKeys.customer.notifications();
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<CustomerNotification[]>(key);
      if (previous) {
        const now = new Date().toISOString();
        qc.setQueryData<CustomerNotification[]>(
          key,
          previous.map((n) => (n.readAt ? n : { ...n, readAt: now })),
        );
      }
      return { previous };
    },
    onError: (_err, _v, ctx) => {
      const previous = (ctx as { previous?: CustomerNotification[] } | undefined)?.previous;
      if (previous) qc.setQueryData(queryKeys.customer.notifications(), previous);
    },
  });
}
