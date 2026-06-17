/**
 * Public surface of the API layer.
 *
 * Screens MUST import only from this barrel — never from `./client`,
 * `./endpoints/*`, or `axios` directly. This is what lets us swap
 * transports (e.g. add a mock server, switch to fetch) without touching
 * 50 files.
 */

export { apiClient, http } from "./client";
export { apiConfig } from "./config";
export { AppError, toAppError } from "./errors";
export type { AppErrorKind, AppErrorOptions, FieldError } from "./errors";
export { queryKeys } from "./queryKeys";
export { whatsappDeepLink } from "./whatsapp";

export * from "./contracts";
export * as endpoints from "./endpoints";
export * from "./hooks";
