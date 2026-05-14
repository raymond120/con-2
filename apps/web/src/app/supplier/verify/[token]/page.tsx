"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/api";

export default function SupplierVerifyPage() {
  const t = useTranslations("supplier");
  const router = useRouter();
  const params = useParams<{ token: string }>();
  const [status, setStatus] = useState<"verifying" | "ok" | "error">("verifying");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await api.post("/supplier/auth/verify", { token: params.token });
        if (cancelled) return;
        setStatus("ok");
        // Tiny delay so users see the success state before nav.
        setTimeout(() => router.replace("/supplier"), 600);
      } catch (err: any) {
        if (cancelled) return;
        setErrorMsg(err?.response?.data?.message ?? t("verifyFailed"));
        setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [params.token, router, t]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md surface-quiet rounded-2xl hairline-soft p-8 text-center">
        {status === "verifying" && (
          <>
            <Loader2 className="mx-auto animate-spin text-primary mb-3" size={28} />
            <div className="text-body font-medium">{t("verifying")}</div>
          </>
        )}
        {status === "ok" && (
          <>
            <div className="text-h3 text-foreground">{t("verifyOk")}</div>
            <div className="text-caption text-muted mt-1">{t("redirecting")}</div>
          </>
        )}
        {status === "error" && (
          <>
            <div className="text-h3 text-foreground">{t("verifyError")}</div>
            <div className="text-caption text-muted mt-2">{errorMsg}</div>
            <a
              href="/supplier/login"
              className="mt-5 inline-block text-caption text-primary hover:underline"
            >
              {t("backToLogin")}
            </a>
          </>
        )}
      </div>
    </div>
  );
}
