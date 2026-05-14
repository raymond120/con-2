"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { Avatar, Card, Input, PageHeader, Skeleton } from "@/components/ui";
import { vipBadgeClasses } from "@/lib/utils";
import { useFormatters } from "@/hooks/use-formatters";

const SEGMENTS = [
  { key: "segmentAll", level: null },
  { key: "segmentPlatinum", level: "PLATINUM" },
  { key: "segmentGold", level: "GOLD" },
  { key: "segmentSilver", level: "SILVER" },
  { key: "segmentRegular", level: "REGULAR" },
] as const;

export default function CustomersPage() {
  const t = useTranslations("customers");
  const tVip = useTranslations("enums.vipLevel");
  const fmt = useFormatters();

  const [search, setSearch] = useState("");
  const [segment, setSegment] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["customers"],
    queryFn: async () => (await api.get("/customers")).data,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ((data ?? []) as any[]).filter((c) => {
      if (segment && c.vipLevel !== segment) return false;
      if (!q) return true;
      const haystack = [c.fullName, c.preferredName, c.phoneE164, c.email]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [data, search, segment]);

  const platinum = (data ?? []).filter((c: any) => c.vipLevel === "PLATINUM").length;
  const gold = (data ?? []).filter((c: any) => c.vipLevel === "GOLD").length;

  return (
    <div className="max-w-[1400px] mx-auto anim-rise">
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-6">
        <SegmentCard label={t("totalCustomers")} value={fmt.number((data ?? []).length)} hint={t("totalActiveAccounts")} />
        <SegmentCard label={t("platinumTier")} value={fmt.number(platinum)} hint={t("platinumHint")} tone="cool" />
        <SegmentCard label={t("goldTier")} value={fmt.number(gold)} hint={t("goldHint")} tone="warm" />
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-5">
        <div className="flex-1 max-w-md">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchPlaceholder")}
            leadingIcon={<Search size={16} />}
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto -mx-1 px-1">
          {SEGMENTS.map((s) => {
            const active = segment === s.level;
            return (
              <button
                key={s.key}
                onClick={() => setSegment(s.level)}
                className={
                  active
                    ? "px-3 h-8 rounded-pill text-[12px] bg-foreground text-white whitespace-nowrap shrink-0"
                    : "px-3 h-8 rounded-pill text-[12px] bg-surface hairline-soft text-foreground-soft hover:text-foreground whitespace-nowrap shrink-0"
                }
              >
                {t(s.key)}
              </button>
            );
          })}
        </div>
      </div>

      <Card className="overflow-hidden p-0">
        <div className="hidden md:grid grid-cols-12 px-6 py-3 text-caption uppercase tracking-[0.14em] text-muted">
          <div className="col-span-4">{t("tableCustomer")}</div>
          <div className="col-span-2">{t("tablePhone")}</div>
          <div className="col-span-1">{t("tableTier")}</div>
          <div className="col-span-2">{t("tableTickets")}</div>
          <div className="col-span-2">{t("tableLifetimeValue")}</div>
          <div className="col-span-1 text-end">{t("tableLastOrder")}</div>
        </div>
        <div className="h-px bg-hairline" />

        {isLoading ? (
          <div className="p-6 space-y-2">
            {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-14" />)}
          </div>
        ) : (
          <ul className="divide-y divide-hairline">
            {filtered.map((c: any) => (
              <li key={c.id}>
                <Link
                  href={`/dashboard/customers/${c.id}`}
                  className="md:grid md:grid-cols-12 flex flex-col gap-2 md:gap-0 items-start md:items-center px-4 sm:px-6 py-4 hover:bg-bg-soft transition-colors group"
                >
                  <div className="md:col-span-4 flex items-center gap-3 min-w-0 w-full">
                    <Avatar
                      name={c.fullName ?? c.preferredName}
                      size={40}
                      tone={c.vipLevel === "PLATINUM" ? "cool" : "warm"}
                    />
                    <div className="min-w-0">
                      <div className="text-[14px] font-medium truncate">{c.fullName ?? "—"}</div>
                      <div className="text-caption text-muted">{c.language}</div>
                    </div>
                  </div>
                  <div className="md:col-span-2 text-[13px] num text-foreground-soft" dir="ltr">
                    {c.phoneE164}
                  </div>
                  <div className="md:col-span-1">
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-pill ${vipBadgeClasses(c.vipLevel)}`}>
                      {c.vipLevel ? tVip(c.vipLevel) : "—"}
                    </span>
                  </div>
                  <div className="md:col-span-2 num text-[13px]">
                    <span className="text-foreground">{fmt.number(c.completedTickets)}</span>
                    <span className="text-muted-2"> / {fmt.number(c.totalTickets)}</span>
                  </div>
                  <div className="md:col-span-2 num text-[14px] font-medium">
                    {fmt.qar(c.totalRevenueQar)}
                  </div>
                  <div className="md:col-span-1 md:text-end flex items-center md:justify-end gap-2 w-full">
                    <span className="text-caption text-muted num">
                      {fmt.relative(c.lastOrderAt)}
                    </span>
                    <ArrowRight
                      size={14}
                      className="text-muted-2 group-hover:text-primary group-hover:translate-x-0.5 transition-all rtl:rotate-180"
                    />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function SegmentCard({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: "warm" | "cool";
}) {
  return (
    <Card
      className={
        tone === "warm"
          ? "p-6 bg-[linear-gradient(135deg,#FFF6EA_0%,#FFEAD0_100%)]"
          : tone === "cool"
          ? "p-6 bg-[linear-gradient(135deg,#F4F6FF_0%,#E2E9FF_100%)]"
          : "p-6"
      }
    >
      <div className="text-caption uppercase tracking-[0.14em] text-muted">{label}</div>
      <div className="display text-h2 mt-2 num">{value}</div>
      {hint && <div className="text-caption text-muted mt-1">{hint}</div>}
    </Card>
  );
}
