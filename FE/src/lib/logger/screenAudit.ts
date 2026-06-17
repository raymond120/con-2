import { useEffect, useRef } from "react";
import { usePathname, useSegments } from "expo-router";
import { log } from "./logger";

/**
 * Mount once at the root layout. Emits a `nav` log every time the active
 * route changes, with the previous route and the time spent on it. Cheap
 * — just two `useState`-free refs.
 */
export function ScreenAudit() {
  const pathname = usePathname();
  const segments = useSegments();
  const lastPath = useRef<string | null>(null);
  const enteredAt = useRef<number>(Date.now());

  useEffect(() => {
    const from = lastPath.current;
    const to = pathname;
    const now = Date.now();
    const durationMs = from ? now - enteredAt.current : undefined;
    log.info("nav", from ? "screen change" : "screen enter", {
      data: {
        from,
        to,
        segments,
        durationMs,
      },
    });
    lastPath.current = to;
    enteredAt.current = now;
  }, [pathname, segments]);

  return null;
}
