import { env } from "../env";

/**
 * Transport-layer configuration. Pure data; no axios import here so the
 * config can be referenced from tests and storybook without dragging the
 * runtime in.
 */
export const apiConfig = Object.freeze({
  baseURL: env.API_BASE_URL,
  /** Default per-request timeout. */
  timeoutMs: 15_000,
  /** Connection-establishment slow threshold; logs `warn`. */
  slowMs: 1_500,
  /** GET retries on transient errors. */
  retries: 2,
  retryBaseMs: 200,
  retryCapMs: 1_500,
  /** Client header naming. */
  headers: {
    requestId: "x-request-id",
    deviceId: "x-device-id",
    client: "x-client",
    acceptLanguage: "Accept-Language",
  },
});

export type ApiConfig = typeof apiConfig;
