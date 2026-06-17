import Constants from "expo-constants";
import { Platform } from "react-native";

export type AppEnv = "development" | "preview" | "production";

type RawExtra = {
  apiBaseUrl?: string;
  whatsappPhone?: string;
  appEnv?: AppEnv;
  sentryDsn?: string;
};

const extra = (Constants.expoConfig?.extra ?? {}) as RawExtra;

function pick(name: string, ...candidates: Array<string | undefined>): string | undefined {
  for (const c of candidates) if (c && c.length > 0) return c;
  return undefined;
}

const declaredEnv = (process.env.EXPO_PUBLIC_APP_ENV ?? extra.appEnv) as AppEnv | undefined;
const APP_ENV: AppEnv = declaredEnv ?? (__DEV__ ? "development" : "production");

const API_BASE_URL =
  pick(
    "EXPO_PUBLIC_API_BASE_URL",
    process.env.EXPO_PUBLIC_API_BASE_URL,
    extra.apiBaseUrl,
  ) ?? "http://localhost:4000/v1";

const WHATSAPP_PHONE =
  pick(
    "EXPO_PUBLIC_WHATSAPP_PHONE",
    process.env.EXPO_PUBLIC_WHATSAPP_PHONE,
    extra.whatsappPhone,
  ) ?? "+97472072367";

const SENTRY_DSN =
  pick(
    "EXPO_PUBLIC_SENTRY_DSN",
    process.env.EXPO_PUBLIC_SENTRY_DSN,
    extra.sentryDsn,
  ) ?? "";

const APP_VERSION = Constants.expoConfig?.version ?? "0.0.0";
const APP_NAME = Constants.expoConfig?.name ?? "qatar-concierge-mobile";
const APP_SCHEME =
  (Array.isArray(Constants.expoConfig?.scheme)
    ? Constants.expoConfig?.scheme[0]
    : Constants.expoConfig?.scheme) ?? "qatarconcierge";

function assertHttps(url: string, label: string) {
  if (APP_ENV !== "production") return;
  if (!url.startsWith("https://")) {
    throw new Error(
      `[env] ${label} must be HTTPS in production, got: ${url}. ` +
        `Set EXPO_PUBLIC_${label.toUpperCase()} or extra.${label} in app.json.`,
    );
  }
}

function assertNonEmpty(value: string, label: string) {
  if (APP_ENV !== "production") return;
  if (!value) {
    throw new Error(`[env] ${label} must be set in production`);
  }
}

assertHttps(API_BASE_URL, "apiBaseUrl");
assertNonEmpty(APP_VERSION, "appVersion");

export const env = Object.freeze({
  APP_ENV,
  APP_NAME,
  APP_VERSION,
  APP_SCHEME,
  API_BASE_URL,
  WHATSAPP_PHONE,
  SENTRY_DSN,
  IS_DEV: APP_ENV === "development",
  IS_PROD: APP_ENV === "production",
  PLATFORM: Platform.OS,
});

export type Env = typeof env;
