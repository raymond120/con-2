"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  formatQar as baseFormatQar,
  compactNumber as baseCompactNumber,
  relativeTime as baseRelativeTime,
  type AppLocale,
} from "@/lib/utils";

export function useAppLocale(): AppLocale {
  const l = useLocale();
  return l === "ar" ? "ar" : "en";
}

/** Locale-aware formatters bound to the active locale. */
export function useFormatters() {
  const locale = useAppLocale();
  return useMemo(
    () => ({
      locale,
      qar: (n: number | string | null | undefined, opts?: { compact?: boolean }) =>
        baseFormatQar(n, { ...opts, locale }),
      compact: (n: number | string | null | undefined) => baseCompactNumber(n, locale),
      relative: (input: string | Date | null | undefined) =>
        baseRelativeTime(input, locale),
      number: (n: number | string | null | undefined, opts?: Intl.NumberFormatOptions) => {
        const v = Number(n ?? 0);
        if (!isFinite(v)) return "—";
        return new Intl.NumberFormat(locale === "ar" ? "ar-QA" : "en-QA", opts).format(v);
      },
      percent: (n: number | string | null | undefined, fractionDigits = 0) => {
        const v = Number(n ?? 0);
        if (!isFinite(v)) return "—";
        return new Intl.NumberFormat(locale === "ar" ? "ar-QA" : "en-QA", {
          style: "percent",
          minimumFractionDigits: fractionDigits,
          maximumFractionDigits: fractionDigits,
        }).format(v);
      },
    }),
    [locale],
  );
}

/** Safely translate an enum value with a fallback to a humanised version. */
export function useEnumLabel(namespace: string) {
  const t = useTranslations(namespace);
  return (value?: string | null): string => {
    if (!value) return "—";
    try {
      const out = t(value as never);
      // next-intl returns the key wrapped in quotes when missing in some setups
      if (typeof out === "string" && out.length > 0 && out !== value) return out;
      return out;
    } catch {
      return value.replace(/_/g, " ").toLowerCase();
    }
  };
}
