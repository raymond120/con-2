"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useRouter, useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button, Textarea } from "@/components/ui";

/**
 * Single-page free-form intake. The customer types their request in
 * natural language and we forward it as a regular customer message into
 * the AI orchestrator (same path as a WhatsApp inbound). The AI takes it
 * from there.
 */
export default function NewRequestForServicePage() {
  const t = useTranslations("customer");
  const router = useRouter();
  const params = useParams<{ serviceCode: string }>();
  const [text, setText] = useState("");

  const submit = useMutation({
    mutationFn: async () => {
      const r = await api.post("/customer/requests", {
        serviceCode: params.serviceCode,
        text: text.trim(),
      });
      return r.data;
    },
    onSuccess: (data) => {
      toast.success(t("requestSubmitted"));
      router.replace(`/account/${data.ticketId ?? ""}`);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? t("requestFailed"));
    },
  });

  return (
    <div className="max-w-[700px] mx-auto px-6 py-8">
      <button
        onClick={() => router.push("/account/new-request")}
        className="text-caption text-muted hover:text-foreground inline-flex items-center mb-4"
      >
        <ArrowLeft size={14} className="me-1.5 rtl:rotate-180" /> {t("back")}
      </button>
      <h1 className="display text-h1">{t("describeRequest")}</h1>
      <p className="text-body text-muted mt-2">{t("describeRequestHint")}</p>

      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={8}
        placeholder={t("describePlaceholder") as string}
        className="mt-4"
      />

      <Button
        className="mt-4"
        onClick={() => submit.mutate()}
        loading={submit.isPending}
        disabled={text.trim().length < 10}
      >
        {t("submitRequest")}
      </Button>
      <p className="text-caption text-muted mt-2">{t("submitHint")}</p>
    </div>
  );
}
