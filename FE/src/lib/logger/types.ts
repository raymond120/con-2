export type LogLevel = "debug" | "info" | "warn" | "error";

export const LEVELS: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

export type LogScope =
  | "boot"
  | "nav"
  | "api"
  | "auth"
  | "ui"
  | "payments"
  | "notifications"
  | "realtime"
  | "secure-store"
  | "device"
  | "unknown"
  | (string & {});

export type LogEntry = {
  /** Epoch ms. */
  ts: number;
  level: LogLevel;
  scope: LogScope;
  msg: string;
  /** Arbitrary structured fields (already redacted). */
  data?: Record<string, unknown>;
  /** Stringified error (already redacted). */
  err?: { name: string; message: string; stack?: string };
  /** Request id for API entries. */
  requestId?: string;
  /** Session-scoped device + app context. */
  context: LogContext;
};

export type LogContext = {
  sessionId: string;
  deviceId?: string;
  userId?: string;
  appVersion: string;
  appEnv: string;
  platform: string;
};

export type Breadcrumb = {
  ts: number;
  scope: LogScope;
  msg: string;
  level: LogLevel;
};

export interface LogTransport {
  name: string;
  enabled: () => boolean;
  send: (entry: LogEntry) => void;
}
