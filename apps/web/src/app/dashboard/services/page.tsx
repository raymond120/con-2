"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations, useLocale } from "next-intl";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Badge, Card, PageHeader, Skeleton, Switch } from "@/components/ui";
import { useMe } from "@/hooks/use-me";

type ServiceType = {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  category: string;
  active: boolean;
  launchWave: number;
};

export default function ServicesPage() {
  const t = useTranslations("services");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const qc = useQueryClient();
  const { me } = useMe();
  const canEdit = me?.role === "ADMIN" || me?.role === "MANAGER";

  const { data, isLoading } = useQuery<ServiceType[]>({
    queryKey: ["service-types"],
    queryFn: async () => (await api.get("/service-types")).data,
  });

  const toggle = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) =>
      api.patch(`/service-types/${id}`, { active }),
    onSuccess: () => {
      toast.success(tCommon("saved"));
      qc.invalidateQueries({ queryKey: ["service-types"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? tCommon("error")),
  });

  const wave = (n: number) => (data ?? []).filter((s) => s.launchWave === n);

  return (
    <div className="max-w-[1320px] mx-auto anim-rise">
      <PageHeader title={t("title")} description={t("description")} />

      {isLoading ? (
        <Skeleton className="h-40" />
      ) : (
        <div className="space-y-6">
          {[1, 2, 3, 4].map((n) => {
            const items = wave(n);
            if (items.length === 0) return null;
            return (
              <section key={n}>
                <h2 className="text-caption uppercase tracking-[0.16em] text-muted mb-3">
                  {t("wave", { n })}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {items.map((s) => (
                    <Card key={s.id} className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[14px] font-medium truncate">
                            {locale === "ar" ? s.nameAr : s.nameEn}
                          </div>
                          <div className="text-caption text-muted mt-0.5 truncate font-mono">
                            {s.code}
                          </div>
                        </div>
                        <Badge tone={s.active ? "success" : "neutral"} size="sm">
                          {s.active ? t("active") : t("inactive")}
                        </Badge>
                      </div>
                      <div className="mt-3 text-caption text-muted">
                        {t("category")}: {s.category}
                      </div>
                      {canEdit ? (
                        <div className="mt-3 flex items-center justify-end">
                          <Switch
                            checked={s.active}
                            onCheckedChange={(v: boolean) =>
                              toggle.mutate({ id: s.id, active: v })
                            }
                            disabled={toggle.isPending}
                          />
                        </div>
                      ) : null}
                    </Card>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
