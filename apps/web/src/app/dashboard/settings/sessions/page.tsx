"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Monitor } from "lucide-react";
import { api } from "@/lib/api";
import { Badge, Button, Card, Empty, PageHeader, Skeleton } from "@/components/ui";
import { useFormatters } from "@/hooks/use-formatters";

type Session = {
  id: string;
  userAgent: string | null;
  ip: string | null;
  createdAt: string;
  expiresAt: string;
};

export default function SessionsPage() {
  const t = useTranslations("sessions");
  const tCommon = useTranslations("common");
  const fmt = useFormatters();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery<Session[]>({
    queryKey: ["my-sessions"],
    queryFn: async () => (await api.get("/operators/me/sessions")).data,
  });

  const revoke = useMutation({
    mutationFn: async (id: string) => api.post(`/operators/me/sessions/${id}/revoke`),
    onSuccess: () => {
      toast.success(t("revoked"));
      qc.invalidateQueries({ queryKey: ["my-sessions"] });
    },
    onError: () => toast.error(t("revokeFailed")),
  });

  const revokeOthers = useMutation({
    mutationFn: async () => api.post(`/operators/me/sessions/revoke-others`),
    onSuccess: () => {
      toast.success(t("revoked"));
      qc.invalidateQueries({ queryKey: ["my-sessions"] });
    },
    onError: () => toast.error(t("revokeFailed")),
  });

  return (
    <div className="max-w-[960px] mx-auto anim-rise">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          (data ?? []).length > 1 ? (
            <Button
              variant="secondary"
              onClick={() => revokeOthers.mutate()}
              disabled={revokeOthers.isPending}
            >
              {t("revokeAll")}
            </Button>
          ) : null
        }
      />

      {isLoading ? (
        <Skeleton className="h-40" />
      ) : (data ?? []).length === 0 ? (
        <Empty icon={<Monitor size={20} />} title={t("noSessions")} />
      ) : (
        <Card className="p-0 overflow-hidden">
          <ul className="divide-y divide-hairline">
            {(data ?? []).map((s) => (
              <li
                key={s.id}
                className="flex items-center gap-4 px-5 py-4"
              >
                <Monitor size={18} className="text-muted shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-[14px] font-medium truncate">
                    {s.userAgent ?? t("device")}
                  </div>
                  <div className="text-caption text-muted truncate">
                    {s.ip ?? "—"} · {fmt.relative(s.createdAt)}
                  </div>
                </div>
                <Badge tone="success" size="sm">
                  {tCommon("loading" as never) === "Loading…" ? "Active" : "نشطة"}
                </Badge>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => revoke.mutate(s.id)}
                  disabled={revoke.isPending}
                >
                  {t("revoke")}
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
