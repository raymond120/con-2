"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import {
  Badge,
  Button,
  Card,
  Empty,
  Input,
  PageHeader,
  Skeleton,
  Textarea,
} from "@/components/ui";
import { useMe } from "@/hooks/use-me";

type Template = {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  bodyEn: string;
  bodyAr: string;
  active: boolean;
  variables: string[];
};

export default function TemplatesPage() {
  const t = useTranslations("templates");
  const tCommon = useTranslations("common");
  const qc = useQueryClient();
  const { me } = useMe();
  const canEdit = me?.role === "ADMIN" || me?.role === "MANAGER";

  const { data, isLoading } = useQuery<Template[]>({
    queryKey: ["templates"],
    queryFn: async () => (await api.get("/templates")).data,
  });

  const [showNew, setShowNew] = useState(false);
  const [draft, setDraft] = useState<Partial<Template>>({});
  const [editId, setEditId] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: async () =>
      api.post("/templates", {
        code: draft.code,
        nameEn: draft.nameEn,
        nameAr: draft.nameAr,
        bodyEn: draft.bodyEn,
        bodyAr: draft.bodyAr,
      }),
    onSuccess: () => {
      toast.success(t("templateSaved"));
      setShowNew(false);
      setDraft({});
      qc.invalidateQueries({ queryKey: ["templates"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? tCommon("error")),
  });

  const update = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Template> }) =>
      api.patch(`/templates/${id}`, data),
    onSuccess: () => {
      toast.success(t("templateSaved"));
      setEditId(null);
      qc.invalidateQueries({ queryKey: ["templates"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? tCommon("error")),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => api.delete(`/templates/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["templates"] }),
  });

  return (
    <div className="max-w-[1320px] mx-auto anim-rise">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          canEdit ? (
            <Button
              variant="primary"
              leadingIcon={<Plus size={14} />}
              onClick={() => setShowNew((v) => !v)}
            >
              {t("newTemplate")}
            </Button>
          ) : null
        }
      />

      {showNew ? (
        <Card className="p-6 mb-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              placeholder={t("code")}
              value={draft.code ?? ""}
              onChange={(e) => setDraft({ ...draft, code: e.target.value })}
            />
            <Input
              placeholder={t("nameEn")}
              value={draft.nameEn ?? ""}
              onChange={(e) => setDraft({ ...draft, nameEn: e.target.value })}
            />
            <Input
              placeholder={t("nameAr")}
              dir="rtl"
              value={draft.nameAr ?? ""}
              onChange={(e) => setDraft({ ...draft, nameAr: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
            <Textarea
              rows={4}
              placeholder={t("bodyEn")}
              value={draft.bodyEn ?? ""}
              onChange={(e) => setDraft({ ...draft, bodyEn: e.target.value })}
            />
            <Textarea
              rows={4}
              dir="rtl"
              placeholder={t("bodyAr")}
              value={draft.bodyAr ?? ""}
              onChange={(e) => setDraft({ ...draft, bodyAr: e.target.value })}
            />
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowNew(false)}>
              {tCommon("cancel")}
            </Button>
            <Button
              variant="primary"
              disabled={
                !draft.code || !draft.nameEn || !draft.bodyEn || create.isPending
              }
              onClick={() => create.mutate()}
            >
              {t("saveTemplate")}
            </Button>
          </div>
        </Card>
      ) : null}

      {isLoading ? (
        <Skeleton className="h-40" />
      ) : (data ?? []).length === 0 ? (
        <Empty title={t("noTemplates")} description={t("description")} />
      ) : (
        <div className="space-y-3">
          {(data ?? []).map((tpl) => {
            const editing = editId === tpl.id;
            return (
              <Card key={tpl.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium truncate">
                      {tpl.nameEn} · <span className="font-mono text-muted">{tpl.code}</span>
                    </div>
                    <div className="text-caption text-muted truncate" dir="rtl">
                      {tpl.nameAr}
                    </div>
                  </div>
                  <Badge tone={tpl.active ? "success" : "neutral"} size="sm">
                    {tpl.active ? t("active") : t("inactive")}
                  </Badge>
                </div>

                {editing ? (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Textarea
                      rows={4}
                      defaultValue={tpl.bodyEn}
                      onBlur={(e) =>
                        update.mutate({
                          id: tpl.id,
                          data: { bodyEn: e.target.value },
                        })
                      }
                    />
                    <Textarea
                      rows={4}
                      dir="rtl"
                      defaultValue={tpl.bodyAr}
                      onBlur={(e) =>
                        update.mutate({
                          id: tpl.id,
                          data: { bodyAr: e.target.value },
                        })
                      }
                    />
                  </div>
                ) : (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <pre className="text-[12px] bg-bg-soft rounded-2xl px-3 py-2 whitespace-pre-wrap leading-relaxed font-sans text-foreground-soft">
                      {tpl.bodyEn}
                    </pre>
                    <pre
                      className="text-[12px] bg-bg-soft rounded-2xl px-3 py-2 whitespace-pre-wrap leading-relaxed font-sans text-foreground-soft"
                      dir="rtl"
                    >
                      {tpl.bodyAr}
                    </pre>
                  </div>
                )}

                {canEdit ? (
                  <div className="mt-3 flex items-center justify-end gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setEditId(editing ? null : tpl.id)}
                    >
                      {editing ? tCommon("saved") : t("editTemplate")}
                    </Button>
                    {me?.role === "ADMIN" ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        leadingIcon={<Trash2 size={12} />}
                        onClick={() => {
                          if (confirm(t("deleteConfirm"))) remove.mutate(tpl.id);
                        }}
                      >
                        {tCommon("delete" as never) ?? "Delete"}
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
