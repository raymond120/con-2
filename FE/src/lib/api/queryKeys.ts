/**
 * Centralized React Query keys. Always import from here — strings
 * sprinkled at call sites are a refactor hazard.
 */
export const queryKeys = {
  public: {
    wave1Services: () => ["public", "wave1Services"] as const,
  },
  customer: {
    me: () => ["customer", "me"] as const,
    tickets: () => ["customer", "tickets"] as const,
    ticket: (id: string) => ["customer", "tickets", id] as const,
    conversation: () => ["customer", "conversation"] as const,
    notifications: () => ["customer", "notifications"] as const,
    notificationsCount: () => ["customer", "notifications", "count"] as const,
  },
};

export type QueryKeys = typeof queryKeys;
