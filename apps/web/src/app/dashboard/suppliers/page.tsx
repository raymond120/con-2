"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye, EyeOff, Search, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { Badge, Card, Input, PageHeader, Skeleton } from "@/components/ui";
import { serviceTint } from "@/lib/utils";
import { useFormatters } from "@/hooks/use-formatters";

export default function SuppliersPage() {
  const t = useTranslations("suppliers");
  const tSupStatus = useTranslations("enums.supplierStatus");
  const fmt = useFormatters();
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["suppliers"],
    queryFn: async () => (await api.get("/suppliers")).data,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return (data ?? []) as any[];
    return ((data ?? []) as any[]).filter((s) => {
      const haystack = [
        s.name,
        s.legalName,
        ...(s.serviceTypes ?? []).map((sv: any) => sv.nameEn),
        ...(s.serviceTypes ?? []).map((sv: any) => sv.nameAr),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [data, search]);

  return (
    <div className="max-w-[1400px] mx-auto anim-rise">
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
      />

      <div className="mb-6 flex items-center gap-3">
        <div className="flex-1 max-w-md">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchPlaceholder")}
            leadingIcon={<Search size={16} />}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-44 rounded-3xl" />
          ))}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((s: any) => (
            <SupplierCard
              key={s.id}
              s={s}
              t={t}
              statusLabel={tSupStatus(s.status as string)}
              fmt={fmt}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SupplierCard({
  s,
  t,
  statusLabel,
  fmt,
}: {
  s: any;
  t: (key: string) => string;
  statusLabel: string;
  fmt: ReturnType<typeof useFormatters>;
}) {
  return (
    <Card className="p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[15px] font-medium leading-tight truncate">{s.name}</div>
          {s.legalName && s.legalName !== s.name && (
            <div className="text-caption text-muted mt-0.5 truncate">{s.legalName}</div>
          )}
        </div>
        <Badge tone={s.status === "ACTIVE" ? "success" : "warning"} size="sm">
          {statusLabel}
        </Badge>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {(s.serviceTypes ?? []).slice(0, 3).map((sv: any) => {
          const tint = serviceTint(sv.code);
          return (
            <span
              key={sv.id}
              className="text-[10px] px-2 py-0.5 rounded-pill ring-1 ring-inset"
              style={{ background: tint.bg, color: tint.fg, borderColor: tint.ring }}
            >
              {sv.nameEn ?? sv.code}
            </span>
          );
        })}
        {(s.serviceTypes ?? []).length > 3 && (
          <span className="text-[10px] px-2 py-0.5 rounded-pill text-muted">
            +{s.serviceTypes.length - 3}
          </span>
        )}
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <Metric
          label={t("metricRating")}
          value={
            <span className="inline-flex items-center gap-1">
              <Star size={11} className="text-warning" />
              <span className="num">{Number(s.rating).toFixed(2)}</span>
            </span>
          }
        />
        <Metric
          label={t("metricReliability")}
          value={<span className="num">{fmt.percent(Number(s.reliabilityScore))}</span>}
        />
        <Metric
          label={t("metricCommission")}
          value={<span className="num">{Number(s.defaultCommissionPct).toFixed(0)}%</span>}
        />
      </div>

      <div className="mt-4 flex items-center justify-between">
        <div className="text-caption text-muted flex items-center gap-1.5">
          {s.customerVisible ? (
            <>
              <Eye size={11} className="text-primary" /> {t("customerVisible")}
            </>
          ) : (
            <>
              <EyeOff size={11} /> {t("operatorOnly")}
            </>
          )}
        </div>
      </div>
    </Card>
  );
}

function Metric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="surface-quiet p-3 hairline-soft">
      <div className="text-[10px] uppercase tracking-[0.14em] text-muted">{label}</div>
      <div className="text-[14px] font-medium mt-1">{value}</div>
    </div>
  );
}
