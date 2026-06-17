import { usePreferencesStore } from "@/store/preferences";
import type { Locale } from "@/theme/typography";
import { ar } from "./locales/ar";
import { en } from "./locales/en";

export const translations = { en, ar } as const;

type Dictionary = typeof en;
type Join<K, P> = K extends string | number
  ? P extends string | number
    ? `${K}.${P}`
    : never
  : never;

export type TranslationKey<T = Dictionary> = T extends string
  ? never
  : {
      [K in keyof T & string]: T[K] extends string ? K : Join<K, TranslationKey<T[K]>>;
    }[keyof T & string];

type TranslationParams = Record<string, string | number>;

function readPath(source: unknown, key: string): string | undefined {
  const value = key.split(".").reduce<unknown>((node, part) => {
    if (!node || typeof node !== "object") return undefined;
    return (node as Record<string, unknown>)[part];
  }, source);
  return typeof value === "string" ? value : undefined;
}

function interpolate(value: string, params?: TranslationParams) {
  if (!params) return value;
  return value.replace(/\{(\w+)\}/g, (_, token: string) =>
    Object.prototype.hasOwnProperty.call(params, token) ? String(params[token]) : `{${token}}`,
  );
}

export function translate(locale: Locale, key: TranslationKey, params?: TranslationParams) {
  const value = readPath(translations[locale], key) ?? readPath(translations.en, key) ?? key;
  return interpolate(value, params);
}

export function useI18n() {
  const locale = usePreferencesStore((state) => state.locale);
  return {
    locale,
    t: (key: TranslationKey, params?: TranslationParams) => translate(locale, key, params),
  };
}

