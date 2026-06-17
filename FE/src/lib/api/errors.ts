import type { AxiosError } from "axios";

/**
 * Single error taxonomy for the entire transport layer. Screens render
 * exclusively off `AppError.userMessage(locale)` and switch on `kind`
 * for retry/redirect decisions — they never inspect axios internals.
 */

export type AppErrorKind =
  | "network"
  | "timeout"
  | "auth"
  | "forbidden"
  | "validation"
  | "not_found"
  | "conflict"
  | "rate_limited"
  | "server"
  | "unknown";

export type FieldError = { path: string; message: string; code?: string };

export type AppErrorOptions = {
  kind: AppErrorKind;
  message: string;
  status?: number;
  endpoint?: string;
  requestId?: string;
  retryAfterSec?: number;
  fields?: FieldError[];
  cause?: unknown;
};

export class AppError extends Error {
  readonly kind: AppErrorKind;
  readonly status?: number;
  readonly endpoint?: string;
  readonly requestId?: string;
  readonly retryAfterSec?: number;
  readonly fields?: FieldError[];
  readonly cause?: unknown;

  constructor(opts: AppErrorOptions) {
    super(opts.message);
    this.name = "AppError";
    this.kind = opts.kind;
    this.status = opts.status;
    this.endpoint = opts.endpoint;
    this.requestId = opts.requestId;
    this.retryAfterSec = opts.retryAfterSec;
    this.fields = opts.fields;
    this.cause = opts.cause;
  }

  isRetryable(): boolean {
    return this.kind === "network" || this.kind === "timeout" || this.kind === "server";
  }

  /**
   * Locale-aware user-facing copy. Returns short fragments only; screens
   * are free to wrap them in toast / inline / modal presentations.
   * Keep messages generic — no exposure of internal IDs or stack traces.
   */
  userMessage(locale: "en" | "ar" = "en"): string {
    const map: Record<AppErrorKind, { en: string; ar: string }> = {
      network: {
        en: "You appear to be offline. Please check your connection.",
        ar: "يبدو أنك غير متصل بالإنترنت. تحقق من الاتصال وحاول مجدداً.",
      },
      timeout: {
        en: "The request took too long. Please try again.",
        ar: "استغرق الطلب وقتاً طويلاً. حاول مرة أخرى.",
      },
      auth: {
        en: "Please sign in to continue.",
        ar: "يرجى تسجيل الدخول للمتابعة.",
      },
      forbidden: {
        en: "You don't have access to this.",
        ar: "ليس لديك صلاحية الوصول.",
      },
      validation: {
        en: "Please check the highlighted fields.",
        ar: "يرجى مراجعة الحقول المظللة.",
      },
      not_found: {
        en: "We couldn't find what you were looking for.",
        ar: "تعذر العثور على ما تبحث عنه.",
      },
      conflict: {
        en: "That action can't be completed right now.",
        ar: "تعذر إكمال الإجراء حالياً.",
      },
      rate_limited: {
        en: "You're going a bit fast. Please wait a moment.",
        ar: "الطلبات سريعة جداً. انتظر لحظة ثم أعد المحاولة.",
      },
      server: {
        en: "Something went wrong on our side. Please try again shortly.",
        ar: "حدث خطأ من جانبنا. حاول بعد قليل.",
      },
      unknown: {
        en: "Something unexpected happened.",
        ar: "حدث خطأ غير متوقع.",
      },
    };
    return map[this.kind][locale];
  }
}

function bodyToFields(body: unknown): FieldError[] | undefined {
  if (!body || typeof body !== "object") return undefined;
  const b = body as Record<string, unknown>;
  // Nest's class-validator format (commonest case)
  if (Array.isArray(b.message)) {
    return (b.message as unknown[]).map((m) => ({
      path: "",
      message: typeof m === "string" ? m : JSON.stringify(m),
    }));
  }
  // Zod ParseError format (used by some BE routes)
  if (Array.isArray(b.issues)) {
    return (b.issues as Array<{ path?: unknown[]; message?: string; code?: string }>).map(
      (i) => ({
        path: Array.isArray(i.path) ? i.path.join(".") : "",
        message: i.message ?? "Invalid value",
        code: i.code,
      }),
    );
  }
  return undefined;
}

function pickEndpoint(err: AxiosError): string | undefined {
  const cfg = err.config;
  if (!cfg) return undefined;
  const method = (cfg.method ?? "GET").toUpperCase();
  return `${method} ${cfg.url ?? ""}`.trim();
}

export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  const ax = err as AxiosError;
  const isAxios = !!ax && typeof ax === "object" && "isAxiosError" in ax;
  if (!isAxios) {
    return new AppError({
      kind: "unknown",
      message: err instanceof Error ? err.message : String(err),
      cause: err,
    });
  }
  const endpoint = pickEndpoint(ax);
  const requestId = (ax.response?.headers as Record<string, string> | undefined)?.["x-request-id"];

  if (ax.code === "ECONNABORTED" || ax.code === "ETIMEDOUT") {
    return new AppError({
      kind: "timeout",
      message: "Request timeout",
      endpoint,
      requestId,
      cause: err,
    });
  }
  if (!ax.response) {
    return new AppError({
      kind: "network",
      message: ax.message || "Network error",
      endpoint,
      requestId,
      cause: err,
    });
  }

  const status = ax.response.status;
  const body = ax.response.data;
  const fields = bodyToFields(body);
  const retryAfter = Number(
    (ax.response.headers as Record<string, string> | undefined)?.["retry-after"] ?? "",
  );
  const retryAfterSec = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined;

  let kind: AppErrorKind = "unknown";
  if (status === 400 || status === 422) kind = "validation";
  else if (status === 401) kind = "auth";
  else if (status === 403) kind = "forbidden";
  else if (status === 404) kind = "not_found";
  else if (status === 409) kind = "conflict";
  else if (status === 429) kind = "rate_limited";
  else if (status >= 500) kind = "server";

  return new AppError({
    kind,
    status,
    message:
      typeof body === "object" && body && "message" in body
        ? String((body as { message: unknown }).message)
        : ax.message,
    endpoint,
    requestId,
    retryAfterSec,
    fields,
    cause: err,
  });
}
