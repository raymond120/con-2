import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { log } from "../logger";

/**
 * Typed wrapper around expo-secure-store.
 *
 * Constraints:
 *   - Keys are app-scoped and namespaced (`qc:` prefix).
 *   - Values are JSON-serialized; readers get the typed value back.
 *   - iOS keychain access defaults to WHEN_UNLOCKED_THIS_DEVICE_ONLY so
 *     tokens never sync to iCloud or move with restore-to-new-device.
 *   - Web has no SecureStore — we use a process-memory fallback and warn
 *     loudly so engineers know not to store long-lived secrets in the web
 *     build. (Web auth, when we build it, will rely on HttpOnly cookies.)
 */

// expo-secure-store key charset: [A-Za-z0-9._-]. A colon would be rejected
// at runtime, so we namespace with an underscore.
const KEY_PREFIX = "qc_";

const memoryFallback = new Map<string, string>();

function k(key: string) {
  return `${KEY_PREFIX}${key}`;
}

const isWeb = Platform.OS === "web";

const nativeOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

let warnedWeb = false;
function warnWebOnce() {
  if (warnedWeb || !isWeb) return;
  warnedWeb = true;
  log.warn(
    "secure-store",
    "SecureStore on web uses an in-memory fallback. Do not store long-lived secrets.",
  );
}

export const secureStore = {
  async setItem<T>(key: string, value: T): Promise<void> {
    const serialized = JSON.stringify(value);
    if (isWeb) {
      warnWebOnce();
      memoryFallback.set(k(key), serialized);
      return;
    }
    try {
      await SecureStore.setItemAsync(k(key), serialized, nativeOptions);
    } catch (err) {
      log.error("secure-store", "setItem failed", err, { key });
      throw err;
    }
  },

  async getItem<T>(key: string): Promise<T | null> {
    let raw: string | null;
    if (isWeb) {
      warnWebOnce();
      raw = memoryFallback.get(k(key)) ?? null;
    } else {
      try {
        raw = await SecureStore.getItemAsync(k(key), nativeOptions);
      } catch (err) {
        log.error("secure-store", "getItem failed", err, { key });
        return null;
      }
    }
    if (raw == null) return null;
    try {
      return JSON.parse(raw) as T;
    } catch (err) {
      log.warn("secure-store", "stored value was not JSON; deleting", {
        data: { key },
      });
      await this.removeItem(key);
      return null;
    }
  },

  async removeItem(key: string): Promise<void> {
    if (isWeb) {
      memoryFallback.delete(k(key));
      return;
    }
    try {
      await SecureStore.deleteItemAsync(k(key), nativeOptions);
    } catch (err) {
      log.warn("secure-store", "removeItem failed", { data: { key }, err } as never);
    }
  },
};

export type SecureStoreApi = typeof secureStore;
