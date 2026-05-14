"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import { ArrowLeft, MessageCircle } from "lucide-react";
import { api } from "@/lib/api";
import { serviceTint } from "@/lib/utils";

interface ServiceType {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  active: boolean;
  launchWave: number;
}

export default function NewRequestPage() {
  const t = useTranslations("customer");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();

  const { data: services = [] } = useQuery<ServiceType[]>({
    queryKey: ["wave1-services-public"],
    queryFn: async () => (await api.get("/public/wave1-services")).data,
  });

  const wave1 = services.filter((s) => s.launchWave === 1 && s.active);

  return (
    <div className="max-w-[900px] mx-auto px-6 py-8">
      <button
        onClick={() => router.push("/account")}
        className="text-caption text-muted hover:text-foreground inline-flex items-center mb-4"
      >
        <ArrowLeft size={14} className="me-1.5 rtl:rotate-180" /> {t("back")}
      </button>

      <h1 className="display text-h1">{t("requestNewTitle")}</h1>
      <p className="text-body text-muted mt-2">{t("requestNewSubtitle")}</p>

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {wave1.map((s) => {
          const tint = serviceTint(s.code);
          const name = locale === "ar" ? s.nameAr : s.nameEn;
          return (
            <button
              key={s.id}
              onClick={() => router.push(`/account/new-request/${s.code}`)}
              className="text-start surface-quiet rounded-xl hairline-soft p-4 hover:shadow-md transition-shadow"
            >
              <span
                className="rounded-md px-2 py-0.5 text-caption font-medium ring-1 ring-inset inline-block mb-2"
                style={{ color: tint.fg, background: tint.bg, boxShadow: `inset 0 0 0 1px ${tint.ring}` }}
              >
                {name}
              </span>
              <div className="text-caption text-muted">{t("tapToStart")}</div>
            </button>
          );
        })}
      </div>

      <div className="mt-8 surface-quiet rounded-xl hairline-soft p-5">
        <div className="flex items-center gap-2 text-body font-medium">
          <MessageCircle size={16} className="text-primary" />
          {t("orChatWhatsapp")}
        </div>
        <p className="text-caption text-muted mt-2">{t("orChatWhatsappHint")}</p>
      </div>
    </div>
  );
}
