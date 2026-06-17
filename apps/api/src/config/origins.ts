const DEFAULT_DEV_WEB_ORIGIN = "http://localhost:3001";

export function parseAllowedOrigins(value: string | undefined, fallback: string[] = []): string[] {
  const raw = value?.trim();
  const origins = raw
    ? raw.split(",").map((origin) => origin.trim()).filter(Boolean)
    : fallback;

  return Array.from(new Set(origins.map((origin) => origin.replace(/\/$/, ""))));
}

export function defaultAllowedOrigins(): string[] {
  return parseAllowedOrigins(process.env.PUBLIC_WEB_ORIGIN ?? process.env.PUBLIC_WEB_URL, [DEFAULT_DEV_WEB_ORIGIN]);
}

export function isOriginAllowed(origin: string | undefined, allowedOrigins: string[]): boolean {
  if (!origin) return process.env.NODE_ENV !== "production";
  const normalized = origin.replace(/\/$/, "");
  return allowedOrigins.includes(normalized);
}

export function assertSafeProductionOrigins(name: string, allowedOrigins: string[]) {
  if (process.env.NODE_ENV !== "production") return;
  if (allowedOrigins.length === 0 || allowedOrigins.includes("*")) {
    throw new Error(`[FATAL] ${name} must be explicit in production.`);
  }
  for (const origin of allowedOrigins) {
    if (origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1")) {
      throw new Error(`[FATAL] ${name} contains a localhost origin in production: ${origin}`);
    }
  }
}
