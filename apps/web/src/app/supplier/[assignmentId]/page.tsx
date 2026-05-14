"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations, useLocale } from "next-intl";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Check, X, Send, Play, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button, Input, Textarea } from "@/components/ui";
import { formatQar, serviceTint } from "@/lib/utils";

export default function SupplierAssignmentPage() {
  const params = useParams<{ assignmentId: string }>();
  const t = useTranslations("supplier");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const qc = useQueryClient();

  const [quote, setQuote] = useState("");
  const [notes, setNotes] = useState("");
  const [rejectReason, setRejectReason] = useState("");

  const { data: a, isLoading } = useQuery({
    queryKey: ["supplier-assignment", params.assignmentId],
    queryFn: async () =>
      (await api.get(`/supplier/assignments/${params.assignmentId}`)).data,
  });

  const accept = useMutation({
    mutationFn: () => api.post(`/supplier/assignments/${params.assignmentId}/accept`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["supplier-assignment", params.assignmentId] });
      toast.success(t("acceptedToast"));
    },
  });

  const reject = useMutation({
    mutationFn: () =>
      api.post(`/supplier/assignments/${params.assignmentId}/reject`, {
        reason: rejectReason || undefined,
      }),
    onSuccess: () => {
      toast.success(t("rejectedToast"));
      router.replace("/supplier");
    },
  });

  const sendQuote = useMutation({
    mutationFn: () =>
      api.post(`/supplier/assignments/${params.assignmentId}/quote`, {
        amountQar: Number(quote),
        notes: notes || undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["supplier-assignment", params.assignmentId] });
      setQuote("");
      setNotes("");
      toast.success(t("quoteSentToast"));
    },
  });

  const setStatus = useMutation({
    mutationFn: (to: "IN_PROGRESS" | "COMPLETED") =>
      api.patch(`/supplier/assignments/${params.assignmentId}/status`, { to }),
    onSuccess: (_, to) => {
      qc.invalidateQueries({ queryKey: ["supplier-assignment", params.assignmentId] });
      toast.success(t(`statusToast.${to}` as any));
    },
  });

  if (isLoading || !a) {
    return <div className="px-6 py-10 text-muted">{tCommon("loading")}</div>;
  }
  const ticket = a.ticket;
  const tint = serviceTint(ticket.serviceType?.code);
  const isOpen = ["INVITED", "RESPONDED"].includes(a.status);
  const isAccepted = ["ACCEPTED", "CONFIRMED"].includes(a.status);
  const name =
    locale === "ar" ? ticket.serviceType?.nameAr : ticket.serviceType?.nameEn;

  return (
    <div className="max-w-[900px] mx-auto px-6 py-8">
      <button
        onClick={() => router.push("/supplier")}
        className="text-caption text-muted hover:text-foreground inline-flex items-center mb-4"
      >
        <ArrowLeft size={14} className="me-1.5 rtl:rotate-180" /> {t("backToList")}
      </button>

      <div className="flex items-start gap-3 flex-wrap">
        <span
          className="rounded-md px-2 py-0.5 text-caption font-medium ring-1 ring-inset"
          style={{ color: tint.fg, background: tint.bg, boxShadow: `inset 0 0 0 1px ${tint.ring}` }}
        >
          {name}
        </span>
        <span className="rounded-md px-2 py-0.5 text-caption font-medium bg-surface text-foreground-soft border border-border-soft">
          {t(`status.${a.status}` as any)}
        </span>
        <span className="text-caption text-muted">{ticket.reference}</span>
      </div>
      <h1 className="display text-h2 mt-3">{ticket.title}</h1>

      <section className="mt-6 surface-quiet rounded-xl hairline-soft p-5">
        <h2 className="text-body font-medium mb-2">{t("requestDetails")}</h2>
        <pre className="text-caption text-foreground-soft whitespace-pre-wrap font-mono leading-snug">
          {JSON.stringify(ticket.extractedData ?? {}, null, 2)}
        </pre>
        <div className="text-caption text-muted mt-3">
          {t("estValue")}{" "}
          <span className="text-foreground font-medium">
            {formatQar(Number(ticket.estimatedValueQar ?? 0), {
              locale: locale as "en" | "ar",
            })}
          </span>
        </div>
      </section>

      {isOpen && (
        <section className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="surface-quiet rounded-xl hairline-soft p-5">
            <h3 className="text-body font-medium mb-3">{t("quote")}</h3>
            <div className="space-y-3">
              <Input
                type="number"
                inputMode="decimal"
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                placeholder={t("amountQar") as string}
                dir="ltr"
              />
              <Textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t("quoteNotes") as string}
              />
              <Button
                onClick={() => sendQuote.mutate()}
                disabled={!quote || Number(quote) <= 0}
                loading={sendQuote.isPending}
                leadingIcon={<Send size={14} />}
                className="w-full"
              >
                {t("sendQuote")}
              </Button>
            </div>
          </div>
          <div className="surface-quiet rounded-xl hairline-soft p-5">
            <h3 className="text-body font-medium mb-3">{t("decision")}</h3>
            <p className="text-caption text-muted mb-3">{t("decisionHint")}</p>
            <div className="flex flex-col gap-2">
              <Button
                variant="primary"
                leadingIcon={<Check size={14} />}
                loading={accept.isPending}
                onClick={() => accept.mutate()}
              >
                {t("accept")}
              </Button>
              <Textarea
                rows={2}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={t("rejectReason") as string}
              />
              <Button
                variant="ghost"
                leadingIcon={<X size={14} />}
                loading={reject.isPending}
                onClick={() => reject.mutate()}
              >
                {t("reject")}
              </Button>
            </div>
          </div>
        </section>
      )}

      {isAccepted && (
        <section className="mt-6 surface-quiet rounded-xl hairline-soft p-5">
          <h3 className="text-body font-medium mb-3">{t("workflow")}</h3>
          <div className="flex gap-2 flex-wrap">
            <Button
              variant="ghost"
              leadingIcon={<Play size={14} />}
              loading={setStatus.isPending && setStatus.variables === "IN_PROGRESS"}
              onClick={() => setStatus.mutate("IN_PROGRESS")}
            >
              {t("markInProgress")}
            </Button>
            <Button
              variant="primary"
              leadingIcon={<CheckCheck size={14} />}
              loading={setStatus.isPending && setStatus.variables === "COMPLETED"}
              onClick={() => setStatus.mutate("COMPLETED")}
            >
              {t("markComplete")}
            </Button>
          </div>
          <p className="text-caption text-muted mt-3">{t("workflowHint")}</p>
        </section>
      )}
    </div>
  );
}
