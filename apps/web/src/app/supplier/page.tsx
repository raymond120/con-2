"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { LogOut, ChevronRight, Wallet } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui";
import { BrandMark } from "@/components/brand-mark";
import { formatQar, relativeTime, serviceTint } from "@/lib/utils";

interface Assignment {
  id: string;
  status: string;
  invitedAt: string;
  respondedAt: string | null;
  quotedPriceQar: string | null;
  ticket: {
    id: string;
    reference: string;
    title: string;
    status: string;
    priority: string;
    createdAt: string;
    estimatedValueQar: string | null;
    serviceType: { code: string; nameEn: string; nameAr: string };
    customer: { preferredName: string | null; vipLevel: string };
  };
}

export default function SupplierHomePage() {
  const t = useTranslations("supplier");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();

  const { data: me } = useQuery({
    queryKey: ["supplier-me"],
    queryFn: async () => (await api.get("/supplier/me")).data,
    retry: false,
  });

  const { data: assignments = [] } = useQuery<Assignment[]>({
    queryKey: ["supplier-assignments"],
    queryFn: async () => (await api.get("/supplier/assignments")).data,
    enabled: !!me,
  });

  async function logout() {
    try {
      await api.post("/supplier/auth/logout");
    } finally {
      router.replace("/supplier/login");
    }
  }

  if (!me) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <a className="text-caption text-primary" href="/supplier/login">
          {t("notSignedIn")}
        </a>
      </div>
    );
  }

  return (
    <div className="max-w-[1100px] mx-auto px-6 py-8">
      <header className="flex items-center justify-between mb-8 gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <BrandMark size={36} glow />
          <div>
            <div className="display text-[18px] leading-none">{me.supplier.name}</div>
            <div className="text-caption text-muted mt-1">{me.email}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/supplier/payouts" className="hidden sm:inline-flex">
            <Button variant="ghost" leadingIcon={<Wallet size={14} />}>
              {t("payouts")}
            </Button>
          </Link>
          <Button variant="ghost" leadingIcon={<LogOut size={14} />} onClick={logout}>
            {t("logout")}
          </Button>
        </div>
      </header>

      <h1 className="display text-h1">{t("assignments")}</h1>
      <p className="text-body text-muted mt-1.5">{t("assignmentsHint")}</p>

      <div className="mt-6 space-y-3">
        {assignments.length === 0 && (
          <div className="surface-quiet rounded-xl hairline-soft p-8 text-center">
            <div className="text-body font-medium">{t("noAssignments")}</div>
            <div className="text-caption text-muted mt-1">{t("noAssignmentsHint")}</div>
          </div>
        )}
        {assignments.map((a) => {
          const tint = serviceTint(a.ticket.serviceType.code);
          const name =
            locale === "ar" ? a.ticket.serviceType.nameAr : a.ticket.serviceType.nameEn;
          return (
            <Link
              key={a.id}
              href={`/supplier/${a.id}`}
              className="block surface-quiet rounded-xl hairline-soft p-4 hover:translate-x-0.5 transition-transform rtl:hover:-translate-x-0.5"
            >
              <div className="flex items-start gap-3">
                <span
                  className="rounded-md px-2 py-0.5 text-caption font-medium ring-1 ring-inset"
                  style={{
                    color: tint.fg,
                    background: tint.bg,
                    boxShadow: `inset 0 0 0 1px ${tint.ring}`,
                  }}
                >
                  {name}
                </span>
                <span
                  className="rounded-md px-2 py-0.5 text-caption font-medium bg-surface text-foreground-soft border border-border-soft"
                >
                  {t(`status.${a.status}` as any)}
                </span>
                <span className="ms-auto text-caption text-muted">
                  {relativeTime(a.invitedAt, locale as "en" | "ar")}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-2 flex-wrap">
                <div className="text-body font-medium">{a.ticket.title}</div>
                <div className="text-caption text-muted">{a.ticket.reference}</div>
              </div>
              <div className="mt-3 flex items-center gap-4 flex-wrap text-caption text-muted">
                <span>
                  {t("estValue")}{" "}
                  <span className="text-foreground font-medium">
                    {formatQar(Number(a.ticket.estimatedValueQar ?? 0), {
                      locale: locale as "en" | "ar",
                    })}
                  </span>
                </span>
                {a.quotedPriceQar && (
                  <span>
                    {t("yourQuote")}{" "}
                    <span className="text-foreground font-medium">
                      {formatQar(Number(a.quotedPriceQar), { locale: locale as "en" | "ar" })}
                    </span>
                  </span>
                )}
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
