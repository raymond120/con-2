/**
 * Auth seam. Empty for now — the auth workstream (M3) fills these in.
 *
 * Lives here so the API client can depend on a stable interface without
 * forcing a circular import on the future auth module.
 */

import { secureStore } from "./secureStore";

const ACCESS_TOKEN_KEY = "session.accessToken";

let memo: { token: string | null; loadedAt: number } | null = null;

export async function getAccessToken(): Promise<string | null> {
  if (memo) return memo.token;
  const token = await secureStore.getItem<string>(ACCESS_TOKEN_KEY);
  memo = { token, loadedAt: Date.now() };
  return token;
}

export function peekAccessToken(): string | null {
  return memo?.token ?? null;
}

export async function setAccessToken(token: string | null): Promise<void> {
  if (token) {
    await secureStore.setItem(ACCESS_TOKEN_KEY, token);
  } else {
    await secureStore.removeItem(ACCESS_TOKEN_KEY);
  }
  memo = { token, loadedAt: Date.now() };
}

type UnauthHandler = () => void;
let onUnauthenticatedHandler: UnauthHandler = () => {
  /* no-op until auth workstream */
};

export function setOnUnauthenticated(fn: UnauthHandler) {
  onUnauthenticatedHandler = fn;
}

export function notifyUnauthenticated() {
  try {
    onUnauthenticatedHandler();
  } catch {
    /* never let auth callbacks crash the app */
  }
}
