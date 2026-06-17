import { create } from "zustand";
import * as Localization from "expo-localization";
import { secureStore } from "@/lib/security";
import { log } from "@/lib/logger";
import type { Locale } from "@/theme/typography";

type PreferencesState = {
  locale: Locale;
  hydrated: boolean;
  setLocale: (locale: Locale) => void;
  _hydrate: () => Promise<void>;
};

const STORAGE_KEY = "preferences.v1";

function detectDeviceLocale(): Locale {
  try {
    const code = Localization.getLocales()[0]?.languageCode;
    return code === "ar" ? "ar" : "en";
  } catch {
    return "en";
  }
}

export const usePreferencesStore = create<PreferencesState>((set, get) => ({
  locale: detectDeviceLocale(),
  hydrated: false,

  setLocale: (locale) => {
    set({ locale });
    void secureStore
      .setItem(STORAGE_KEY, { locale })
      .catch((err) => log.warn("ui", "persist locale failed", { data: { err: String(err) } }));
  },

  _hydrate: async () => {
    if (get().hydrated) return;
    try {
      const persisted = await secureStore.getItem<{ locale?: Locale }>(STORAGE_KEY);
      if (persisted?.locale === "ar" || persisted?.locale === "en") {
        set({ locale: persisted.locale, hydrated: true });
        log.debug("ui", "locale hydrated", { data: { locale: persisted.locale } });
        return;
      }
    } catch (err) {
      log.warn("ui", "locale hydration failed", { data: { err: String(err) } });
    }
    set({ hydrated: true });
  },
}));

export async function hydratePreferences() {
  await usePreferencesStore.getState()._hydrate();
}
