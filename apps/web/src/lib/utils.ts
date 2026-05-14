import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type AppLocale = "en" | "ar";

const NUMBER_LOCALE: Record<AppLocale, string> = {
  en: "en-QA",
  ar: "ar-QA",
};

export function formatQar(
  amount: number | string | null | undefined,
  opts?: { compact?: boolean; locale?: AppLocale },
) {
  const v = Number(amount ?? 0);
  if (!isFinite(v)) return "—";
  return new Intl.NumberFormat(NUMBER_LOCALE[opts?.locale ?? "en"], {
    style: "currency",
    currency: "QAR",
    maximumFractionDigits: 0,
    notation: opts?.compact ? "compact" : "standard",
  }).format(v);
}

export function compactNumber(
  n: number | string | null | undefined,
  locale: AppLocale = "en",
) {
  const v = Number(n ?? 0);
  if (!isFinite(v)) return "—";
  return new Intl.NumberFormat(NUMBER_LOCALE[locale], { notation: "compact" }).format(v);
}

export function relativeTime(
  input: string | Date | null | undefined,
  locale: AppLocale = "en",
): string {
  if (!input) return "—";
  const d = typeof input === "string" ? new Date(input) : input;
  const diff = (d.getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat(NUMBER_LOCALE[locale], { numeric: "auto" });
  if (abs < 60) return rtf.format(Math.round(diff), "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 7) return rtf.format(Math.round(diff / 86400), "day");
  return d.toLocaleDateString(NUMBER_LOCALE[locale], { month: "short", day: "numeric" });
}

/**
 * Resolve a backend asset URL into a fully-qualified URL the browser can load.
 *
 * The API returns avatar URLs like `/v1/avatars/<key>` (relative). Those need
 * to point at the API origin, not the web origin. Absolute URLs and data URLs
 * pass through untouched.
 */
export function resolveApiAsset(src?: string | null): string | undefined {
  if (!src) return undefined;
  if (/^(https?:|data:|blob:)/i.test(src)) return src;
  const base =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://localhost:4000";
  return `${base}${src.startsWith("/") ? "" : "/"}${src}`;
}

export function initials(name?: string | null): string {
  if (!name) return "•";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

export type VipTone = "REGULAR" | "SILVER" | "GOLD" | "PLATINUM" | string;

export function vipBadgeClasses(level?: VipTone) {
  switch (level) {
    case "PLATINUM":
      return "bg-[#EEF2F8] text-[#56657A] ring-1 ring-inset ring-[#D7DEE8]";
    case "GOLD":
      return "bg-[#FBF3DE] text-[#8A6A1F] ring-1 ring-inset ring-[#EFD9A1]";
    case "SILVER":
      return "bg-[#F1F2F4] text-[#525866] ring-1 ring-inset ring-[#DBDDE2]";
    default:
      return "bg-[#F4F1EC] text-[#6B6357] ring-1 ring-inset ring-[#E5DFD5]";
  }
}

const SERVICE_TINTS: Record<string, { fg: string; bg: string; ring: string }> = {
  restaurant: { fg: "#9C5430", bg: "#FCEAD7", ring: "#F2D5B6" },
  hotel: { fg: "#3B4DA8", bg: "#E5E9FB", ring: "#C9D2F4" },
  flight: { fg: "#1F4E8C", bg: "#E1ECF8", ring: "#C0D6EF" },
  luxury_car_rental: { fg: "#8A4F11", bg: "#FCE9D2", ring: "#F2D2A8" },
  chauffeur: { fg: "#3D4F8A", bg: "#E7ECF7", ring: "#CAD2EE" },
  yacht_charter: { fg: "#1B5670", bg: "#DCEDF4", ring: "#B6D6E1" },
  private_jet: { fg: "#3A3F4A", bg: "#E9EAEE", ring: "#D2D5DD" },
  vip_events: { fg: "#9A2841", bg: "#FBE0E6", ring: "#F1B7C2" },
  home_spa: { fg: "#296A66", bg: "#DDEEEC", ring: "#B7DCD8" },
  home_beauty: { fg: "#993970", bg: "#FBE2EE", ring: "#F1BFD8" },
  home_healthcare: { fg: "#1F6F47", bg: "#DDF0E5", ring: "#B7DEC7" },
  personal_trainer: { fg: "#923215", bg: "#FCE0D5", ring: "#F4BCAA" },
  airport_vip: { fg: "#5B398F", bg: "#EBE2F6", ring: "#D2C0EB" },
  visa_travel: { fg: "#15634F", bg: "#DBEEE6", ring: "#B5DACC" },
  wellness_retreat: { fg: "#385C28", bg: "#E4EFD8", ring: "#C5DEAE" },
  event_planning: { fg: "#5B2A99", bg: "#ECDFF8", ring: "#D5BEEF" },
  private_chef: { fg: "#5C6B19", bg: "#EFF1D5", ring: "#DDE2A5" },
  real_estate: { fg: "#1F5564", bg: "#DCEAEF", ring: "#B7D3DC" },
  car_care: { fg: "#3F4853", bg: "#E8EAEE", ring: "#D2D6DC" },
  legal_services: { fg: "#374151", bg: "#E5E7EB", ring: "#CBD5E1" },
  government: { fg: "#4B5563", bg: "#E5E7EB", ring: "#D1D5DB" },
  translation: { fg: "#0F766E", bg: "#D1FAE5", ring: "#A7F3D0" },
  delivery: { fg: "#92400E", bg: "#FDE68A", ring: "#FCD34D" },
  shopping: { fg: "#9D174D", bg: "#FCE7F3", ring: "#FBCFE8" },
  default: { fg: "#5C6470", bg: "#EFF0F3", ring: "#DCDFE5" },
};

export function serviceTint(code?: string | null) {
  return SERVICE_TINTS[code ?? "default"] ?? SERVICE_TINTS.default;
}
