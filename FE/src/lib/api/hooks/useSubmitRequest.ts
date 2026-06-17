import { useMutation, useQueryClient } from "@tanstack/react-query";
import { submitRequest } from "../endpoints/customerRequests";
import { queryKeys } from "../queryKeys";
import type { AppError } from "../errors";
import type { SubmitRequestBody, SubmitRequestResponse } from "../contracts";

/**
 * Mutation hook for `POST /v1/customer/requests`. Generates an
 * idempotency key per attempt; callers can override via `meta.idempotencyKey`
 * when retrying a known-failed submit.
 */
export function useSubmitRequest() {
  const qc = useQueryClient();
  return useMutation<
    SubmitRequestResponse,
    AppError,
    SubmitRequestBody & { idempotencyKey?: string }
  >({
    mutationFn: async ({ idempotencyKey, ...body }) => {
      const key = idempotencyKey ?? cryptoRandom();
      return submitRequest(body, { idempotencyKey: key });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.customer.tickets() });
      qc.invalidateQueries({ queryKey: queryKeys.customer.conversation() });
    },
  });
}

function cryptoRandom(): string {
  const r = (n: number) =>
    Math.floor(Math.random() * n)
      .toString(16)
      .padStart(2, "0");
  return `${r(256)}${r(256)}-${r(256)}${r(256)}-4${r(16).slice(1)}${r(256).slice(0, 1)}-${r(256)}-${r(256)}${r(256)}${r(256)}`;
}
