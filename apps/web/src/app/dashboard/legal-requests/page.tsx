"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTranslations, useLocale } from "next-intl";
import { Lock, ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import {
  Avatar,
  Badge,
  Card,
  Empty,
  PageHeader,
  Skeleton,
} from "@/components/ui";
import { useFormatters } from "@/hooks/use-formatters";
import { useMe } from "@/hooks/use-me";

export default function LegalRequestsPage() {
  const t = useTranslations("legal");
  const tStatus = useTranslations("enums.ticketStatusLong");
  const fmt = useFormatters();
  const locale = useLocale();
  const { me } = useMe();
  const allowed = me?.role === "ADMIN" || me?.role === "MANAGER";

  const { data, isLoading } = useQuery({
    queryKey: ["legal-requests"],
    queryFn: async () => (await api.get("/tickets?serviceCode=legal_services")).data,
    enabled: allowed,
  });

  if (!allowed) {
    return (
      <div className="max-w-[960px] mx-auto px-4 py-12">
        <Empty
          icon={<Lock size={20} />}
          title="Restricted"
          description={t("confidentialBanner")}
        />
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto anim-rise">
      <PageHeader title={t("title")} description={t("description")} />

      <Card className="p-4 mb-5 bg-warning/10 hairline-soft text-foreground-soft text-[13px] flex items-center gap-3">
        <Lock size={16} className="text-warning shrink-0" />
        <span>{t("confidentialBanner")}</span>
      </Card>

      {isLoading ? (
        <Skeleton className="h-40" />
      ) : (data ?? []).length === 0 ? (
        <Empty title={t("noRequests")} />
      ) : (
        <Card className="p-0 overflow-hidden">
          <ul className="divide-y divide-hairline">
            {(data ?? []).map((tk: any) => (
              <li key={tk.id}>
                <Link
                  href={`/dashboard/tickets/${tk.id}`}
                  className="flex items-center gap-4 px-5 py-4 hover:bg-bg-soft transition-colors"
                >
                  <Avatar
                    name={tk.customer?.fullName ?? tk.customer?.preferredName ?? "?"}
                    size={36}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-[14px] font-medium truncate">
                      {tk.reference} · {tk.title}
                    </div>
                    <div className="text-caption text-muted truncate">
                      {locale === "ar"
                        ? tk.serviceType?.nameAr ?? tk.serviceType?.nameEn
                        : tk.serviceType?.nameEn}{" "}
                      · {tStatus(tk.status)} · {fmt.relative(tk.createdAt)}
                    </div>
                  </div>
                  <Badge tone="neutral" size="sm">
                    {tStatus(tk.status)}
                  </Badge>
                  <ArrowRight size={14} className="text-muted-2 rtl:rotate-180" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
