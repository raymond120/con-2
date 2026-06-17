import { env } from "../env";
import { addBreadcrumb } from "./breadcrumbs";
import { redactError, redactValue } from "./redact";
import { defaultTransports } from "./transports";
import type {
  LogContext,
  LogEntry,
  LogLevel,
  LogScope,
  LogTransport,
} from "./types";
import { LEVELS } from "./types";

function rid() {
  // Inline tiny uuid v4 to avoid pulling a crypto polyfill at module load.
  const r = (n: number) =>
    Math.floor(Math.random() * n)
      .toString(16)
      .padStart(2, "0");
  return `${r(256)}${r(256)}-${r(256)}${r(256)}-4${r(16).slice(1)}${r(256).slice(0, 1)}-${r(256)}-${r(256)}${r(256)}${r(256)}`;
}

const baseContext: LogContext = {
  sessionId: rid(),
  appVersion: env.APP_VERSION,
  appEnv: env.APP_ENV,
  platform: env.PLATFORM,
};

let context: LogContext = { ...baseContext };

let transports: LogTransport[] = defaultTransports;
let minLevel: LogLevel = env.IS_DEV ? "debug" : "info";

export function setLogLevel(level: LogLevel) {
  minLevel = level;
}

export function setLogContext(patch: Partial<LogContext>) {
  context = { ...context, ...patch };
}

export function getLogContext(): LogContext {
  return context;
}

export function setLogTransports(next: LogTransport[]) {
  transports = next;
}

type LogMeta = {
  data?: Record<string, unknown>;
  err?: unknown;
  requestId?: string;
};

function shouldLog(level: LogLevel): boolean {
  return LEVELS[level] >= LEVELS[minLevel];
}

function emit(level: LogLevel, scope: LogScope, msg: string, meta?: LogMeta) {
  if (!shouldLog(level)) return;
  const safeData = meta?.data
    ? (redactValue(meta.data) as Record<string, unknown>)
    : undefined;
  const safeErr = meta?.err ? redactError(meta.err) : undefined;
  const entry: LogEntry = {
    ts: Date.now(),
    level,
    scope,
    msg,
    data: safeData,
    err: safeErr,
    requestId: meta?.requestId,
    context,
  };
  addBreadcrumb(level, scope, msg);
  for (const t of transports) {
    if (!t.enabled()) continue;
    try {
      t.send(entry);
    } catch {
      // Transport failure must never crash the app.
    }
  }
}

export const log = {
  debug: (scope: LogScope, msg: string, meta?: LogMeta) => emit("debug", scope, msg, meta),
  info: (scope: LogScope, msg: string, meta?: LogMeta) => emit("info", scope, msg, meta),
  warn: (scope: LogScope, msg: string, meta?: LogMeta) => emit("warn", scope, msg, meta),
  error: (scope: LogScope, msg: string, err?: unknown, data?: Record<string, unknown>) =>
    emit("error", scope, msg, { err, data }),
};

export type Logger = typeof log;
