"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  Camera,
  Globe,
  Lock,
  Mail,
  Phone,
  Shield,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import Link from "next/link";

import { Avatar, Badge, Button, Card, Input, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { invalidateMe, useMe } from "@/hooks/use-me";
import { useFormatters } from "@/hooks/use-formatters";
import { toast } from "sonner";

export default function ProfilePage() {
  const t = useTranslations("profile");
  const tCommon = useTranslations("common");
  const tRole = useTranslations("enums.role");
  const fmt = useFormatters();
  const { me, refetch, loading } = useMe();

  // local form state mirrors `me` once loaded
  const [fullName, setFullName] = useState("");
  const [phoneE164, setPhoneE164] = useState("");
  const [language, setLanguage] = useState<"en" | "ar">("en");

  useEffect(() => {
    if (me) {
      setFullName(me.fullName ?? "");
      setPhoneE164(me.phoneE164 ?? "");
      setLanguage((me.language as "en" | "ar") ?? "en");
    }
  }, [me]);

  const dirty =
    !!me &&
    (fullName.trim() !== (me.fullName ?? "") ||
      (phoneE164.trim() || "") !== (me.phoneE164 ?? "") ||
      language !== ((me.language as "en" | "ar") ?? "en"));

  const saveProfile = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {};
      if (fullName.trim() !== (me?.fullName ?? "")) payload.fullName = fullName.trim();
      if ((phoneE164.trim() || "") !== (me?.phoneE164 ?? ""))
        payload.phoneE164 = phoneE164.trim() || null;
      if (language !== ((me?.language as "en" | "ar") ?? "en")) payload.language = language;
      await api.patch("/operators/me", payload);
    },
    onSuccess: async () => {
      await refetch();
      invalidateMe();
      // Mirror the language choice into the cookie so the UI flips immediately.
      document.cookie = `cg_lang=${language}; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax`;
      toast.success(t("profileSaved"));
      // If language changed, soft-reload to apply the new locale dictionary.
      if (language !== ((me?.language as "en" | "ar") ?? "en")) {
        setTimeout(() => window.location.reload(), 250);
      }
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? t("profileSaveFailed"));
    },
  });

  return (
    <div className="max-w-[960px] mx-auto anim-rise space-y-6">
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
      />

      {loading && !me ? (
        <Card className="p-7">
          <div className="text-body text-muted">{tCommon("loading")}</div>
        </Card>
      ) : (
        <>
          <PhotoCard onChange={refetch} />

          <Card className="p-6 lg:p-7">
            <header className="flex items-center gap-2 mb-5">
              <UserIcon size={16} className="text-muted" />
              <h3 className="text-h3 display">{t("identitySection")}</h3>
            </header>

            <div className="grid sm:grid-cols-2 gap-5">
              <Field label={t("fullName")} hint={t("fullNameHint")}>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  maxLength={80}
                />
              </Field>

              <Field label={t("email")} hint={t("emailReadonly")}>
                <Input
                  value={me?.email ?? ""}
                  readOnly
                  disabled
                  dir="ltr"
                  leadingIcon={<Mail size={14} />}
                />
              </Field>

              <Field label={t("phoneE164")} hint={t("phoneHint")}>
                <Input
                  value={phoneE164}
                  onChange={(e) => setPhoneE164(e.target.value)}
                  placeholder={t("phonePlaceholder")}
                  dir="ltr"
                  leadingIcon={<Phone size={14} />}
                />
              </Field>

              <Field label={t("preferredLanguage")} hint={t("languageHint")}>
                <div className="flex gap-2">
                  <LangChip
                    active={language === "en"}
                    onClick={() => setLanguage("en")}
                    label={t("languageEn")}
                  />
                  <LangChip
                    active={language === "ar"}
                    onClick={() => setLanguage("ar")}
                    label={t("languageAr")}
                  />
                </div>
              </Field>
            </div>

            <div className="flex items-center justify-end gap-3 mt-6 pt-6 border-t border-separator">
              <Button
                disabled={!dirty}
                loading={saveProfile.isPending}
                onClick={() => saveProfile.mutate()}
              >
                {t("saveProfile")}
              </Button>
            </div>
          </Card>

          <PasswordCard />

          <Card className="p-6 lg:p-7">
            <header className="flex items-center justify-between gap-3 mb-5 flex-wrap">
              <div className="flex items-center gap-2">
                <Shield size={16} className="text-muted" />
                <h3 className="text-h3 display">{t("twoFaSection")}</h3>
              </div>
              <Badge tone={me?.twoFaEnabled ? "success" : "neutral"}>
                {me?.twoFaEnabled ? t("twoFaEnabledBadge") : t("twoFaDisabledBadge")}
              </Badge>
            </header>
            <p className="text-body text-muted mb-4">
              {me?.twoFaEnabled ? t("twoFaOnDesc") : t("twoFaOffDesc")}
            </p>
            <Link
              href="/setup-2fa"
              className="inline-flex items-center gap-2 text-[13px] text-primary hover:underline"
            >
              <Lock size={14} />
              {me?.twoFaEnabled ? t("twoFaManage") : t("twoFaEnable")}
            </Link>
          </Card>

          <Card className="p-6 lg:p-7">
            <header className="flex items-center gap-2 mb-5">
              <Globe size={16} className="text-muted" />
              <h3 className="text-h3 display">{t("metaSection")}</h3>
            </header>
            <dl className="grid sm:grid-cols-3 gap-5 text-body">
              <MetaRow label={t("role")}>{me?.role ? tRole(me.role) : "—"}</MetaRow>
              <MetaRow label={t("lastSignIn")}>
                {me?.lastLoginAt ? fmt.relative(me.lastLoginAt) : "—"}
              </MetaRow>
              <MetaRow label={t("memberSince")}>
                <span dir="ltr" className="font-mono text-[12px] text-muted">
                  {me?.id ?? "—"}
                </span>
              </MetaRow>
            </dl>
          </Card>
        </>
      )}
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <div className="text-caption text-foreground-soft mb-1.5">{label}</div>
      {children}
      {hint ? <div className="text-[11px] text-muted mt-1.5 leading-snug">{hint}</div> : null}
    </label>
  );
}

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-caption text-muted mb-1">{label}</dt>
      <dd className="text-foreground">{children}</dd>
    </div>
  );
}

