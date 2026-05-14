"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Button, Input } from "@/components/ui";
import Image from "next/image";
import { useTranslations } from "next-intl";

export default function Setup2faPage() {
  const t = useTranslations("auth");
  const tCommon = useTranslations("actions");
  const router = useRouter();
  const [data, setData] = useState<{ secret: string; otpauthUrl: string; qrDataUrl: string } | null>(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<"scan" | "verify">("scan");

  useEffect(() => {
    api.post("/auth/2fa/setup")
      .then((r) => setData(r.data))
      .catch(() => toast.error(t("twoFaInitFailed")));
  }, [t]);

  async function onEnable(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    setLoading(true);
    try {
      await api.post("/auth/2fa/enable", { secret: data.secret, code });
      toast.success(t("twoFaEnabled"));
      router.replace("/dashboard");
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? t("twoFaInvalidCode"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-8 bg-background">
      <div className="w-full max-w-md">
        <h1 className="display text-h1 text-foreground mb-2">{t("twoFaTitle")}</h1>

        {step === "scan" && (
          <>
            <p className="text-body text-muted mb-6">{t("twoFaScanDescription")}</p>
            {data?.qrDataUrl ? (
              <div className="surface-quiet p-4 hairline-soft flex justify-center mb-6">
                <Image src={data.qrDataUrl} alt={t("twoFaQrAlt")} width={200} height={200} unoptimized />
              </div>
            ) : (
              <div className="surface-quiet p-4 hairline-soft flex justify-center mb-6 h-[216px] items-center text-muted">
                {tCommon("loading")}
              </div>
            )}
            <div className="text-caption text-muted mb-1">{t("twoFaManualKey")}</div>
            <code className="block text-sm font-mono surface-quiet p-3 hairline-soft text-foreground break-all mb-6" dir="ltr">
              {data?.secret ?? "—"}
            </code>
            <Button className="w-full" onClick={() => setStep("verify")}>{t("twoFaContinue")}</Button>
          </>
        )}

        {step === "verify" && (
          <>
            <p className="text-body text-muted mb-8">{t("twoFaVerifyDescription")}</p>
            <form onSubmit={onEnable} className="space-y-4">
              <Input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="000000"
                autoComplete="one-time-code"
                autoFocus
                dir="ltr"
              />
              <Button type="submit" loading={loading} className="w-full" size="lg">
                {t("twoFaEnable")}
              </Button>
              <button
                type="button"
                className="text-caption text-muted hover:text-foreground w-full text-center"
                onClick={() => setStep("scan")}
              >
                {t("back")}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
