"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowRight, Search } from "lucide-react";
import { toast } from "sonner";
import { TicketStatus } from "@conserige/shared";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { Avatar, Input, PageHeader, Progress } from "@/components/ui";
import { cn, serviceTint, vipBadgeClasses } from "@/lib/utils";
import { useFormatters } from "@/hooks/use-formatters";

const COLUMNS: { status: TicketStatus; tone: string; accent: string }[] = [
  { status: "DRAFT", tone: "text-muted", accent: "#D6D7D8" },
  { status: "INFO_GATHERING", tone: "text-[#8A4F11]", accent: "#FFA94D" },
  { status: "READY_TO_DISPATCH", tone: "text-[#8A6A1F]", accent: "#E0B14B" },
  { status: "DISPATCHED_TO_SUPPLIER", tone: "text-[#3B4DA8]", accent: "#6B8CFF" },
  { status: "IN_PROGRESS", tone: "text-[#5B2A99]", accent: "#9B6FE0" },
  { status: "AWAITING_CONFIRMATION", tone: "text-[#A4651A]", accent: "#FFC166" },
  { status: "COMPLETED", tone: "text-success", accent: "#3FA76C" },
];

const NEXT_STATUS: Partial<Record<TicketStatus, TicketStatus>> = {
  DRAFT: "INFO_GATHERING",
  INFO_GATHERING: "READY_TO_DISPATCH",
  READY_TO_DISPATCH: "DISPATCHED_TO_SUPPLIER",
  DISPATCHED_TO_SUPPLIER: "IN_PROGRESS",
  IN_PROGRESS: "AWAITING_CONFIRMATION",
  AWAITING_CONFIRMATION: "COMPLETED",
};

