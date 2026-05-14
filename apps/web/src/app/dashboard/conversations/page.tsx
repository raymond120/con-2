"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, MessagesSquare, Pin, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { Avatar, Badge, Card, Empty, Input, PageHeader, Skeleton } from "@/components/ui";
import { cn, vipBadgeClasses } from "@/lib/utils";
import { useFormatters } from "@/hooks/use-formatters";

const STATUS_TONE: Record<string, any> = {
  ACTIVE_AI: "primary",
  PENDING_HUMAN: "warning",
  HUMAN_TAKEOVER: "success",
  RESOLVED: "neutral",
};

const FILTERS = [
  { key: "filterAll", status: null },
  { key: "filterPending", status: "PENDING_HUMAN" },
  { key: "filterTakeover", status: "HUMAN_TAKEOVER" },
  { key: "filterAi", status: "ACTIVE_AI" },
] as const;

export default function ConversationsPage() {
  const t = useTranslations("conversations");
  const tStatus = useTranslations("enums.conversationStatus");
  const tVip = useTranslations("enums.vipLevel");
  const fmt = useFormatters();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["conversations"],
    queryFn: async () => (await api.get("/conversations")).data,
    refetchInterval: 6_000,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ((data ?? []) as any[]).filter((c) => {
      if (statusFilter && c.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        c.customer?.fullName,
        c.customer?.preferredName,
        c.customer?.phoneE164,
        c.messages?.[0]?.text,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [data, search, statusFilter]);

  return (
    <div className="max-w-[1400px] mx-auto anim-rise">
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        actions={null}
      />

      <div className="mb-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="flex-1 max-w-md">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchPlaceholder")}
            leadingIcon={<Search size={16} />}
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mb-1 sm:pb-0 sm:mb-0">
          {FILTERS.map((f) => {
            const active = statusFilter === f.status;
            return (
              <button
                key={f.key}
                onClick={() => setStatusFilter(f.status)}
                className={cn(
                  "px-3 h-8 rounded-pill text-[12px] whitespace-nowrap transition-colors shrink-0",
                  active
                    ? "bg-foreground text-white"
                    : "bg-surface hairline-soft text-foreground-soft hover:text-foreground",
                )}
              >
                {t(f.key)}
              </button>
            );
          })}
        </div>
      </div>

      <Card tone="default" className="overflow-hidden p-0">
        <div className="hidden md:grid grid-cols-12 px-6 py-3 text-caption uppercase tracking-[0.14em] text-muted">
          <div className="col-span-4">{t("tableCustomer")}</div>
          <div className="col-span-4">{t("tableLastMessage")}</div>
          <div className="col-span-2">{t("tableState")}</div>
          <div className="col-span-2 text-end">{t("tableUpdated")}</div>
        </div>
        <div className="h-px bg-hairline" />
        {isLoading ? (
          <div className="p-6 space-y-2">
            {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-14" />)}
          </div>
        ) : filtered.length === 0 ? (
          <Empty
            icon={<MessagesSquare size={20} />}
            title={t("noConversations")}
            description={t("noConversationsDesc")}
          />
        ) : (
          <ul className="divide-y divide-hairline">
            {filtered.map((c: any) => {
              const last = c.messages?.[0]?.text ?? "—";
              const name =
                c.customer?.preferredName ??
                c.customer?.fullName ??
                c.customer?.phoneE164;
              return (
                <li key={c.id}>
                  <Link
                    href={`/dashboard/conversations/${c.id}`}
                    className="md:grid md:grid-cols-12 flex flex-col gap-2 md:gap-0 items-start md:items-center px-4 sm:px-6 py-4 hover:bg-bg-soft transition-colors group"
                  >
                    <div className="md:col-span-4 flex items-center gap-3 min-w-0 w-full">
                      <Avatar
                        name={name}
                        size={40}
                        tone={c.customer?.vipLevel === "PLATINUM" ? "cool" : "warm"}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          {c.pinned && <Pin size={12} className="text-primary" />}
                          <div className="text-[14px] font-medium truncate">{name}</div>
                          {c.customer?.vipLevel && (
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-pill ${vipBadgeClasses(c.customer.vipLevel)}`}>
                              {tVip(c.customer.vipLevel)}
                            </span>
                          )}
                          {c.injectionFlagged && (
                            <Badge tone="danger" size="sm">{t("injection")}</Badge>
                          )}
                        </div>
                        <div className="text-caption text-muted truncate" dir="ltr">
                          {c.customer?.phoneE164} · {c.customer?.language}
                        </div>
                      </div>
                    </div>
                    <div className="md:col-span-4 text-[13px] text-foreground-soft truncate w-full md:pe-4">
                      {last}
                    </div>
                    <div className="md:col-span-2 flex items-center gap-2">
                      <Badge tone={STATUS_TONE[c.status] ?? "neutral"} dot>{tStatus(c.status)}</Badge>
                    </div>
                    <div className="md:col-span-2 text-end flex items-center md:justify-end gap-2 w-full">
                      <span className="text-caption text-muted num">
                        {fmt.relative(c.lastMessageAt)}
                      </span>
                      <ArrowRight
                        size={14}
                        className="text-muted-2 group-hover:text-primary group-hover:translate-x-0.5 transition-all rtl:rotate-180"
                      />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
