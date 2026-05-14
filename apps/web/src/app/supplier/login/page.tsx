"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Mail, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import { Button, Input } from "@/components/ui";
import { BrandMark } from "@/components/brand-mark";

export default function SupplierLoginPage() {
  const t = useTranslations("supplier");
  const tBrand = useTranslations("brand");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post("/supplier/auth/request-link", { email });
      setSent(true);
      toast.success(t("linkSent"));
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? t("linkFailed"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md surface-quiet rounded-2xl hairline-soft p-8">
        <div className="flex items-center gap-3 mb-6">
          <BrandMark size={36} glow />
          <div>
            <div className="display text-[20px] leading-none">{tBrand("name")}</div>
            <div className="text-caption uppercase tracking-[0.18em] text-foreground-soft mt-1.5">
              {t("portal")}
            </div>
          </div>
        </div>
        <h1 className="display text-h2 text-foreground">{t("loginTitle")}</h1>
        <p className="text-body text-muted mt-2">{t("loginSubtitle")}</p>

        {sent ? (
          <div className="mt-8 surface-quiet p-5 rounded-xl border border-border-soft text-center">
            <ShieldCheck className="mx-auto text-primary mb-2" size={24} />
            <div className="text-body font-medium">{t("checkInbox")}</div>
            <p className="text-caption text-muted mt-1">{t("checkInboxHint")}</p>
            <button
              type="button"
              className="mt-4 text-caption text-primary hover:underline"
              onClick={() => setSent(false)}
            >
              {t("resend")}
            </button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <label className="block">
              <div className="text-caption text-foreground-soft font-medium mb-1.5">
                {t("email")}
              </div>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("emailPlaceholder")}
                leadingIcon={<Mail size={16} />}
                autoComplete="email"
                dir="ltr"
              />
            </label>
            <Button type="submit" loading={submitting} className="w-full">
              {submitting ? t("sending") : t("sendLink")}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
