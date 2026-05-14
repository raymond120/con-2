"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Phone, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import { Button, Input } from "@/components/ui";
import { BrandMark } from "@/components/brand-mark";

export default function CustomerLoginPage() {
  const t = useTranslations("customer");
  const tBrand = useTranslations("brand");
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [language, setLanguage] = useState<"ar" | "en">("ar");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [submitting, setSubmitting] = useState(false);

  async function requestCode(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post("/customer/auth/request-otp", {
        phoneE164: phone,
        fullName: name || undefined,
        language,
      });
      setStep("code");
      toast.success(t("codeSent"));
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? t("codeFailed"));
    } finally {
      setSubmitting(false);
    }
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post("/customer/auth/verify-otp", { phoneE164: phone, code });
      // Sync language preference with cg_lang so the rest of the portal
      // uses the same locale.
      document.cookie = `cg_lang=${language};path=/;max-age=${30 * 24 * 60 * 60};SameSite=Lax`;
      toast.success(t("welcome"));
      router.replace("/account");
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? t("invalidCode"));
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
        <h1 className="display text-h2">{step === "phone" ? t("loginTitle") : t("verifyTitle")}</h1>
        <p className="text-body text-muted mt-2">
          {step === "phone" ? t("loginSubtitle") : t("verifySubtitle", { phone })}
        </p>

        {step === "phone" ? (
          <form onSubmit={requestCode} className="mt-6 space-y-4">
            <label className="block">
              <div className="text-caption text-foreground-soft font-medium mb-1.5">
                {t("phone")}
              </div>
              <Input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+97455123456"
                leadingIcon={<Phone size={16} />}
                autoComplete="tel"
                dir="ltr"
                pattern="\+\d{8,15}"
              />
            </label>
            <label className="block">
              <div className="text-caption text-foreground-soft font-medium mb-1.5">
                {t("fullName")}
              </div>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("fullNamePlaceholder") as string}
                autoComplete="name"
              />
            </label>
            <fieldset>
              <div className="text-caption text-foreground-soft font-medium mb-1.5">
                {t("language")}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  className={`flex-1 h-10 rounded-pill border ${
                    language === "ar" ? "bg-primary-soft text-primary border-transparent" : "bg-surface border-border-soft"
                  }`}
                  onClick={() => setLanguage("ar")}
                >
                  العربية
                </button>
                <button
                  type="button"
                  className={`flex-1 h-10 rounded-pill border ${
                    language === "en" ? "bg-primary-soft text-primary border-transparent" : "bg-surface border-border-soft"
                  }`}
                  onClick={() => setLanguage("en")}
                >
                  English
                </button>
              </div>
            </fieldset>
            <Button type="submit" loading={submitting} className="w-full">
              {submitting ? t("sending") : t("sendCode")}
            </Button>
          </form>
        ) : (
          <form onSubmit={verifyCode} className="mt-6 space-y-4">
            <label className="block">
              <div className="text-caption text-foreground-soft font-medium mb-1.5">
                {t("code")}
              </div>
              <Input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D+/g, ""))}
                placeholder="000000"
                leadingIcon={<ShieldCheck size={16} />}
                autoComplete="one-time-code"
                autoFocus
                dir="ltr"
              />
            </label>
            <Button type="submit" loading={submitting} className="w-full">
              {submitting ? t("verifying") : t("verifyCode")}
            </Button>
            <button
              type="button"
              className="text-caption text-muted hover:text-foreground w-full text-center"
              onClick={() => setStep("phone")}
            >
              {t("changePhone")}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
