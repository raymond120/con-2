"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { api } from "@/lib/api";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Empty,
  Input,
  PageHeader,
  Skeleton,
} from "@/components/ui";
import { useFormatters } from "@/hooks/use-formatters";
import { useMe } from "@/hooks/use-me";

const ROLES = ["ADMIN", "MANAGER", "OPERATOR", "SUPPLIER_COORDINATOR", "READ_ONLY"] as const;

export default function OperatorsPage() {
  const t = useTranslations("operators");
  const tRole = useTranslations("enums.role");
  const tCommon = useTranslations("common");
  const fmt = useFormatters();
  const { me } = useMe();
  const qc = useQueryClient();

  const [showInvite, setShowInvite] = useState(false);
  const [email, setEmail] = useState("");
  const [phoneE164, setPhoneE164] = useState("");
  const [role, setRole] = useState<(typeof ROLES)[number]>("OPERATOR");

  const isAdmin = me?.role === "ADMIN";

  const { data, isLoading } = useQuery({
    queryKey: ["operators"],
    queryFn: async () => (await api.get("/operators")).data,
  });

  const invite = useMutation({
    mutationFn: async () => api.post("/auth/invite", { email, phoneE164, role }),
    onSuccess: () => {
      toast.success(t("inviteSent"));
      setShowInvite(false);
      setEmail("");
      setPhoneE164("");
      qc.invalidateQueries({ queryKey: ["operators"] });
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message ?? t("inviteFailed")),
  });

  const patch = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      api.patch(`/operators/${id}`, data),
    onSuccess: () => {
      toast.success(t("saved"));
      qc.invalidateQueries({ queryKey: ["operators"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? t("error")),
  });

  return (
    <div className="max-w-[1320px] mx-auto anim-rise">
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        actions={
          isAdmin ? (
            <Button
              variant="primary"
              leadingIcon={<Plus size={14} />}
              onClick={() => setShowInvite((v) => !v)}
            >
              {t("invite")}
            </Button>
          ) : null
        }
      />

      {isAdmin && showInvite ? (
        <Card className="p-6 mb-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              type="email"
              placeholder={t("inviteEmail")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              type="tel"
              dir="ltr"
              placeholder={t("invitePhone")}
              value={phoneE164}
              onChange={(e) => setPhoneE164(e.target.value)}
            />
            <select
              className="h-10 rounded-pill border border-hairline px-4 text-[13px] bg-surface"
              value={role}
              onChange={(e) => setRole(e.target.value as (typeof ROLES)[number])}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {tRole(r)}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-3 text-caption text-muted">{t("inviteHint")}</div>
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowInvite(false)}>
              {tCommon("cancel")}
            </Button>
            <Button
              variant="primary"
              disabled={!email.trim() || invite.isPending}
              onClick={() => invite.mutate()}
            >
              {invite.isPending ? tCommon("loading") : t("invite")}
            </Button>
          </div>
        </Card>
      ) : null}

      <Card className="overflow-hidden p-0">
        <div className="hidden md:grid grid-cols-12 px-6 py-3 text-caption uppercase tracking-[0.14em] text-muted">
          <div className="col-span-4">{t("name")}</div>
          <div className="col-span-2">{t("role")}</div>
          <div className="col-span-2">{t("status")}</div>
          <div className="col-span-2">{t("lastSeen")}</div>
          <div className="col-span-2 text-end">{t("actions")}</div>
        </div>
        <div className="h-px bg-hairline" />
        {isLoading ? (
          <div className="p-6 space-y-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : (data ?? []).length === 0 ? (
          <Empty title={t("noOperators")} description={t("noOperatorsHint")} />
        ) : (
          <ul className="divide-y divide-hairline">
            {(data ?? []).map((op: any) => (
              <li key={op.id}>
                <div className="md:grid md:grid-cols-12 flex flex-col gap-2 md:gap-0 items-start md:items-center px-4 sm:px-6 py-4">
                  <div className="md:col-span-4 flex items-center gap-3 min-w-0 w-full">
                    <Avatar name={op.fullName ?? op.email} src={op.avatarUrl ?? undefined} size={36} />
                    <div className="min-w-0">
                      <div className="text-[14px] font-medium truncate">
                        {op.fullName ?? op.email}
                      </div>
                      <div className="text-caption text-muted truncate">{op.email}</div>
                    </div>
                  </div>
                  <div className="md:col-span-2 text-[13px]">{tRole(op.role)}</div>
                  <div className="md:col-span-2">
                    <Badge tone={op.status === "ACTIVE" ? "success" : "warning"} size="sm">
                      {op.status}
                    </Badge>
                  </div>
                  <div className="md:col-span-2 text-caption text-muted">
                    {fmt.relative(op.lastSeenAt)}
                  </div>
                  <div className="md:col-span-2 md:text-end flex items-center md:justify-end gap-2 w-full">
                    {isAdmin && op.id !== me?.id ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          patch.mutate({
                            id: op.id,
                            data: { status: op.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" },
                          })
                        }
                      >
                        {op.status === "ACTIVE" ? t("suspend") : t("reactivate")}
                      </Button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
