"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Button, Input } from "@/components/ui";
import { Mail } from "lucide-react";
import { useTranslations } from "next-intl";

export default function ForgotPasswordPage() {
  const t = useTranslations("auth");
  const tErr = useTranslations("errors");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post("/auth/forgot-password", { email });
      setSent(true);
    } catch {
      toast.error(tErr("generic"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-8 bg-background">
      <div className="w-full max-w-md">
        <h1 className="display text-h1 text-foreground mb-2">{t("forgotTitle")}</h1>
        {sent ? (
          <div className="surface-quiet p-5 hairline-soft text-body text-foreground-soft mt-4">
            {t("forgotSent", { email })}
          </div>
        ) : (
          <>
            <p className="text-body text-muted mb-8">{t("forgotDescription")}</p>
            <form onSubmit={onSubmit} className="space-y-4">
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
              <Button type="submit" loading={loading} className="w-full" size="lg">
                {t("forgotSubmit")}
              </Button>
            </form>
          </>
        )}
        <a href="/login" className="block mt-6 text-caption text-primary hover:underline text-center">
          {t("backToSignIn")}
        </a>
      </div>
    </div>
  );
}
