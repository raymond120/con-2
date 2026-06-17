import { useQuery } from "@tanstack/react-query";
import { flags } from "../../featureFlags";
import { listWave1Services } from "../endpoints/publicCatalog";
import { queryKeys } from "../queryKeys";
import type { AppError } from "../errors";
import type { PublicServiceType } from "../contracts";

/**
 * Fetches the live BE Wave-1 service catalog.
 *
 * Gated behind `flags.liveCatalog` — the hook is `enabled: false` until
 * the catalog workstream (M2) flips the flag. Returns the typed BE shape;
 * the UI is responsible for joining icon/image metadata locally.
 */
export function usePublicServices() {
  return useQuery<PublicServiceType[], AppError>({
    queryKey: queryKeys.public.wave1Services(),
    queryFn: listWave1Services,
    enabled: flags.liveCatalog,
    staleTime: 5 * 60 * 1000,
  });
}
