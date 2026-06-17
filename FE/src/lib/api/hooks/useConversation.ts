import { useQuery } from "@tanstack/react-query";
import { flags } from "../../featureFlags";
import { getConversation } from "../endpoints/customerTickets";
import { queryKeys } from "../queryKeys";
import type { AppError } from "../errors";
import type { ConversationFeed } from "../contracts";

export function useConversation() {
  return useQuery<ConversationFeed, AppError>({
    queryKey: queryKeys.customer.conversation(),
    queryFn: getConversation,
    enabled: flags.auth,
    staleTime: 15 * 1000,
  });
}
