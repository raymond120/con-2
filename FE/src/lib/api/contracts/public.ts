/**
 * Shape returned by `GET /v1/public/wave1-services`.
 * Mirrors `apps/api/src/public-catalog/public-catalog.controller.ts`.
 */
export type PublicServiceType = {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  active: boolean;
  launchWave: 1 | 2 | 3 | 4;
};
