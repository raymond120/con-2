import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { flags } from "../../featureFlags";
import { getMe, patchMe, type PatchMeBody } from "../endpoints/customerMe";
import { queryKeys } from "../queryKeys";
import type { AppError } from "../errors";
import type { CustomerSelf } from "../contracts";

export function useMe() {
  return useQuery<CustomerSelf, AppError>({
    queryKey: queryKeys.customer.me(),
    queryFn: getMe,
    enabled: flags.auth,
    staleTime: 60 * 1000,
  });
}

export function usePatchMe() {
  const qc = useQueryClient();
  return useMutation<CustomerSelf, AppError, PatchMeBody>({
    mutationFn: patchMe,
    onSuccess: (next) => {
      qc.setQueryData(queryKeys.customer.me(), next);
    },
  });
}
