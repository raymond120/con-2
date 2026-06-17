import { env } from "../env";
import type { LogEntry, LogTransport } from "./types";

/** Pretty console transport — DEV only. */
export const consoleTransport: LogTransport = {
  name: "console",
  enabled: () => env.IS_DEV,
  send(entry) {
    const tag = `[${entry.level.toUpperCase()}] ${entry.scope}`;
    const line = `${tag} ${entry.msg}`;
    const payload: unknown[] = [];
    if (entry.data && Object.keys(entry.data).length > 0) payload.push(entry.data);
    if (entry.err) payload.push(entry.err);
    /* eslint-disable no-console */
    switch (entry.level) {
      case "debug":
        console.debug(line, ...payload);
        break;
      case "info":
        console.info(line, ...payload);
        break;
      case "warn":
        console.warn(line, ...payload);
        break;
      case "error":
        console.error(line, ...payload);
        break;
    }
    /* eslint-enable no-console */
  },
};

/** Fixed-size ring buffer feeding the dev overlay. */
class RingBuffer<T> {
  private buf: T[] = [];
  constructor(private readonly capacity: number) {}
  push(item: T) {
    this.buf.push(item);
    if (this.buf.length > this.capacity) this.buf.shift();
  }
  snapshot(): T[] {
    return this.buf.slice();
  }
  clear() {
    this.buf = [];
  }
  get size() {
    return this.buf.length;
  }
}

const MEMORY_CAPACITY = env.IS_DEV ? 500 : 100;
const buffer = new RingBuffer<LogEntry>(MEMORY_CAPACITY);
const listeners = new Set<(entry: LogEntry) => void>();

export const memoryTransport: LogTransport = {
  name: "memory",
  enabled: () => true,
  send(entry) {
    buffer.push(entry);
    for (const fn of listeners) {
      try {
        fn(entry);
      } catch {
        // listeners must never break the logger
      }
    }
  },
};

export function getRecentLogs(): LogEntry[] {
  return buffer.snapshot();
}

export function clearLogs() {
  buffer.clear();
}

export function subscribeLogs(fn: (entry: LogEntry) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * Placeholder remote transport. Wired in M7 to Sentry / OTLP. No-op for now.
 * Kept here so the logger has a stable shape and we can drop the real sender
 * in without touching call sites.
 */
export const remoteTransport: LogTransport = {
  name: "remote",
  enabled: () => false,
  send() {
    /* no-op until M7 */
  },
};

export const defaultTransports: LogTransport[] = [
  consoleTransport,
  memoryTransport,
  remoteTransport,
];
