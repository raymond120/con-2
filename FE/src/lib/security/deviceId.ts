import { secureStore } from "./secureStore";
import { log, setLogContext } from "../logger";

const KEY = "device-id";

function uuid(): string {
  const r = (n: number) =>
    Math.floor(Math.random() * n)
      .toString(16)
      .padStart(2, "0");
  return `${r(256)}${r(256)}-${r(256)}${r(256)}-4${r(16).slice(1)}${r(256).slice(0, 1)}-${r(256)}-${r(256)}${r(256)}${r(256)}`;
}

let cached: string | null = null;

/**
 * Stable, per-install identifier. Generated on first call and persisted in
 * SecureStore. Survives app restarts; cleared on uninstall. Included on
 * every API request as `x-device-id` and on every log entry via context.
 */
export async function getOrCreateDeviceId(): Promise<string> {
  if (cached) return cached;
  const existing = await secureStore.getItem<string>(KEY);
  if (existing) {
    cached = existing;
    setLogContext({ deviceId: cached });
    return cached;
  }
  const next = uuid();
  try {
    await secureStore.setItem(KEY, next);
  } catch (err) {
    log.warn("device", "could not persist device id; using ephemeral", {
      data: { err: String(err) },
    });
  }
  cached = next;
  setLogContext({ deviceId: cached });
  return cached;
}

/** Synchronous read of the cached value; null until first async call. */
export function peekDeviceId(): string | null {
  return cached;
}
