"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  ClipboardList,
  MessagesSquare,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import {
  Avatar,
  Badge,
  Button,
  Card,
  PageHeader,
  Progress,
  Skeleton,
  Stat,
} from "@/components/ui";
import { serviceTint, vipBadgeClasses } from "@/lib/utils";
import { useFormatters } from "@/hooks/use-formatters";
import { useMe } from "@/hooks/use-me";

export default function OverviewPage() {
  const { me } = useMe();
  const t = useTranslations("home");
  const tActions = useTranslations("actions");
  const tStatus = useTranslations("enums.ticketStatusLong");
  const tStatusShort = useTranslations("enums.ticketStatus");
  const tVip = useTranslations("enums.vipLevel");
  const fmt = useFormatters();

  const { data: overview, isLoading: oLoad } = useQuery({
    queryKey: ["analytics", "overview"],
    queryFn: async () => (await api.get("/analytics/overview")).data,
    refetchInterval: 15_000,
  });
  const { data: byStatus } = useQuery({
    queryKey: ["analytics", "ticketsByStatus"],
    queryFn: async () => (await api.get("/analytics/tickets-by-status")).data,
    refetchInterval: 30_000,
  });
  const { data: convs } = useQuery({
    queryKey: ["conversations"],
    queryFn: async () => (await api.get("/conversations")).data,
    refetchInterval: 12_000,
  });
  const { data: tickets } = useQuery({
    queryKey: ["tickets"],
    queryFn: async () => (await api.get("/tickets")).data,
    refetchInterval: 20_000,
  });

  const automation = overview ? Math.round((overview.aiAutomationRate ?? 0) * 100) : 0;
  const failRate = overview ? Math.round((overview.aiFailRate ?? 0) * 100) : 0;

  const pendingHuman = (convs ?? []).filter((c: any) => c.status === "PENDING_HUMAN");
  const liveAi = (convs ?? []).filter((c: any) => c.status === "ACTIVE_AI");

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return t("greetingMorning");
    if (h < 17) return t("greetingAfternoon");
    return t("greetingEvening");
  })();

  const firstName = me?.fullName?.split(" ")[0] ?? t("greetingFallback");

  return (
    <div className="max-w-[1280px] mx-auto anim-rise">
      <PageHeader
        eyebrow={t("eyebrow")}
        title={
          <>
            {greeting},<span className="text-primary"> {firstName}.</span>
          </>
        }
        description={t("description")}
        actions={
          <Link href="/dashboard/tickets" className="inline-flex">
            <Button variant="primary">{t("newTicket")}</Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label={t("kpiActiveConversations")}
          icon={<MessagesSquare size={14} />}
          value={oLoad ? "…" : fmt.number((convs ?? []).length)}
          hint={t("kpiActiveConvHint", { pending: pendingHuman.length, ai: liveAi.length })}
        />
        <KpiCard
          label={t("kpiTickets24h")}
          icon={<ClipboardList size={14} />}
          value={oLoad ? "…" : fmt.number(overview?.tickets24h ?? 0)}
          hint={t("kpiTicketsHint", { n: overview?.completed24h ?? 0 })}
        />
        <KpiCard
          label={t("kpiAiAutomation")}
          icon={<Bot size={14} />}
          value={oLoad ? "…" : fmt.percent((overview?.aiAutomationRate ?? 0))}
          hint={t("kpiAiHint", { calls: overview?.aiCalls24h ?? 0, fail: failRate })}
          tone="primary"
        />
        <KpiCard
          label={t("kpiLifetimeMargin")}
          icon={<TrendingUp size={14} />}
          value={oLoad ? "…" : fmt.qar(overview?.lifetimeMarginQar ?? 0, { compact: true })}
          hint={t("kpiMarginHint")}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mt-4">
        <Card className="xl:col-span-2 p-6 lg:p-7">
          <div className="flex items-end justify-between mb-6 gap-3 flex-wrap">
            <div>
              <div className="text-caption uppercase tracking-[0.18em] text-muted">{t("pipelineEyebrow")}</div>
              <div className="display text-h2 mt-1">{t("pipelineTitle")}</div>
            </div>
            <Link
              href="/dashboard/tickets"
              className="text-[13px] text-primary inline-flex items-center gap-1 hover:gap-2 transition-all"
            >
              {tActions("openKanban")} <ArrowRight size={14} className="rtl:rotate-180" />
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              "INFO_GATHERING",
              "READY_TO_DISPATCH",
              "IN_PROGRESS",
              "AWAITING_CONFIRMATION",
            ].map((status) => {
              const row = (byStatus ?? []).find((s: any) => s.status === status);
              const count = row?.count ?? 0;
              return (
                <PipelineCell
                  key={status}
                  status={status}
                  label={tStatusShort(status)}
                  count={count}
                  formatter={fmt.number}
                />
              );
            })}
          </div>

          <div className="mt-7">
            <div className="flex items-baseline justify-between mb-3 gap-3 flex-wrap">
              <div className="text-[13px] font-medium text-foreground-soft">
                {t("automationLabel")}
              </div>
              <div className="num text-[13px] text-foreground">{fmt.percent((overview?.aiAutomationRate ?? 0))}</div>
            </div>
            <Progress value={automation} />
            <div className="mt-2 text-caption text-muted">
              {automation > 0 ? t("automationTarget") : t("automationEmpty")}
            </div>
          </div>
        </Card>

        <Card className="p-6 lg:p-7">
          <div className="flex items-center gap-2 mb-5">
            <span className="size-7 rounded-full grad-peach-soft flex items-center justify-center text-[#8A4F11]">
              <Sparkles size={13} />
            </span>
            <div>
              <div className="text-caption uppercase tracking-[0.18em] text-muted">
                {t("intelligenceEyebrow")}
              </div>
              <div className="display text-h3 mt-0.5">{t("intelligenceTitle")}</div>
            </div>
          </div>
          <Stat
            label={t("calls24hLabel")}
            value={oLoad ? "—" : fmt.compact(overview?.aiCalls24h ?? 0)}
            hint={t("calls24hHint")}
          />
          <div className="my-5 h-px bg-hairline" />
          <Stat
            label={t("failureRateLabel")}
            value={oLoad ? "—" : fmt.percent((overview?.aiFailRate ?? 0))}
            hint={t("failureRateHint")}
          />
          <div className="my-5 h-px bg-hairline" />
          <Stat
            label={t("escalationsLabel")}
            value={oLoad ? "—" : fmt.number(overview?.escalations24h ?? 0)}
            hint={t("escalationsHint")}
          />
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
        <Card className="p-6 lg:p-7">
          <div className="flex items-end justify-between mb-5 gap-3 flex-wrap">
            <div>
              <div className="text-caption uppercase tracking-[0.18em] text-muted">
                {t("pendingEyebrow")}
              </div>
              <div className="display text-h3 mt-0.5">{t("pendingTitle")}</div>
            </div>
            <Link
              href="/dashboard/conversations"
              className="text-[13px] text-primary inline-flex items-center gap-1 hover:gap-2 transition-all"
            >
              {tActions("allConversations")} <ArrowRight size={14} className="rtl:rotate-180" />
            </Link>
          </div>
          <div className="space-y-1.5">
            {!convs ? (
              [0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-2xl" />)
            ) : pendingHuman.length === 0 ? (
              <div className="py-10 text-center text-body text-muted">
                {t("nothingEscalated")}
              </div>
            ) : (
              pendingHuman.slice(0, 5).map((c: any) => (
                <Link
                  key={c.id}
                  href={`/dashboard/conversations/${c.id}`}
                  className="group flex items-center gap-3 sm:gap-4 px-3 sm:px-4 py-3 rounded-2xl hover:bg-bg-soft transition-colors"
                >
                  <Avatar
                    name={c.customer?.fullName ?? c.customer?.preferredName}
                    size={40}
                    tone={c.customer?.vipLevel === "PLATINUM" ? "cool" : "warm"}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="text-[14px] font-medium truncate">
                        {c.customer?.fullName ?? c.customer?.preferredName ?? c.customer?.phoneE164}
                      </div>
                      {c.customer?.vipLevel && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-pill ${vipBadgeClasses(c.customer.vipLevel)}`}>
                          {tVip(c.customer.vipLevel)}
                        </span>
                      )}
                    </div>
                    <div className="text-caption text-muted truncate mt-0.5">
                      {c.messages?.[0]?.text ?? "—"}
                    </div>
                  </div>
                  <div className="text-caption text-muted num hidden sm:block">{fmt.relative(c.lastMessageAt)}</div>
                  <ArrowRight
                    size={14}
                    className="text-muted-2 group-hover:text-primary group-hover:translate-x-0.5 transition-all rtl:rotate-180 shrink-0"
                  />
                </Link>
              ))
            )}
          </div>
        </Card>

        <Card className="p-6 lg:p-7">
          <div className="flex items-end justify-between mb-5 gap-3 flex-wrap">
            <div>
              <div className="text-caption uppercase tracking-[0.18em] text-muted">
                {t("recentEyebrow")}
              </div>
              <div className="display text-h3 mt-0.5">{t("recentTitle")}</div>
            </div>
            <Link
              href="/dashboard/tickets"
              className="text-[13px] text-primary inline-flex items-center gap-1 hover:gap-2 transition-all"
            >
              {tActions("allTickets")} <ArrowRight size={14} className="rtl:rotate-180" />
            </Link>
          </div>
          <div className="space-y-1.5">
            {!tickets ? (
              [0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-2xl" />)
            ) : (tickets ?? []).length === 0 ? (
              <div className="py-10 text-center text-body text-muted">{t("noTicketsYet")}</div>
            ) : (
              (tickets ?? []).slice(0, 5).map((tk: any) => {
                const tint = serviceTint(tk.serviceType?.code);
                return (
                  <Link
                    key={tk.id}
                    href={`/dashboard/tickets/${tk.id}`}
                    className="group flex items-center gap-3 sm:gap-4 px-3 sm:px-4 py-3 rounded-2xl hover:bg-bg-soft transition-colors"
                  >
                    <span
                      className="size-9 rounded-xl flex items-center justify-center text-[12px] font-medium ring-1 shrink-0"
                      style={{ background: tint.bg, color: tint.fg, borderColor: tint.ring }}
                    >
                      {(tk.serviceType?.code ?? "•")[0]?.toUpperCase()}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-[14px] font-medium truncate">{tk.title}</div>
                      <div className="text-caption text-muted truncate mt-0.5">
                        {tk.serviceType?.nameEn} · {tk.customer?.preferredName ?? tk.customer?.fullName}
                      </div>
                    </div>
                    <Badge tone="neutral" className="hidden sm:inline-flex">{tStatus(tk.status)}</Badge>
                    <div className="text-caption text-muted num w-20 text-end shrink-0">
                      {tk.estimatedValueQar ? fmt.qar(tk.estimatedValueQar, { compact: true }) : "—"}
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  hint,
  icon,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: "primary";
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      className={`surface p-6 ${tone === "primary" ? "bg-[linear-gradient(135deg,#FFF6EA_0%,#FFF1DD_100%)]" : ""}`}
    >
      <Stat label={label} icon={icon} value={value} hint={hint} />
    </motion.div>
  );
}

function PipelineCell({
  status,
  label,
  count,
  formatter,
}: {
  status: string;
  label: string;
  count: number;
  formatter: (n: number) => string;
}) {
  const styles: Record<string, { bg: string; ring: string; fg: string }> = {
    INFO_GATHERING: { bg: "#FFF1DD", ring: "#F8D9A8", fg: "#8A4F11" },
    READY_TO_DISPATCH: { bg: "#FBF3DE", ring: "#EFD9A1", fg: "#8A6A1F" },
    IN_PROGRESS: { bg: "#E5E9FB", ring: "#C9D2F4", fg: "#3B4DA8" },
    AWAITING_CONFIRMATION: { bg: "#ECDFF8", ring: "#D5BEEF", fg: "#5B2A99" },
  };
  const s = styles[status] ?? styles.INFO_GATHERING;
  return (
    <div
      className="rounded-2xl p-4 ring-1 ring-inset"
      style={{ background: s.bg, borderColor: s.ring, boxShadow: "var(--shadow-xs)" }}
    >
      <div className="text-caption uppercase tracking-[0.12em]" style={{ color: s.fg }}>
        {label}
      </div>
      <div className="display text-h2 mt-2 num" style={{ color: s.fg }}>
        {formatter(count)}
      </div>
    </div>
  );
}
