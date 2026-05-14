"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowRight, Search } from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Badge, Card, Empty, PageHeader, Skeleton } from "@/components/ui";
import { useFormatters } from "@/hooks/use-formatters";

type SearchResults = {
  customers: Array<{ id: string; fullName: string; phoneE164: string; vipLevel?: string }>;
  tickets: Array<{ id: string; reference: string; title: string; status: string; createdAt: string }>;
  conversations: Array<{
    id: string;
    status: string;
    lastMessageAt: string;
    customer: { fullName: string };
  }>;
};

export default function SearchResultsPage() {
  const t = useTranslations("search");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("enums.ticketStatusLong");
  const tConvStatus = useTranslations("enums.conversationStatus");
  const params = useSearchParams();
  const fmt = useFormatters();
  const q = (params.get("q") ?? "").trim();

  const { data, isLoading } = useQuery<SearchResults>({
    queryKey: ["search", q],
    queryFn: async () => (await api.get(`/search?q=${encodeURIComponent(q)}`)).data,
    enabled: q.length > 0,
  });

  return (
    <div className="max-w-[1320px] mx-auto anim-rise">
      <PageHeader
        eyebrow={t("eyebrow")}
        title={q ? t("titleWithQuery", { q }) : t("title")}
        description={t("description")}
      />

      {!q ? (
        <Empty
          icon={<Search size={28} />}
          title={t("emptyTitle")}
          description={t("emptyHint")}
        />
      ) : isLoading ? (
        <Skeleton className="h-40" />
      ) : !data ||
        (data.customers.length === 0 &&
          data.tickets.length === 0 &&
          data.conversations.length === 0) ? (
        <Empty
          icon={<Search size={28} />}
          title={t("noResults", { q })}
          description={t("noResultsHint")}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card className="p-6">
            <h2 className="text-caption uppercase tracking-[0.16em] text-muted mb-4">
              {t("customers", { n: data.customers.length })}
            </h2>
            {data.customers.length === 0 ? (
              <p className="text-body text-muted italic">{tCommon("noResults")}</p>
            ) : (
              <ul className="divide-y divide-hairline -mx-1">
                {data.customers.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/dashboard/customers/${c.id}`}
                      className="group flex items-center gap-3 py-3 px-2 hover:bg-bg-soft rounded-2xl transition-colors"
                    >
                      <Avatar name={c.fullName} size={36} />
                      <div className="flex-1 min-w-0">
                        <div className="text-[14px] font-medium truncate">{c.fullName}</div>
                        <div className="text-caption text-muted truncate" dir="ltr">
                          {c.phoneE164}
                        </div>
                      </div>
                      <ArrowRight size={14} className="text-muted-2 rtl:rotate-180" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="text-caption uppercase tracking-[0.16em] text-muted mb-4">
              {t("tickets", { n: data.tickets.length })}
            </h2>
            {data.tickets.length === 0 ? (
              <p className="text-body text-muted italic">{tCommon("noResults")}</p>
            ) : (
              <ul className="divide-y divide-hairline -mx-1">
                {data.tickets.map((tk) => (
                  <li key={tk.id}>
                    <Link
                      href={`/dashboard/tickets/${tk.id}`}
                      className="group flex items-center gap-3 py-3 px-2 hover:bg-bg-soft rounded-2xl transition-colors"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="text-[14px] font-medium truncate">
                          {tk.reference} · {tk.title}
                        </div>
                        <div className="text-caption text-muted truncate">
                          {tStatus(tk.status)} · {fmt.relative(tk.createdAt)}
                        </div>
                      </div>
                      <Badge tone="neutral" size="sm">
                        {tStatus(tk.status)}
                      </Badge>
                      <ArrowRight size={14} className="text-muted-2 rtl:rotate-180" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="text-caption uppercase tracking-[0.16em] text-muted mb-4">
              {t("conversations", { n: data.conversations.length })}
            </h2>
            {data.conversations.length === 0 ? (
              <p className="text-body text-muted italic">{tCommon("noResults")}</p>
            ) : (
              <ul className="divide-y divide-hairline -mx-1">
                {data.conversations.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/dashboard/conversations/${c.id}`}
                      className="group flex items-center gap-3 py-3 px-2 hover:bg-bg-soft rounded-2xl transition-colors"
                    >
                      <Avatar name={c.customer?.fullName ?? "?"} size={32} />
                      <div className="flex-1 min-w-0">
                        <div className="text-[14px] font-medium truncate">
                          {c.customer?.fullName ?? "—"}
                        </div>
                        <div className="text-caption text-muted truncate">
                          {tConvStatus(c.status)} · {fmt.relative(c.lastMessageAt)}
                        </div>
                      </div>
                      <ArrowRight size={14} className="text-muted-2 rtl:rotate-180" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
