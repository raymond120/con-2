import type { Breadcrumb, LogLevel, LogScope } from "./types";

const CAP = 50;
let trail: Breadcrumb[] = [];

export function addBreadcrumb(level: LogLevel, scope: LogScope, msg: string) {
  trail.push({ ts: Date.now(), level, scope, msg });
  if (trail.length > CAP) trail = trail.slice(-CAP);
}

export function getBreadcrumbs(): Breadcrumb[] {
  return trail.slice();
}

export function clearBreadcrumbs() {
  trail = [];
}
