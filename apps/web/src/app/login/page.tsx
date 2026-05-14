"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Compass, Lock, Mail, ShieldCheck, Sparkle } from "lucide-react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Button, Input } from "@/components/ui";
import { BrandMark } from "@/components/brand-mark";

async function applyOperatorLanguage() {
  try {
    const { data } = await api.get<{ language?: string }>("/operators/me");
    const lang = data?.language === "ar" ? "ar" : "en";
    const current = document.cookie.match(/cg_lang=([^;]+)/)?.[1];
    if (current !== lang) {
      document.cookie = `cg_lang=${lang};path=/;max-age=${30 * 24 * 60 * 60};SameSite=Lax`;
    }
  } catch {
    /* ignore - dashboard will load with current cookie */
  }
}

export default function LoginPage() {
  const router = useRouter();
  const t = useTranslations("auth");
  const tBrand = useTranslations("brand");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [requires2fa, setRequires2fa] = useState(false);
  const [challengeToken, setChallengeToken] = useState("");
  const [totp, setTotp] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (requires2fa) {
        await api.post("/auth/2fa/challenge", { email, challengeToken, code: totp });
        await applyOperatorLanguage();
        toast.success(t("welcomeBack"));
        router.replace("/dashboard");
      } else {
        const { data } = await api.post("/auth/login", { email, password });
        if (data.requires2fa) {
          setRequires2fa(true);
          setChallengeToken(data.challengeToken);
          toast.info(t("enterAuthCode"));
        } else {
          await applyOperatorLanguage();
          toast.success(t("welcomeBack"));
          router.replace("/dashboard");
        }
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? t("invalidCredentials"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden lg:flex flex-col justify-between p-12 overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(800px 400px at 20% 10%, rgba(255,193,102,0.55), transparent 60%)," +
              "radial-gradient(700px 500px at 100% 100%, rgba(255,138,0,0.30), transparent 60%)," +
              "linear-gradient(180deg,#FFF6EA 0%,#F8EFE0 100%)",
          }}
        />
        <div
          aria-hidden
          className="absolute -bottom-32 -left-20 size-[420px] rounded-full opacity-50 blur-3xl"
          style={{ background: "radial-gradient(closest-side,#FFB370,transparent)" }}
        />

        <div className="relative flex items-center gap-3.5">
          <BrandMark size={48} glow />
          <div>
            <div className="display text-[26px] leading-none">{tBrand("name")}</div>
            <div className="text-caption uppercase tracking-[0.18em] text-foreground-soft mt-1.5">
              {tBrand("tagline")}
            </div>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }}
          className="relative max-w-lg"
        >
          <h2 className="display text-display-lg text-foreground leading-[1.05]">
            {t("marketingTitlePart1")}
            <span className="text-primary"> {t("marketingTitlePart2")}</span>
          </h2>
          <p className="text-body-lg text-foreground-soft mt-5 leading-relaxed">
            {t("marketingDescription")}
          </p>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Pillar icon={<Sparkle size={14} />} title={t("pillarAi")}>
              {t("pillarAiDesc")}
            </Pillar>
            <Pillar icon={<ShieldCheck size={14} />} title={t("pillarAudit")}>
              {t("pillarAuditDesc")}
            </Pillar>
            <Pillar icon={<Compass size={14} />} title={t("pillarDoha")}>
              {t("pillarDohaDesc")}
            </Pillar>
          </div>
        </motion.div>

        <div className="relative text-caption text-muted">
          © {new Date().getFullYear()} {tBrand("copyright")}
        </div>
      </aside>

      <section className="flex items-center justify-center p-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="w-full max-w-md"
        >
          <div className="text-caption uppercase tracking-[0.2em] text-primary mb-3">
            {t("eyebrow")}
          </div>
          <h1 className="display text-h1 text-foreground">{t("signIn")}</h1>
          <p className="text-body text-muted mt-2">
            {requires2fa ? t("enterTotp") : t("useCredentials")}
          </p>

          <form onSubmit={onSubmit} className="mt-8 space-y-3.5">
            {!requires2fa ? (
              <>
                <FormRow label={t("email")}>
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
                </FormRow>

                <FormRow
                  label={t("password")}
                  hint={
                    <a className="text-caption text-primary hover:underline" href="/forgot-password">
                      {t("forgotPassword")}
                    </a>
                  }
                >
                  <Input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t("passwordPlaceholder")}
                    leadingIcon={<Lock size={16} />}
                    autoComplete="current-password"
                    dir="ltr"
                  />
                </FormRow>
              </>
            ) : (
              <FormRow label={t("totpCode")}>
                <Input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={totp}
                  onChange={(e) => setTotp(e.target.value)}
                  placeholder="000000"
                  autoComplete="one-time-code"
                  autoFocus
                  dir="ltr"
                />
              </FormRow>
            )}

            <Button
              type="submit"
              size="lg"
              loading={submitting}
              className="w-full mt-2"
            >
              {submitting ? t("signingIn") : requires2fa ? t("verify") : t("signInAction")}
            </Button>

            {requires2fa && (
              <button
                type="button"
                className="text-caption text-muted hover:text-foreground w-full text-center mt-1"
                onClick={() => { setRequires2fa(false); setTotp(""); }}
              >
                {t("back")}
              </button>
            )}
          </form>
        </motion.div>
      </section>
    </div>
  );
}

function FormRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-caption text-foreground-soft font-medium">{label}</span>
        {hint}
      </div>
      {children}
    </label>
  );
}

function Pillar({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="surface-quiet p-4 hairline-soft">
      <div className="flex items-center gap-2 text-primary mb-2">{icon}</div>
      <div className="text-[13px] font-medium text-foreground">{title}</div>
      <div className="text-caption text-muted mt-0.5 leading-snug">{children}</div>
    </div>
  );
}
