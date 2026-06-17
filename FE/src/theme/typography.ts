import { I18nManager, TextStyle } from "react-native";

export type Locale = "en" | "ar";

export const fontFamilies = {
  enDisplay: "PlayfairDisplay_700Bold",
  enBody: "Inter_400Regular",
  enMedium: "Inter_500Medium",
  enSemiBold: "Inter_600SemiBold",
  arDisplay: "NotoNaskhArabic_700Bold",
  arBody: "IBMPlexSansArabic_400Regular",
  arMedium: "IBMPlexSansArabic_500Medium",
  arSemiBold: "IBMPlexSansArabic_600SemiBold",
  arBold: "IBMPlexSansArabic_700Bold",
} as const;

export function isArabic(locale: Locale) {
  return locale === "ar";
}

export function bodyFont(locale: Locale, weight: "regular" | "medium" | "semibold" = "regular") {
  if (isArabic(locale)) {
    if (weight === "semibold") return fontFamilies.arSemiBold;
    if (weight === "medium") return fontFamilies.arMedium;
    return fontFamilies.arBody;
  }
  if (weight === "semibold") return fontFamilies.enSemiBold;
  if (weight === "medium") return fontFamilies.enMedium;
  return fontFamilies.enBody;
}

export function displayFont(locale: Locale) {
  return isArabic(locale) ? fontFamilies.arDisplay : fontFamilies.enDisplay;
}

export function textAlign(locale: Locale): TextStyle["textAlign"] {
  return isArabic(locale) ? "right" : "left";
}

export function rowDirection(locale: Locale): "row" | "row-reverse" {
  return isArabic(locale) ? "row-reverse" : "row";
}

export function writingDirection(locale: Locale): TextStyle["writingDirection"] {
  return isArabic(locale) || I18nManager.isRTL ? "rtl" : "ltr";
}
