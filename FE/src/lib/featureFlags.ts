import { env } from "./env";

/**
 * Compile-time-ish feature flags. Reads `EXPO_PUBLIC_FF_*` env vars at build time.
 * Used to gate the rollout of the live API client over the mocked screens.
 */
export const flags = Object.freeze({
  /** Master switch: when false, screens MUST continue to use mocks. */
  liveApi: process.env.EXPO_PUBLIC_FF_LIVE_API === "true",

  /** Catalog hydration from /public/wave1-services (M2). */
  liveCatalog: process.env.EXPO_PUBLIC_FF_LIVE_CATALOG === "true",

  /** Customer auth (M3). */
  auth: process.env.EXPO_PUBLIC_FF_AUTH === "true",

  /** Tickets / bookings live (M4). */
  liveTickets: process.env.EXPO_PUBLIC_FF_LIVE_TICKETS === "true",

  /** Realtime socket (M4). */
  realtime: process.env.EXPO_PUBLIC_FF_REALTIME === "true",

  /** Notifications registration (M4). */
  notifications: process.env.EXPO_PUBLIC_FF_NOTIFICATIONS === "true",

  /** Payments customer checkout (M6). */
  payments: process.env.EXPO_PUBLIC_FF_PAYMENTS === "true",

  /** Dev overlay visibility — defaults on in dev, off otherwise. */
  devOverlay: env.IS_DEV && process.env.EXPO_PUBLIC_FF_DEV_OVERLAY !== "false",
});

export type Flags = typeof flags;