export default function TicketsPage() {
  const t = useTranslations("tickets");
  const tActions = useTranslations("actions");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("enums.ticketStatus");
  const tVip = useTranslations("enums.vipLevel");
  const fmt = useFormatters();

  const [search, setSearch] = useState("");

  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["tickets"],
    queryFn: async () => (await api.get("/tickets")).data,
    refetchInterval: 12_000,
  });

  const transition = useMutation({
    mutationFn: async ({ id, to }: { id: string; to: TicketStatus }) =>
      api.patch(`/tickets/${id}/transition`, { to }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tickets"] });
      toast.success(t("advanced"));
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.message ?? t("transitionDenied")),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return (data ?? []) as any[];
    return ((data ?? []) as any[]).filter((tk) => {
      const haystack = [
        tk.reference,
        tk.title,
        tk.customer?.fullName,
        tk.customer?.preferredName,
        tk.customer?.phoneE164,
        tk.serviceType?.nameEn,
        tk.serviceType?.nameAr,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [data, search]);

  const total = filtered.length;

  return (
    <div className="anim-rise">
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
      />

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-5">
        <div className="flex-1 max-w-md">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchPlaceholder")}
            leadingIcon={<Search size={16} />}
          />
        </div>
        <div className="text-caption text-muted">
          {isLoading ? tCommon("loading") : t("activeCount", { n: total })}
        </div>
      </div>

      <div className="overflow-x-auto pb-6 -mx-1 px-1 scrollbar-thin">
        <div className="grid grid-flow-col auto-cols-[280px] sm:auto-cols-[300px] gap-4">
          {COLUMNS.map((col) => {
            const items = filtered.filter((tk: any) => tk.status === col.status);
            return (
              <Column
                key={col.status}
                col={col}
                label={tStatus(col.status)}
                count={items.length}
                emptyLabel={tCommon("empty")}
              >
                <div className="space-y-2.5">
                  {items.length === 0 ? (
                    <div className="rounded-2xl py-8 text-center text-caption text-muted-2 italic">
                      {tCommon("empty")}
                    </div>
                  ) : (
                    items.map((tk: any) => (
                      <TicketCard
                        key={tk.id}
                        t={tk}
                        labelAi={t("ai")}
                        labelAdvance={tActions("advance")}
                        labelVip={tk.customer?.vipLevel ? tVip(tk.customer.vipLevel) : ""}
                        relativeTime={fmt.relative}
                        formatQar={fmt.qar}
                        onAdvance={() => {
                          const to = NEXT_STATUS[tk.status as TicketStatus];
                          if (to) transition.mutate({ id: tk.id, to });
                        }}
                      />
                    ))
                  )}
                </div>
              </Column>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Column({
  col,
  label,
  count,
  children,
}: {
  col: { status: TicketStatus; tone: string; accent: string };
  label: string;
  count: number;
  emptyLabel: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-[#F4F1EC] rounded-3xl p-3 min-h-[640px]">
      <header className="flex items-center justify-between px-2.5 pt-1.5 pb-3.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="size-2 rounded-full shrink-0" style={{ background: col.accent }} />
          <h3 className={cn("text-[12px] font-medium tracking-[0.06em] uppercase truncate", col.tone)}>
            {label}
          </h3>
        </div>
        <span className="text-caption text-muted num bg-white rounded-pill px-2 py-0.5">
          {count}
        </span>
      </header>
      {children}
    </section>
  );
}

function TicketCard({
  t,
  labelAi,
  labelAdvance,
  labelVip,
  relativeTime,
  formatQar,
  onAdvance,
}: {
  t: any;
  labelAi: string;
  labelAdvance: string;
  labelVip: string;
  relativeTime: (d: string | Date | null | undefined) => string;
  formatQar: (n: number | string | null | undefined, opts?: { compact?: boolean }) => string;
  onAdvance: () => void;
}) {
  const tint = serviceTint(t.serviceType?.code);
  const conf = t.aiConfidence != null ? Math.round(Number(t.aiConfidence) * 100) : null;
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="surface p-4 group"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-caption text-muted num">{t.reference}</span>
        {labelVip && (
          <span className={`text-[10px] px-1.5 py-0.5 rounded-pill ${vipBadgeClasses(t.customer?.vipLevel)}`}>
            {labelVip}
          </span>
        )}
      </div>

      <Link
        href={`/dashboard/tickets/${t.id}`}
        className="block text-[14px] font-medium leading-snug text-foreground line-clamp-2 group-hover:text-primary transition-colors"
      >
        {t.title}
      </Link>

      <div className="mt-2.5 flex items-center gap-2 text-caption">
        <span
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-pill ring-1 ring-inset"
          style={{ background: tint.bg, color: tint.fg, borderColor: tint.ring }}
        >
          <span className="size-1.5 rounded-full" style={{ background: tint.fg }} />
          {t.serviceType?.nameEn}
        </span>
      </div>

      <div className="mt-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Avatar
            name={t.customer?.preferredName ?? t.customer?.fullName}
            size={22}
            tone={t.customer?.vipLevel === "PLATINUM" ? "cool" : "warm"}
          />
          <span className="text-caption text-muted truncate">
            {t.customer?.preferredName ?? t.customer?.fullName ?? "—"}
          </span>
        </div>
        <span className="text-caption text-foreground num shrink-0">
          {t.estimatedValueQar ? formatQar(t.estimatedValueQar, { compact: true }) : ""}
        </span>
      </div>

      {conf != null && (
        <div className="mt-3">
          <div className="flex items-center justify-between text-caption mb-1">
            <span className="text-muted">{labelAi}</span>
            <span className="num">{conf}%</span>
          </div>
          <Progress
            value={conf}
            tone={conf >= 85 ? "success" : conf >= 55 ? "primary" : "danger"}
          />
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-caption text-muted-2 truncate">{relativeTime(t.createdAt)}</span>
        <button
          onClick={onAdvance}
          className="inline-flex items-center gap-1 text-[11px] text-foreground-soft px-2 py-1 rounded-pill hairline-soft hover:text-primary hover:shadow-glow transition-all shrink-0"
        >
          {labelAdvance} <ArrowRight size={11} className="rtl:rotate-180" />
        </button>
      </div>
    </motion.article>
  );
}
