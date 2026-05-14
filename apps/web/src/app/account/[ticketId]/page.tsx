"use client";

import { useQuery } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import { ArrowLeft } from "lucide-react";
import { api } from "@/lib/api";
import { formatQar, relativeTime, serviceTint } from "@/lib/utils";

export default function CustomerTicketPage() {
  const t = useTranslations("customer");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const params = useParams<{ ticketId: string }>();

  const { data: tk, isLoading } = useQuery({
    queryKey: ["customer-ticket", params.ticketId],
    queryFn: async () => (await api.get(`/customer/tickets/${params.ticketId}`)).data,
  });

  if (isLoading || !tk) {
    return <div className="px-6 py-10 text-muted">{tCommon("loading")}</div>;
  }
  const tint = serviceTint(tk.serviceType?.code);
  const sname = locale === "ar" ? tk.serviceType?.nameAr : tk.serviceType?.nameEn;

  return (
    <div className="max-w-[800px] mx-auto px-6 py-8">
      <button
        onClick={() => router.push("/account")}
        className="text-caption text-muted hover:text-foreground inline-flex items-center mb-4"
      >
        <ArrowLeft size={14} className="me-1.5 rtl:rotate-180" /> {t("back")}
      </button>

      <div className="flex items-start gap-3 flex-wrap">
        <span
          className="rounded-md px-2 py-0.5 text-caption font-medium ring-1 ring-inset"
          style={{ color: tint.fg, background: tint.bg, boxShadow: `inset 0 0 0 1px ${tint.ring}` }}
        >
          {sname}
        </span>
        <span className="rounded-md px-2 py-0.5 text-caption font-medium bg-surface text-foreground-soft border border-border-soft">
          {t(`status.${tk.status}` as any)}
        </span>
        <span className="text-caption text-muted">{tk.reference}</span>
      </div>
      <h1 className="display text-h2 mt-3">{tk.title}</h1>

      <div className="mt-4 flex flex-wrap gap-4 text-caption text-muted">
        <span>
          {t("submitted")}{" "}
          <span className="text-foreground">
            {relativeTime(tk.createdAt, locale as "en" | "ar")}
          </span>
        </span>
        {tk.completedAt && (
          <span>
            {t("completed")}{" "}
            <span className="text-foreground">
              {relativeTime(tk.completedAt, locale as "en" | "ar")}
            </span>
          </span>
        )}
        {tk.finalValueQar && (
          <span>
            {t("finalValue")}{" "}
            <span className="text-foreground font-medium">
              {formatQar(Number(tk.finalValueQar), { locale: locale as "en" | "ar" })}
            </span>
          </span>
        )}
      </div>

      <section className="mt-6 surface-quiet rounded-xl hairline-soft p-5">
        <h2 className="text-body font-medium mb-2">{t("yourDetails")}</h2>
        <pre className="text-caption text-foreground-soft whitespace-pre-wrap font-mono leading-snug">
          {JSON.stringify(tk.extractedData ?? {}, null, 2)}
        </pre>
      </section>

      <section className="mt-6 surface-quiet rounded-xl hairline-soft p-5">
        <h2 className="text-body font-medium mb-3">{t("activity")}</h2>
        {(!tk.events || tk.events.length === 0) && (
          <div className="text-caption text-muted">{t("noActivity")}</div>
        )}
        <ul className="space-y-2">
          {tk.events?.map((e: any) => (
            <li key={e.id} className="flex gap-3 text-caption">
              <span className="text-muted shrink-0 w-32">
                {new Date(e.createdAt).toLocaleString(locale === "ar" ? "ar-QA" : "en-QA")}
              </span>
              <span className="font-medium">
                {e.toStatus ? `${e.fromStatus ?? "—"} → ${e.toStatus}` : e.kind}
              </span>
              {e.message && <span className="text-muted">— {e.message}</span>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
