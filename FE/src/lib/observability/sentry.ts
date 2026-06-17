import { env } from "@/lib/env";
import { log, subscribeLogs } from "@/lib/logger";
import type { LogEntry } from "@/lib/logger";

/**
 * Sentry seam. We intentionally do NOT import `@sentry/react-native` here
 * yet — adding the SDK is a release-engineering decision tracked in M7.
 *
 * When the dep is installed, fill in the two `// SENTRY: ...` blocks
 * below. Until then, this module wires `warn`+`error` logs into a tiny
 * console-shaped buffer that mirrors what Sentry would receive, so the
 * shape can be reviewed.
 */

type SentryShape = {
  init: (opts: { dsn: string; environment: string; release: string }) => void;
  addBreadcrumb: (b: { level: string; category: string; message: string; data?: unknown }) => void;
  captureException: (e: unknown, ctx?: { extra?: unknown; tags?: Record<string, string> }) => void;
  captureMessage: (m: string, level?: string) => void;
};

let sentry: SentryShape | null = null;

export function initObservability() {
  if (!env.SENTRY_DSN) {
    log.debug("boot", "sentry dsn not set; observability disabled");
    return;
  }
  // SENTRY: replace this block with the real SDK init once installed.
  // import * as Sentry from "@sentry/react-native";
  // Sentry.init({ dsn: env.SENTRY_DSN, environment: env.APP_ENV, release: `${env.APP_NAME}@${env.APP_VERSION}` });
  // sentry = Sentry as unknown as SentryShape;
  log.info("boot", "observability stub active (Sentry SDK not installed)");

  // Mirror logger output to Sentry breadcrumbs / events.
  subscribeLogs((entry: LogEntry) => {
    if (!sentry) return;
    sentry.addBreadcrumb({
      level: entry.level,
      category: entry.scope,
      message: entry.msg,
      data: entry.data,
    });
    if (entry.level === "error" && entry.err) {
      sentry.captureException(new Error(entry.err.message), {
        tags: { scope: entry.scope, requestId: entry.requestId ?? "" },
        extra: entry.data,
      });
    } else if (entry.level === "warn") {
      sentry.captureMessage(entry.msg, "warning");
    }
  });
}
