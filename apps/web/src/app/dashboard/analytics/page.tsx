"use client";

import { useQuery } from "@tanstack/react-query";
import { TrendingUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { Card, PageHeader, Progress, Stat } from "@/components/ui";
import { serviceTint } from "@/lib/utils";
import { useFormatters } from "@/hooks/use-formatters";

export default function AnalyticsPage() {
  const t = useTranslations("analytics");
  const fmt = useFormatters();

  const { data: rev } = useQuery({
    queryKey: ["analytics", "revenue-by-service"],
    queryFn: async () => (await api.get("/analytics/revenue-by-service")).data,
  });
  const { data: byStatus } = useQuery({
    queryKey: ["analytics", "tickets-by-status"],
    queryFn: async () => (await api.get("/analytics/tickets-by-status")).data,
  });

  const totalRevenue = (rev ?? []).reduce(
    (s: number, r: any) => s + Number(r.revenueQar ?? 0),
    0,
  );
  const totalMargin = (rev ?? []).reduce(
    (s: number, r: any) => s + Number(r.marginQar ?? 0),
    0,
  );
  const open = (byStatus ?? [])
    .filter((s: any) => !["COMPLETED", "CANCELLED", "FAILED"].includes(s.status))
    .reduce((sum: number, s: any) => sum + s.count, 0);

  return (
    <div className="max-w-[1280px] mx-auto anim-rise">
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        <Card className="p-6 lg:p-7 bg-[linear-gradient(135deg,#FFF6EA_0%,#FFEAD0_100%)]">
          <Stat
            label={t("lifetimeRevenue")}
            value={fmt.qar(totalRevenue)}
            hint={t("lifetimeRevenueHint")}
            icon={<TrendingUp size={14} />}
          />
        </Card>
        <Card className="p-6 lg:p-7">
          <Stat
            label={t("lifetimeMargin")}
            value={fmt.qar(totalMargin)}
            hint={t("lifetimeMarginHint")}
          />
        </Card>
        <Card className="p-6 lg:p-7">
          <Stat label={t("openTickets")} value={fmt.number(open)} hint={t("openTicketsHint")} />
        </Card>
      </div>

      <Card className="p-6 lg:p-7">
        <div className="flex items-end justify-between mb-5 gap-3 flex-wrap">
          <div>
            <div className="text-caption uppercase tracking-[0.16em] text-muted">{t("revenueEyebrow")}</div>
            <div className="display text-h2 mt-1">{t("revenueTitle")}</div>
          </div>
          <div className="text-caption text-muted">
            {t("topServices", { n: (rev ?? []).length })}
          </div>
        </div>
        <div className="space-y-3">
          {(rev ?? []).length === 0 ? (
            <div className="text-body text-muted italic py-8 text-center">
              {t("noRevenue")}
            </div>
          ) : (
            (rev ?? [])
              .sort((a: any, b: any) => Number(b.revenueQar) - Number(a.revenueQar))
              .map((r: any) => {
                const pct =
                  totalRevenue > 0 ? (Number(r.revenueQar) / totalRevenue) * 100 : 0;
                const tint = serviceTint(r.code);
                return (
                  <div key={r.code} className="grid grid-cols-12 items-center gap-3">
                    <div className="col-span-12 sm:col-span-3 flex items-center gap-2">
                      <span className="size-2 rounded-full shrink-0" style={{ background: tint.fg }} />
                      <span className="text-[13px] font-medium truncate">{r.service}</span>
                    </div>
                    <div className="col-span-7 sm:col-span-6">
                      <Progress value={Math.max(2, pct)} />
                    </div>
                    <div className="col-span-3 sm:col-span-2 text-end text-[13px] num">
                      {fmt.qar(r.revenueQar)}
                    </div>
                    <div className="col-span-2 sm:col-span-1 text-end text-caption text-muted num">
                      {fmt.number(r.tickets)}
                    </div>
                  </div>
                );
              })
          )}
        </div>
      </Card>
    </div>
  );
}
