"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Button, Input } from "@/components/ui";
import { Lock, User } from "lucide-react";
import { useTranslations } from "next-intl";

export default function AcceptInvitePage() {
  const t = useTranslations("auth");
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post("/auth/accept-invite", { token, fullName, password });
      toast.success(t("accountCreated"));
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
        <h1 className="display text-h1 text-foreground mb-2">{t("inviteTitle")}</h1>
        <p className="text-body text-muted mb-8">{t("inviteDescription")}</p>
        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            type="text"
            required
            minLength={2}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={t("fullName")}
            leadingIcon={<User size={16} />}
            autoComplete="name"
          />
          <Input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t("choosePassword")}
            leadingIcon={<Lock size={16} />}
            dir="ltr"
          />
          <Button type="submit" loading={loading} className="w-full" size="lg">
            {t("createAccount")}
          </Button>
        </form>
      </div>
    </div>
  );
}
