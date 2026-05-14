"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Filter, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { Badge, Button, Card, Empty, Input, PageHeader, Skeleton } from "@/components/ui";
import { useFormatters } from "@/hooks/use-formatters";

export default function AuditPage() {
  const t = useTranslations("audit");
  const tActions = useTranslations("actions");
  const tCommon = useTranslations("common");
  const tRole = useTranslations("enums.role");
  const fmt = useFormatters();

  const [actor, setActor] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const params = new URLSearchParams();
  if (actor) params.set("actor", actor);
  if (action) params.set("action", action);
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  params.set("page", String(page));

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["audit", actor, action, from, to, page],
    queryFn: async () => (await api.get(`/audit?${params}`)).data,
  });

  return (
    <div className="max-w-[1180px] mx-auto anim-rise">
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />

      <Card className="p-4 mb-4">
        <div className="flex items-end gap-3 flex-wrap">
          <div className="flex-1 min-w-[160px]">
            <label className="text-caption text-muted block mb-1">{t("filterByActor")}</label>
            <Input inputSize="sm" value={actor} onChange={(e) => setActor(e.target.value)} placeholder={t("actorPlaceholder")} />
          </div>
          <div className="flex-1 min-w-[160px]">
            <label className="text-caption text-muted block mb-1">{t("filterByAction")}</label>
            <Input inputSize="sm" value={action} onChange={(e) => setAction(e.target.value)} placeholder={t("actionPlaceholder")} />
          </div>
          <div>
            <label className="text-caption text-muted block mb-1">{t("filterFrom")}</label>
            <Input inputSize="sm" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label className="text-caption text-muted block mb-1">{t("filterTo")}</label>
            <Input inputSize="sm" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <Button variant="secondary" size="sm" onClick={() => { setPage(1); refetch(); }}>
            <Filter size={14} className="me-1" /> {tActions("filter")}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => { setActor(""); setAction(""); setFrom(""); setTo(""); setPage(1); }}>
            {tActions("clear")}
          </Button>
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        {isLoading ? (
          <div className="p-6 space-y-2">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}
          </div>
        ) : (data ?? []).length === 0 ? (
          <Empty
            icon={<ShieldCheck size={20} />}
            title={t("noEntries")}
            description={t("noEntriesDesc")}
          />
        ) : (
          <ul className="divide-y divide-hairline">
            {(data ?? []).map((row: any) => (
              <li
                key={row.id}
                className="px-4 sm:px-6 py-4 flex items-center justify-between gap-4 hover:bg-bg-soft transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[13px]">
                    <span className="font-medium">{row.action.replace(/_/g, " ").toLowerCase()}</span>
                    <span className="text-muted"> {t("rowOn")} </span>
                    <span className="text-foreground">{row.subjectType}</span>
                    {row.subjectId && <span className="text-muted"> · {row.subjectId}</span>}
                  </div>
                  <div className="text-caption text-muted mt-0.5">
                    {t("rowBy")}{" "}
                    <span className="text-foreground">
                      {row.actor?.fullName ?? row.actorId ?? t("rowSystem")}
                    </span>{" "}
                    · {fmt.relative(row.createdAt)}
                    {row.reason && <> · {row.reason}</>}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {row.actorRole && <Badge tone="neutral" size="sm">{tRole(row.actorRole)}</Badge>}
                  {row.rowHash && (
                    <span
                      className="font-mono text-[10px] text-muted-2 hidden sm:inline"
                      title={row.rowHash}
                      dir="ltr"
                    >
                      #{row.rowHash.slice(0, 8)}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {(data ?? []).length > 0 && (
        <div className="flex justify-between mt-4 text-caption text-muted">
          <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            {t("previousPage")}
          </Button>
          <span>{tCommon("page", { n: fmt.number(page) })}</span>
          <Button variant="ghost" size="sm" disabled={(data ?? []).length < 50} onClick={() => setPage((p) => p + 1)}>
            {t("nextPage")}
          </Button>
        </div>
      )}
    </div>
  );
}
