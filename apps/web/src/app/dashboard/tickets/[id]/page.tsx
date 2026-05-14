"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Bot,
  Building2,
  Clock,
  MessagesSquare,
  Plus,
  Star,
  Tag,
  Truck,
  User,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { api } from "@/lib/api";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  Input,
  Progress,
} from "@/components/ui";
import { serviceTint, vipBadgeClasses } from "@/lib/utils";
import { useFormatters } from "@/hooks/use-formatters";

export default function TicketDetailPage() {
  const t = useTranslations("ticket");
  const tCust = useTranslations("customer");
  const tActions = useTranslations("actions");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("enums.ticketStatusLong");
  const tPriority = useTranslations("enums.ticketPriority");
  const tVip = useTranslations("enums.vipLevel");
  const fmt = useFormatters();

  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [note, setNote] = useState("");

  const { data: tk } = useQuery({
    queryKey: ["ticket", id],
    queryFn: async () => (await api.get(`/tickets/${id}`)).data,
  });

  const { data: suppliers } = useQuery({
    queryKey: ["suppliers", tk?.serviceType?.code],
    queryFn: async () =>
      (await api.get(`/suppliers?serviceCode=${tk?.serviceType?.code}`)).data,
    enabled: !!tk?.serviceType?.code,
  });

  const addNote = useMutation({
    mutationFn: async (msg: string) =>
      api.post(`/tickets/${id}/notes`, { message: msg }),
    onSuccess: () => {
      setNote("");
      qc.invalidateQueries({ queryKey: ["ticket", id] });
      toast.success(t("noteAdded"));
    },
  });

  const dispatch = useMutation({
    mutationFn: async (supplierId: string) =>
      api.post("/suppliers/dispatch", { ticketId: id, supplierId }),
    onSuccess: () => {
      toast.success(t("supplierInvited"));
      qc.invalidateQueries({ queryKey: ["ticket", id] });
    },
  });

  if (!tk) return <div className="px-8 py-10 text-muted">{tCommon("loading")}</div>;
  const tint = serviceTint(tk.serviceType?.code);
  const conf = tk.aiConfidence != null ? Math.round(Number(tk.aiConfidence) * 100) : null;

  return (
    <div className="max-w-[1320px] mx-auto anim-rise">
      <Link
        href="/dashboard/tickets"
        className="inline-flex items-center gap-1.5 text-caption text-muted hover:text-foreground mb-3 transition-colors"
      >
        <ArrowLeft size={12} className="rtl:rotate-180" /> {t("back")}
      </Link>

      <Card className="p-6 lg:p-7 mb-5">
        <div className="flex items-start justify-between gap-4 sm:gap-6 flex-wrap">
          <div className="min-w-0">
            <div className="flex items-center gap-3 text-caption text-muted flex-wrap">
              <span className="num">{tk.reference}</span>
              <Divider className="w-4" />
              <Badge tone="primary">{tStatus(tk.status)}</Badge>
              <Badge tone={priorityTone(tk.priority)} size="sm">
                {tPriority(tk.priority)}
              </Badge>
            </div>
            <h1 className="display text-h1 mt-3 leading-tight">{tk.title}</h1>
            <div className="mt-3 flex items-center gap-2 flex-wrap">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill ring-1 ring-inset text-caption"
                style={{ background: tint.bg, color: tint.fg, borderColor: tint.ring }}
              >
                <Tag size={11} /> {tk.serviceType?.nameEn}
              </span>
              <span className="text-caption text-muted">
                {t("createdAt", { time: fmt.relative(tk.createdAt) })}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="secondary" trailingIcon={null}>
              {tActions("addNote")}
            </Button>
            <Button variant="primary">{tActions("advance")}</Button>
          </div>
        </div>

        <div className="mt-7 grid grid-cols-2 md:grid-cols-4 gap-4">
          <HeroStat label={t("customer")} value={tk.customer?.fullName} icon={<User size={12} />} />
          <HeroStat
            label={t("estimatedValue")}
            value={fmt.qar(tk.estimatedValueQar)}
            icon={<Building2 size={12} />}
          />
          <HeroStat
            label={t("aiConfidence")}
            value={conf != null ? `${conf}%` : "—"}
            icon={<Bot size={12} />}
          />
          <HeroStat
            label={t("responseSla")}
            value={tk.responseSlaAt ? fmt.relative(tk.responseSlaAt) : "—"}
            icon={<Clock size={12} />}
          />
        </div>
        {conf != null && (
          <div className="mt-5">
            <Progress value={conf} tone={conf >= 85 ? "success" : conf >= 55 ? "primary" : "danger"} />
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_400px] gap-5">
        <div className="space-y-5">
          {tk.aiNote && (
            <Card className="p-6 lg:p-7">
              <div className="text-caption uppercase tracking-[0.16em] text-muted mb-3 flex items-center gap-1.5">
                <Bot size={12} /> {t("aiInternalNote")}
              </div>
              <p className="text-[14px] leading-relaxed text-foreground-soft">{tk.aiNote}</p>
            </Card>
          )}

          <Card className="p-6 lg:p-7">
            <div className="text-caption uppercase tracking-[0.16em] text-muted mb-3">
              {t("extractedData")}
            </div>
            <pre className="font-mono text-[12px] leading-relaxed bg-bg-soft text-foreground-soft rounded-2xl px-4 py-3 max-h-72 overflow-auto whitespace-pre-wrap" dir="ltr">
              {JSON.stringify(tk.extractedData ?? {}, null, 2)}
            </pre>
            {(tk.missingFields ?? []).length > 0 && (
              <div className="mt-4">
                <div className="text-caption uppercase tracking-[0.14em] text-muted mb-2">
                  {t("missing")}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {tk.missingFields.map((f: string) => (
                    <Badge key={f} tone="warning" size="sm">
                      {f}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </Card>

          <Card className="p-6 lg:p-7">
            <div className="flex items-center justify-between mb-4">
              <div className="text-caption uppercase tracking-[0.16em] text-muted flex items-center gap-1.5">
                <MessagesSquare size={12} /> {t("timeline")}
              </div>
            </div>
            <ol className="relative ps-5 space-y-4">
              <span
                aria-hidden
                className="absolute start-[7px] top-2 bottom-2 w-px bg-hairline"
              />
              {(tk.events ?? []).map((e: any) => (
                <li key={e.id} className="relative">
                  <span className="absolute -start-5 top-1.5 size-2 rounded-full bg-primary ring-4 ring-bg" />
                  <div className="text-[13px] text-foreground">
                    <span className="font-medium">{e.kind.replace(/_/g, " ").toLowerCase()}</span>
                    {e.fromStatus && e.toStatus && (
                      <span className="text-muted">
                        {" · "}
                        {tStatus(e.fromStatus)} → {tStatus(e.toStatus)}
                      </span>
                    )}
                    {e.message && <span className="text-foreground-soft"> · {e.message}</span>}
                  </div>
                  <div className="text-caption text-muted mt-0.5 num">{fmt.relative(e.createdAt)}</div>
                </li>
              ))}
            </ol>

            <form
              className="mt-6 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (note.trim()) addNote.mutate(note.trim());
              }}
            >
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={tActions("addNotePlaceholder")}
              />
              <Button
                disabled={!note.trim() || addNote.isPending}
                trailingIcon={<Plus size={14} />}
                onClick={() => note.trim() && addNote.mutate(note.trim())}
              >
                {tActions("add")}
              </Button>
            </form>
          </Card>
        </div>

        <aside className="space-y-5">
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="text-caption uppercase tracking-[0.16em] text-muted flex items-center gap-1.5">
                <Truck size={12} /> {t("suppliers")}
              </div>
              <Badge tone="neutral" size="sm">
                {fmt.number((suppliers ?? []).length)}
              </Badge>
            </div>
            <div className="space-y-2 max-h-96 overflow-auto pe-1">
              {(suppliers ?? []).slice(0, 8).map((s: any) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 py-2.5 border-b border-hairline last:border-b-0"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium truncate">{s.name}</div>
                    <div className="text-caption text-muted flex items-center gap-2">
                      <span className="inline-flex items-center gap-0.5">
                        <Star size={10} className="text-warning" />{" "}
                        <span className="num">{Number(s.rating).toFixed(2)}</span>
                      </span>
                      <span>·</span>
                      <span className="num">
                        {t("commissionAbbrev", { pct: Number(s.defaultCommissionPct).toFixed(0) })}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="soft"
                    size="sm"
                    trailingIcon={null}
                    onClick={() => dispatch.mutate(s.id)}
                  >
                    {tActions("dispatch")}
                  </Button>
                </div>
              ))}
              {(suppliers ?? []).length === 0 && (
                <div className="text-caption text-muted italic py-3">
                  {t("noSuppliersConfigured")}
                </div>
              )}
            </div>
          </Card>

          <Card className="p-6">
            <div className="text-caption uppercase tracking-[0.16em] text-muted mb-3">
              {t("customer")}
            </div>
            <div className="flex items-center gap-3">
              <Avatar
                name={tk.customer?.fullName}
                size={44}
                tone={tk.customer?.vipLevel === "PLATINUM" ? "cool" : "warm"}
              />
              <div className="min-w-0">
                <div className="text-[14px] font-medium truncate">{tk.customer?.fullName}</div>
                <div className="text-caption text-muted truncate" dir="ltr">{tk.customer?.phoneE164}</div>
              </div>
              {tk.customer?.vipLevel && (
                <span
                  className={`ms-auto text-[10px] px-1.5 py-0.5 rounded-pill ${vipBadgeClasses(tk.customer.vipLevel)}`}
                >
                  {tVip(tk.customer.vipLevel)}
                </span>
              )}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
              <Field label={tCust("lifetimeTickets")} value={fmt.number(tk.customer?.totalTickets)} />
              <Field label={tCust("completed")} value={fmt.number(tk.customer?.completedTickets)} />
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function HeroStat({
  label,
  value,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="surface-quiet p-4 hairline-soft">
      <div className="text-caption uppercase tracking-[0.14em] text-muted flex items-center gap-1.5">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="text-[15px] font-medium mt-1.5 num">{value ?? "—"}</div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-caption uppercase tracking-[0.14em] text-muted mb-1">{label}</div>
      <div className="num text-[14px]">{value ?? "—"}</div>
    </div>
  );
}

function priorityTone(p: string): any {
  switch (p) {
    case "EMERGENCY":
    case "URGENT":
      return "danger";
    case "HIGH":
      return "warning";
    default:
      return "neutral";
  }
}