function LangChip({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-9 px-4 rounded-lg text-[13px] font-medium transition-colors ${
        active
          ? "bg-primary text-white"
          : "bg-bg-soft text-foreground-soft hover:bg-[hsl(36_24%_94%)]"
      }`}
    >
      {label}
    </button>
  );
}

function PhotoCard({ onChange }: { onChange: () => void | Promise<unknown> }) {
  const t = useTranslations("profile");
  const { me } = useMe();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function pick() {
    inputRef.current?.click();
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.currentTarget.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      await api.post("/operators/me/avatar", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      await onChange();
      invalidateMe();
      toast.success(t("photoUpdated"));
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? t("photoFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await api.patch("/operators/me", { avatarUrl: null });
      await onChange();
      invalidateMe();
      toast.success(t("photoRemoved"));
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? t("photoFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-6 lg:p-7">
      <header className="flex items-center gap-2 mb-5">
        <Camera size={16} className="text-muted" />
        <h3 className="text-h3 display">{t("yourPhoto")}</h3>
      </header>
      <div className="flex items-center gap-5 flex-wrap">
        <Avatar
          name={me?.fullName ?? ""}
          src={me?.avatarUrl ?? undefined}
          size={88}
        />
        <div className="flex-1 min-w-[220px]">
          <div className="text-body text-foreground font-medium">
            {me?.fullName ?? "…"}
          </div>
          <div className="text-caption text-muted mt-0.5">{t("photoHint")}</div>
          <div className="flex items-center gap-2 mt-3 flex-wrap">
            <Button size="sm" loading={busy} onClick={pick}>
              <Camera size={14} className="me-1.5" />
              {busy ? t("uploading") : t("uploadPhoto")}
            </Button>
            {me?.avatarUrl ? (
              <Button size="sm" variant="ghost" onClick={remove} disabled={busy}>
                <Trash2 size={14} className="me-1.5" />
                {t("removePhoto")}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={onFile}
      />
    </Card>
  );
}

function PasswordCard() {
  const t = useTranslations("profile");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  const change = useMutation({
    mutationFn: async () => {
      if (next.length < 12) throw new Error("LOCAL_TOO_SHORT");
      if (next !== confirm) throw new Error("LOCAL_MISMATCH");
      await api.post("/operators/me/password", {
        currentPassword: current,
        newPassword: next,
      });
    },
    onSuccess: () => {
      setCurrent("");
      setNext("");
      setConfirm("");
      toast.success(t("passwordChanged"));
    },
    onError: (err: any) => {
      const msg = err?.message;
      if (msg === "LOCAL_TOO_SHORT") return toast.error(t("passwordTooShort"));
      if (msg === "LOCAL_MISMATCH") return toast.error(t("passwordsMismatch"));
      const status = err?.response?.status;
      if (status === 403) return toast.error(t("passwordWrong"));
      toast.error(err?.response?.data?.message ?? t("passwordFailed"));
    },
  });

  const ready =
    current.length > 0 && next.length >= 12 && next === confirm;

  return (
    <Card className="p-6 lg:p-7">
      <header className="flex items-center gap-2 mb-2">
        <Lock size={16} className="text-muted" />
        <h3 className="text-h3 display">{t("passwordSection")}</h3>
      </header>
      <p className="text-caption text-muted mb-5">{t("passwordHint")}</p>
      <div className="grid sm:grid-cols-3 gap-5">
        <Field label={t("currentPassword")}>
          <Input
            type="password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            dir="ltr"
            autoComplete="current-password"
          />
        </Field>
        <Field label={t("newPassword")}>
          <Input
            type="password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            dir="ltr"
            autoComplete="new-password"
          />
        </Field>
        <Field label={t("confirmPassword")}>
          <Input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            dir="ltr"
            autoComplete="new-password"
          />
        </Field>
      </div>
      <div className="flex justify-end mt-5">
        <Button
          disabled={!ready}
          loading={change.isPending}
          onClick={() => change.mutate()}
        >
          {t("changePassword")}
        </Button>
      </div>
    </Card>
  );
}
