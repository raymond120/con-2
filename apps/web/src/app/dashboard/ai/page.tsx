"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Bot,
  CircleCheck,
  Hourglass,
  ShieldCheck,
  Sparkle,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { Badge, Button, Card, PageHeader, Progress, Stat } from "@/components/ui";
import { toast } from "sonner";
import { useMe, hasRole } from "@/hooks/use-me";
import { useFormatters } from "@/hooks/use-formatters";

export default function AiMonitoringPage() {
  const t = useTranslations("ai");
  const fmt = useFormatters();
  const { me } = useMe();
  const qc = useQueryClient();

  const { data: overview } = useQuery({
    queryKey: ["analytics", "overview"],
    queryFn: async () => (await api.get("/analytics/overview")).data,
    refetchInterval: 10_000,
  });

  const { data: prompts = [] } = useQuery<any[]>({
    queryKey: ["ai", "prompts"],
    queryFn: async () => (await api.get("/ai/prompts")).data,
    refetchInterval: 30_000,
  });

  const activate = useMutation({
    mutationFn: (id: string) => api.post(`/ai/prompts/${id}/activate`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai", "prompts"] });
      toast.success(t("promptActivated"));
    },
    onError: () => toast.error(t("activationFailed")),
  });

  const automation = overview ? Math.round((overview.aiAutomationRate ?? 0) * 100) : 0;
  const failRate = overview ? Math.round((overview.aiFailRate ?? 0) * 100) : 0;

  const isAdmin = hasRole(me, "ADMIN");

  return (
    <div className="max-w-[1280px] mx-auto anim-rise">
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <Card className="p-6">
          <Stat
            label={t("calls24h")}
            icon={<Bot size={14} />}
            value={fmt.number(overview?.aiCalls24h ?? 0)}
            hint={t("callsHint")}
          />
        </Card>
        <Card className="p-6 bg-[linear-gradient(135deg,#FFF6EA_0%,#FFEAD0_100%)]">
          <Stat
            label={t("automationRate")}
            icon={<CircleCheck size={14} />}
            value={`${automation}%`}
            hint={t("automationHint")}
          />
        </Card>
        <Card className="p-6">
          <Stat
            label={t("escalations")}
            icon={<AlertTriangle size={14} />}
            value={fmt.number(overview?.escalations24h ?? 0)}
            hint={t("escalationsHint")}
          />
        </Card>
        <Card className="p-6">
          <Stat
            label={t("failureRate")}
            icon={<Hourglass size={14} />}
            value={`${failRate}%`}
            hint={t("failureHint")}
          />
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card className="p-6 lg:p-7 xl:col-span-2">
          <div className="text-caption uppercase tracking-[0.16em] text-muted mb-2">
            {t("promptRegistryEyebrow")}
          </div>
          <div className="display text-h2 mb-5">
            {t("promptRegistryTitle", { n: prompts.length })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {prompts.length === 0 ? (
              <div className="text-muted text-body col-span-2">{t("noPrompts")}</div>
            ) : (
              prompts.map((p) => (
                <div key={p.id} className="surface-quiet p-4 hairline-soft">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Sparkle size={12} className="text-primary shrink-0" />
                      <span className="text-[13px] font-medium truncate">{p.code}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge tone={p.active ? "success" : "neutral"} size="sm">v{p.version}</Badge>
                      {isAdmin && !p.active && (
                        <Button size="sm" variant="secondary" onClick={() => activate.mutate(p.id)}>
                          {t("activate")}
                        </Button>
                      )}
                    </div>
                  </div>
                  {p.notes && <p className="text-caption text-muted mt-2 leading-snug">{p.notes}</p>}
                  <div className="font-mono text-[10px] text-muted-2 mt-2 truncate">{p.code}</div>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="p-6 lg:p-7">
          <div className="flex items-center gap-2 mb-1">
            <ShieldCheck size={14} className="text-success" />
            <div className="text-caption uppercase tracking-[0.16em] text-muted">
              {t("safetyEyebrow")}
            </div>
          </div>
          <div className="display text-h3 mb-5">{t("safetyTitle")}</div>

          <ul className="space-y-3 text-[13px] text-foreground-soft">
            <Pill ok>{t("safetyJsonValidation")}</Pill>
            <Pill ok>{t("safetyOutputFilter")}</Pill>
            <Pill ok>{t("safetyInjectionScan")}</Pill>
            <Pill ok>{t("safetyEmergency")}</Pill>
            <Pill ok={(overview?.aiFailRate ?? 0) < 0.1}>
              {failRate < 10
                ? t("safetyFailureHealthy", { pct: failRate })
                : t("safetyFailureReview", { pct: failRate })}
            </Pill>
            <Pill ok>{t("safetyAuditLog")}</Pill>
          </ul>

          <div className="mt-6">
            <div className="flex items-center justify-between text-caption mb-1.5">
              <span className="text-muted">{t("automationHealth")}</span>
              <span className="num">{automation}%</span>
            </div>
            <Progress value={automation} tone={automation >= 70 ? "success" : automation >= 40 ? "primary" : "danger"} />
          </div>
        </Card>
      </div>
    </div>
  );
}

function Pill({ children, ok }: { children: React.ReactNode; ok?: boolean }) {
  return (
    <li className="flex items-center gap-2.5">
      <span className={`size-5 rounded-full flex items-center justify-center text-white shrink-0 ${ok ? "bg-success" : "bg-danger"}`}>
        <CircleCheck size={12} />
      </span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}
