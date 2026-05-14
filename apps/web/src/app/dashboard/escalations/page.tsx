"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowRight, Hand } from "lucide-react";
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

export default function EscalationsPage() {
  const t = useTranslations("escalations");
  const tStatus = useTranslations("enums.conversationStatus");
  const fmt = useFormatters();

  const { data, isLoading } = useQuery({
    queryKey: ["escalations"],
    queryFn: async () =>
      (await api.get("/conversations?status=PENDING_HUMAN")).data,
    refetchInterval: 6_000,
  });

  // Sort oldest-first to enforce SLA — easiest to take is the longest waiting.
  const sorted = [...((data ?? []) as any[])].sort((a, b) => {
    const ta = new Date(a.lastMessageAt ?? 0).getTime();
    const tb = new Date(b.lastMessageAt ?? 0).getTime();
    return ta - tb;
  });

  return (
    <div className="max-w-[1200px] mx-auto anim-rise">
      <PageHeader
        eyebrow={tStatus("PENDING_HUMAN")}
        title={t("title")}
        description={t("description")}
      />

      {isLoading ? (
        <Skeleton className="h-40" />
      ) : sorted.length === 0 ? (
        <Empty
          icon={<Hand size={20} />}
          title={t("noEscalations")}
        />
      ) : (
        <Card className="p-0 overflow-hidden">
          <ul className="divide-y divide-hairline">
            {sorted.map((c: any) => {
              const name =
                c.customer?.preferredName ??
                c.customer?.fullName ??
                c.customer?.phoneE164;
              return (
                <li key={c.id}>
                  <Link
                    href={`/dashboard/conversations/${c.id}`}
                    className="flex items-center gap-4 px-5 py-4 hover:bg-bg-soft transition-colors"
                  >
                    <Avatar name={name ?? "?"} size={36} />
                    <div className="flex-1 min-w-0">
                      <div className="text-[14px] font-medium truncate">{name}</div>
                      <div className="text-caption text-muted truncate" dir="ltr">
                        {c.customer?.phoneE164}
                      </div>
                    </div>
                    <Badge tone="warning" size="sm">
                      {fmt.relative(c.lastMessageAt)}
                    </Badge>
                    <ArrowRight size={14} className="text-muted-2 rtl:rotate-180" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
