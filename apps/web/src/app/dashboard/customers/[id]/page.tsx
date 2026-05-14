"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Calendar, Phone, Languages } from "lucide-react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { Avatar, Badge, Button, Card, Stat } from "@/components/ui";
import { serviceTint, vipBadgeClasses } from "@/lib/utils";
import { useFormatters } from "@/hooks/use-formatters";

export default function CustomerDetailPage() {
  const t = useTranslations("customer");
  const tActions = useTranslations("actions");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("enums.ticketStatusLong");
  const tVip = useTranslations("enums.vipLevel");
  const fmt = useFormatters();

  const { id } = useParams<{ id: string }>();
  const { data: c } = useQuery({
    queryKey: ["customer", id],
    queryFn: async () => (await api.get(`/customers/${id}`)).data,
  });
  if (!c) return <div className="px-8 py-10 text-muted">{tCommon("loading")}</div>;

  return (
    <div className="max-w-[1320px] mx-auto anim-rise">
      <Link
        href="/dashboard/customers"
        className="inline-flex items-center gap-1.5 text-caption text-muted hover:text-foreground mb-3 transition-colors"
      >
        <ArrowLeft size={12} className="rtl:rotate-180" /> {t("back")}
      </Link>

      <Card
        className={`p-6 lg:p-7 mb-5 overflow-hidden relative ${
          c.vipLevel === "PLATINUM"
            ? "bg-[linear-gradient(135deg,#F4F6FF_0%,#E2E9FF_100%)]"
            : "bg-[linear-gradient(135deg,#FFF6EA_0%,#FFEAD0_100%)]"
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-start gap-5">
          <Avatar
            name={c.fullName}
            size={64}
            tone={c.vipLevel === "PLATINUM" ? "cool" : "warm"}
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="display text-h1 leading-tight">{c.fullName}</h1>
              {c.vipLevel && (
                <span className={`text-[10px] px-2 py-0.5 rounded-pill ${vipBadgeClasses(c.vipLevel)}`}>
                  {tVip(c.vipLevel)}
                </span>
              )}
            </div>
            <div className="mt-2 flex items-center flex-wrap gap-x-4 gap-y-1 text-caption text-muted">
              <span className="inline-flex items-center gap-1.5" dir="ltr">
                <Phone size={11} /> {c.phoneE164}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Languages size={11} /> {c.language}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={11} /> {t("joined", { time: fmt.relative(c.firstSeenAt) })}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {(c.conversations ?? []).length > 0 ? (
              <Link href={`/dashboard/conversations/${c.conversations[0].id}`}>
                <Button variant="primary">{tActions("openConversation")}</Button>
              </Link>
            ) : null}
          </div>
        </div>

        <div className="mt-7 grid grid-cols-2 md:grid-cols-4 gap-6">
          <Stat label={t("lifetimeTickets")} value={<span className="num">{fmt.number(c.totalTickets)}</span>} />
          <Stat label={t("completed")} value={<span className="num">{fmt.number(c.completedTickets)}</span>} />
          <Stat label={t("lifetimeValue")} value={fmt.qar(c.totalRevenueQar)} />
          <Stat label={t("lastOrder")} value={fmt.relative(c.lastOrderAt)} />
        </div>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Card className="p-6 lg:p-7">
          <div className="text-caption uppercase tracking-[0.16em] text-muted mb-4">
            {t("preferences")}
          </div>
          {Object.keys(c.preferences ?? {}).length === 0 ? (
            <p className="text-body text-muted italic">{t("noPreferences")}</p>
          ) : (
            <pre className="font-mono text-[12px] leading-relaxed bg-bg-soft text-foreground-soft rounded-2xl px-4 py-3 max-h-72 overflow-auto whitespace-pre-wrap">
              {JSON.stringify(c.preferences ?? {}, null, 2)}
            </pre>
          )}
        </Card>

        <Card className="p-6 lg:p-7">
          <div className="flex items-center justify-between mb-4">
            <div className="text-caption uppercase tracking-[0.16em] text-muted">
              {t("recentTickets")}
            </div>
            <Badge tone="neutral" size="sm">
              {fmt.number((c.tickets ?? []).length)}
            </Badge>
          </div>
          <ul className="divide-y divide-hairline -mx-1">
            {(c.tickets ?? []).slice(0, 12).map((tk: any) => {
              const tint = serviceTint(tk.serviceType?.code);
              return (
                <li key={tk.id}>
                  <Link
                    href={`/dashboard/tickets/${tk.id}`}
                    className="group flex items-center gap-4 py-3 px-2 hover:bg-bg-soft rounded-2xl transition-colors"
                  >
                    <span
                      className="size-9 rounded-xl flex items-center justify-center text-[12px] font-medium ring-1 ring-inset shrink-0"
                      style={{ background: tint.bg, color: tint.fg, borderColor: tint.ring }}
                    >
                      {(tk.serviceType?.code ?? "•")[0]?.toUpperCase()}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-[14px] font-medium truncate">{tk.title}</div>
                      <div className="text-caption text-muted truncate">
                        {tk.serviceType?.nameEn} · {tStatus(tk.status)} · {fmt.relative(tk.createdAt)}
                      </div>
                    </div>
                    <div className="text-[13px] num shrink-0">
                      {tk.estimatedValueQar ? fmt.qar(tk.estimatedValueQar, { compact: true }) : ""}
                    </div>
                    <ArrowRight
                      size={14}
                      className="text-muted-2 group-hover:text-primary group-hover:translate-x-0.5 transition-all rtl:rotate-180 shrink-0"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </div>
  );
}
