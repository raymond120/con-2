import { PropsWithChildren, useEffect, useMemo } from "react";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { env } from "@/lib/env";
import { log, setLogContext } from "@/lib/logger";
import { AppError } from "@/lib/api";
import { getOrCreateDeviceId } from "@/lib/security";
import { hydratePreferences } from "@/store/preferences";
import { initObservability } from "@/lib/observability/sentry";

export function AppProviders({ children }: PropsWithChildren) {
  const queryClient = useMemo(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: (failureCount, error) => {
              if (failureCount >= 2) return false;
              if (error instanceof AppError) return error.isRetryable();
              return false;
            },
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
          mutations: {
            retry: false,
          },
        },
        queryCache: new QueryCache({
          onError: (error, query) => {
            log.warn("api", "query error", {
              data: {
                key: query.queryKey,
                kind: error instanceof AppError ? error.kind : "unknown",
              },
            });
          },
        }),
        mutationCache: new MutationCache({
          onError: (error, _vars, _ctx, mutation) => {
            log.warn("api", "mutation error", {
              data: {
                key: mutation.options.mutationKey,
                kind: error instanceof AppError ? error.kind : "unknown",
              },
            });
          },
        }),
      }),
    [],
  );

  useEffect(() => {
    log.info("boot", "app starting", {
      data: { env: env.APP_ENV, version: env.APP_VERSION, platform: env.PLATFORM },
    });
    void getOrCreateDeviceId().then((id) => {
      setLogContext({ deviceId: id });
      log.debug("device", "device id ready");
    });
    void hydratePreferences();
    initObservability();
  }, []);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
