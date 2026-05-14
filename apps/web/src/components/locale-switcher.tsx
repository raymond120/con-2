"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

type Locale = "en" | "ar";

export function LocaleSwitcher() {
  const current = (useLocale() as Locale) ?? "en";
  const [switching, setSwitching] = useState(false);

  async function switchLocale(locale: Locale) {
    if (switching || current === locale) return;
    setSwitching(true);
    document.cookie = `cg_lang=${locale};path=/;max-age=${30 * 24 * 60 * 60};SameSite=Lax`;
    try {
      await api.patch("/operators/me", { language: locale });
    } catch {
      /* keep cookie change even if backend write fails */
    }
    window.location.reload();
  }

  return (
    <div
      className="inline-flex items-center gap-0.5 text-caption rounded-pill bg-bg-soft p-0.5"
      role="group"
      aria-label="Language"
    >
      <button
        type="button"
        className={cn(
          "px-2.5 h-7 rounded-full transition-colors",
          current === "en"
            ? "bg-surface text-foreground font-medium shadow-xs"
            : "text-muted hover:text-foreground",
        )}
        onClick={() => switchLocale("en")}
        disabled={switching || current === "en"}
        aria-pressed={current === "en"}
      >
        EN
      </button>
      <button
        type="button"
        className={cn(
          "px-2.5 h-7 rounded-full transition-colors font-arabic",
          current === "ar"
            ? "bg-surface text-foreground font-medium shadow-xs"
            : "text-muted hover:text-foreground",
        )}
        onClick={() => switchLocale("ar")}
        disabled={switching || current === "ar"}
        aria-pressed={current === "ar"}
      >
        عربي
      </button>
    </div>
  );
}
