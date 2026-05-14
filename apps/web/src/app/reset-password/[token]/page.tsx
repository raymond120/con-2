"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Button, Input } from "@/components/ui";
import { Lock } from "lucide-react";
import { useTranslations } from "next-intl";

export default function ResetPasswordPage() {
  const t = useTranslations("auth");
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      toast.error(t("passwordsMismatch"));
      return;
    }
    setLoading(true);
    try {
      await api.post("/auth/reset-password", { token, password });
      toast.success(t("passwordUpdated"));
      router.replace("/login");
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? t("invalidOrExpired"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-8 bg-background">
      <div className="w-full max-w-md">
        <h1 className="display text-h1 text-foreground mb-2">{t("resetTitle")}</h1>
        <p className="text-body text-muted mb-8">{t("resetDescription")}</p>
        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t("newPassword")}
            leadingIcon={<Lock size={16} />}
            dir="ltr"
          />
          <Input
            type="password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder={t("confirmPassword")}
            leadingIcon={<Lock size={16} />}
            dir="ltr"
          />
          <Button type="submit" loading={loading} className="w-full" size="lg">
            {t("resetSubmit")}
          </Button>
        </form>
      </div>
    </div>
  );
}
