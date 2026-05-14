"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { LogOut, Plus, ChevronRight, User } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui";
import { BrandMark } from "@/components/brand-mark";
import { formatQar, relativeTime, serviceTint } from "@/lib/utils";

interface Ticket {
  id: string;
  reference: string;
  title: string;
  status: string;
  createdAt: string;
  estimatedValueQar: string | null;
  finalValueQar: string | null;
  serviceType: { code: string; nameEn: string; nameAr: string } | null;
}

export default function AccountHomePage() {
  const t = useTranslations("customer");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();

  const { data: me } = useQuery({
    queryKey: ["customer-me"],
    queryFn: async () => (await api.get("/customer/me")).data,
    retry: false,
  });

  const { data: tickets = [] } = useQuery<Ticket[]>({
    queryKey: ["customer-tickets"],
    queryFn: async () => (await api.get("/customer/tickets")).data,
    enabled: !!me,
  });

  async function logout() {
    try {
      await api.post("/customer/auth/logout");
    } finally {
      router.replace("/account/login");
    }
  }

  if (!me) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <a className="text-caption text-primary" href="/account/login">
          {t("notSignedIn")}
        </a>
      </div>
    );
  }

  return (
    <div className="max-w-[900px] mx-auto px-6 py-8">
      <header className="flex items-center justify-between mb-6 gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <BrandMark size={36} glow />
          <div>
            <div className="display text-[18px] leading-none">
              {me.fullName ?? me.preferredName ?? me.phoneE164}
            </div>
            <div className="text-caption text-muted mt-1">{me.phoneE164}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/account/profile">
            <Button variant="ghost" leadingIcon={<User size={14} />}>
              {t("profile")}
            </Button>
          </Link>
          <Button variant="ghost" leadingIcon={<LogOut size={14} />} onClick={logout}>
            {t("logout")}
          </Button>
        </div>
      </header>

      <div className="surface-quiet rounded-xl hairline-soft p-5 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="text-body font-medium">{t("requestNewTitle")}</div>
          <p className="text-caption text-muted mt-1">{t("requestNewHint")}</p>
        </div>
        <Link href="/account/new-request">
          <Button leadingIcon={<Plus size={14} />}>{t("requestNewAction")}</Button>
        </Link>
      </div>

      <h2 className="display text-h2 mt-8">{t("yourRequests")}</h2>
      <div className="mt-4 space-y-3">
        {tickets.length === 0 && (
          <div className="surface-quiet rounded-xl hairline-soft p-8 text-center">
            <div className="text-body font-medium">{t("noTickets")}</div>
            <div className="text-caption text-muted mt-1">{t("noTicketsHint")}</div>
          </div>
        )}
        {tickets.map((tk) => {
          const tint = serviceTint(tk.serviceType?.code);
          const sname =
            locale === "ar" ? tk.serviceType?.nameAr : tk.serviceType?.nameEn;
          return (
            <Link
              key={tk.id}
              href={`/account/${tk.id}`}
              className="block surface-quiet rounded-xl hairline-soft p-4 hover:translate-x-0.5 rtl:hover:-translate-x-0.5 transition-transform"
            >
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
                <span className="ms-auto text-caption text-muted">
                  {relativeTime(tk.createdAt, locale as "en" | "ar")}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-2 flex-wrap">
                <div className="text-body font-medium">{tk.title}</div>
                <div className="text-caption text-muted">{tk.reference}</div>
              </div>
              <div className="mt-3 flex items-center gap-4 flex-wrap text-caption text-muted">
                <span>
                  {t("estValue")}{" "}
                  <span className="text-foreground font-medium">
                    {formatQar(Number(tk.finalValueQar ?? tk.estimatedValueQar ?? 0), {
                      locale: locale as "en" | "ar",
                    })}
                  </span>
                </span>
                <span className="ms-auto inline-flex items-center text-primary">
                  {tCommon("open")}{" "}
                  <ChevronRight size={14} className="ms-1 rtl:rotate-180" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
