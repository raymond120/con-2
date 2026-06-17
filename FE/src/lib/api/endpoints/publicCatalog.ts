import { http } from "../client";
import type { PublicServiceType } from "../contracts";

/**
 * GET /v1/public/wave1-services
 *
 * Public, no auth. Returns Wave-1 active services for the tenant.
 * Source: `apps/api/src/public-catalog/public-catalog.controller.ts`.
 */
export function listWave1Services(): Promise<PublicServiceType[]> {
  return http.get<PublicServiceType[]>("/public/wave1-services");
}
