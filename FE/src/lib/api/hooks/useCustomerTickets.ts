import { useQuery } from "@tanstack/react-query";
import { flags } from "../../featureFlags";
import { getTicket, listTickets } from "../endpoints/customerTickets";
import { queryKeys } from "../queryKeys";
import type { AppError } from "../errors";
import type { Ticket, TicketDetail } from "../contracts";

export function useCustomerTickets() {
  return useQuery<Ticket[], AppError>({
    queryKey: queryKeys.customer.tickets(),
    queryFn: listTickets,
    enabled: flags.liveTickets && flags.auth,
    staleTime: 30 * 1000,
  });
}

export function useCustomerTicket(id: string | undefined) {
  return useQuery<TicketDetail, AppError>({
    queryKey: queryKeys.customer.ticket(id ?? ""),
    queryFn: () => getTicket(id as string),
    enabled: !!id && flags.liveTickets && flags.auth,
    staleTime: 15 * 1000,
  });
}
