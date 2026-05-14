"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Bell, Building2, KeyRound, Languages, Palette, Shield, Sparkles, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { Badge, Button, Card, Input, PageHeader } from "@/components/ui";
import { serviceTint } from "@/lib/utils";
import { toast } from "sonner";
import { useMe } from "@/hooks/use-me";
import { useFormatters } from "@/hooks/use-formatters";

export default function SettingsPage() {
  const t = useTranslations("settings");
  const tActions = useTranslations("actions");
  const fmt = useFormatters();
  const { me, refetch: refetchMe } = useMe();
  const qc = useQueryClient();
  const [activeSection, setActiveSection] = useState<string | null>(null);

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => (await api.get("/settings")).data,
  });

  const { data: services } = useQuery({
    queryKey: ["service-types"],
    queryFn: async () => (await api.get("/service-types")).data,
  });

  const patchSettings = useMutation({
    mutationFn: (data: any) => api.patch("/settings", data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["settings"] }); toast.success(t("savedToast")); },
    onError: () => toast.error(t("saveFailed")),
  });

  const patchMe = useMutation({
    mutationFn: (data: any) => api.patch("/operators/me", data),
    onSuccess: () => { refetchMe(); toast.success(t("profileUpdated")); },
    onError: () => toast.error(t("profileUpdateFailed")),
  });

  const SECTIONS = [
    { key: "workspace", icon: Building2, labelKey: "workspace", descKey: "workspaceDesc" },
    { key: "integrations", icon: KeyRound, labelKey: "integrations", descKey: "integrationsDesc" },
    { key: "security", icon: Shield, labelKey: "security", descKey: "securityDesc" },
    { key: "notifications", icon: Bell, labelKey: "notifications", descKey: "notificationsDesc" },
    { key: "localization", icon: Languages, labelKey: "localization", descKey: "localizationDesc" },
    { key: "theme", icon: Palette, labelKey: "theme", descKey: "themeDesc" },
  ] as const;

  return (
    <div className="max-w-[1280px] mx-auto anim-rise">
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />

      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3 mb-7">
        {SECTIONS.map((s) => (
          <button
            key={s.key}
            className={`surface p-5 text-start hover:shadow-md hover:-translate-y-px transition-all ${activeSection === s.key ? "ring-2 ring-primary" : ""}`}
            onClick={() => setActiveSection(activeSection === s.key ? null : s.key)}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="size-10 rounded-2xl grad-peach-soft flex items-center justify-center text-[#8A4F11]">
                <s.icon size={16} />
              </div>
              <Badge tone={activeSection === s.key ? "primary" : "neutral"} size="sm">
                {activeSection === s.key ? t("open") : t("manage")}
              </Badge>
            </div>
            <div className="mt-4 text-[15px] font-medium">{t(s.labelKey)}</div>
            <div className="text-caption text-muted mt-1">{t(s.descKey)}</div>
          </button>
        ))}
      </div>

      {activeSection === "workspace" && (
        <WorkspaceForm settings={settings} onSave={patchSettings.mutate} saving={patchSettings.isPending} />
      )}

      {activeSection === "security" && (
        <SecuritySection me={me} onSaveProfile={patchMe.mutate} saving={patchMe.isPending} />
      )}

      {activeSection && !["workspace", "security"].includes(activeSection) && (
        <Card className="p-6 lg:p-7 mb-7">
          <div className="text-body text-muted">{t("sectionPlaceholder")}</div>
        </Card>
      )}

      <Card className="p-6 lg:p-7">
        <div className="flex items-end justify-between mb-5 gap-3 flex-wrap">
          <div>
            <div className="text-caption uppercase tracking-[0.16em] text-muted flex items-center gap-1.5">
              <Sparkles size={12} className="text-primary" /> {t("serviceCatalogEyebrow")}
            </div>
            <div className="display text-h2 mt-1">{t("serviceCatalogTitle", { n: (services ?? []).length })}</div>
            <p className="text-caption text-muted mt-1">{t("serviceCatalogNote")}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
          {(services ?? []).map((svc: any) => {
            const tint = serviceTint(svc.code);
            return (
              <div
                key={svc.id}
                className="p-3 surface-quiet hairline-soft flex flex-col gap-1.5"
                style={{ background: tint.bg }}
              >
                <Badge size="sm" style={{ background: tint.bg, color: tint.fg }}>
                  {t("wave", { n: svc.launchWave })}
                </Badge>
                <div className="text-[13px] font-medium leading-snug">{svc.nameEn}</div>
                <div className="text-[11px] font-mono text-muted-2 truncate">{svc.code}</div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function WorkspaceForm({ settings, onSave, saving }: { settings: any; onSave: (d: any) => void; saving: boolean }) {
  const t = useTranslations("settings");
  const tActions = useTranslations("actions");
  const [name, setName] = useState(settings?.name ?? "");
  const [brandName, setBrandName] = useState(settings?.brandName ?? "");

  return (
    <Card className="p-6 lg:p-7 mb-7">
      <h3 className="text-h3 display mb-5">{t("workspaceFormTitle")}</h3>
      <div className="space-y-4 max-w-lg">
        <div>
          <label className="text-caption text-muted block mb-1.5">{t("tenantName")}</label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("tenantNamePlaceholder")} />
        </div>
        <div>
          <label className="text-caption text-muted block mb-1.5">{t("brandName")}</label>
          <Input value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder={t("brandNamePlaceholder")} />
        </div>
        <Button loading={saving} onClick={() => onSave({ name, brandName })}>
          {tActions("save")}
        </Button>
      </div>
    </Card>
  );
}

function SecuritySection({ me, onSaveProfile, saving }: { me: any; onSaveProfile: (d: any) => void; saving: boolean }) {
  const t = useTranslations("settings");
  const tActions = useTranslations("actions");
  const [fullName, setFullName] = useState(me?.fullName ?? "");
  const [phoneE164, setPhoneE164] = useState(me?.phoneE164 ?? "");
  const [showInvite, setShowInvite] = useState(false);

  return (
    <Card className="p-6 lg:p-7 mb-7">
      <h3 className="text-h3 display mb-5">{t("securityTitle")}</h3>
      <div className="space-y-4 max-w-lg">
        <div>
          <label className="text-caption text-muted block mb-1.5">{t("fullName")}</label>
          <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </div>
        <div>
          <label className="text-caption text-muted block mb-1.5">{t("whatsappPhoneLabel")}</label>
          <Input
            value={phoneE164}
            onChange={(e) => setPhoneE164(e.target.value)}
            placeholder={t("phonePlaceholder")}
            dir="ltr"
          />
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <Button loading={saving} onClick={() => onSaveProfile({ fullName, phoneE164: phoneE164 || null })}>
            {tActions("saveProfile")}
          </Button>
          <a href="/setup-2fa" className="text-caption text-primary hover:underline">
            {me?.twoFaEnabled ? t("manage2fa") : t("enable2fa")}
          </a>
        </div>
        <div className="mt-6 pt-6 border-t border-separator">
          <div className="text-caption text-muted mb-2">{t("activeSessions")}</div>
          <a href="/dashboard/settings/sessions" className="text-caption text-primary hover:underline">
            {t("manageSessions")}
          </a>
        </div>
        <div className="mt-6 pt-6 border-t border-separator">
          <div className="flex items-center justify-between mb-3 gap-3 flex-wrap">
            <div className="text-caption text-muted">{t("inviteOperator")}</div>
            <Button size="sm" onClick={() => setShowInvite((v) => !v)}>
              <UserPlus size={14} className="me-1.5" />
              {showInvite ? tActions("cancel") : t("invite")}
            </Button>
          </div>
          {showInvite && <InviteOperatorForm onClose={() => setShowInvite(false)} />}
        </div>
      </div>
    </Card>
  );
}

function InviteOperatorForm({ onClose }: { onClose: () => void }) {
  const t = useTranslations("settings");
  const tRole = useTranslations("enums.role");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"OPERATOR" | "MANAGER" | "ADMIN">("OPERATOR");

  const invite = useMutation({
    mutationFn: (data: { email: string; phoneE164?: string; role: string }) =>
      api.post("/auth/invite", data),
    onSuccess: () => {
      toast.success(t("inviteSent"));
      onClose();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? t("inviteFailed"));
    },
  });

  return (
    <div className="space-y-3 p-4 surface-quiet hairline-soft rounded-xl">
      <div>
        <label className="text-caption text-muted block mb-1">{t("inviteEmail")}</label>
        <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("inviteEmailPlaceholder")} dir="ltr" />
      </div>
      <div>
        <label className="text-caption text-muted block mb-1">{t("inviteWhatsappLabel")}</label>
        <Input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder={t("phonePlaceholder")}
          dir="ltr"
        />
      </div>
      <div>
        <label className="text-caption text-muted block mb-1">{t("inviteRole")}</label>
        <select
          className="h-9 w-full rounded-lg border border-separator bg-surface px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          value={role}
          onChange={(e) => setRole(e.target.value as any)}
        >
          <option value="OPERATOR">{tRole("OPERATOR")}</option>
          <option value="MANAGER">{tRole("MANAGER")}</option>
          <option value="ADMIN">{tRole("ADMIN")}</option>
        </select>
      </div>
      <Button
        loading={invite.isPending}
        onClick={() =>
          invite.mutate({
            email,
            ...(phone ? { phoneE164: phone } : {}),
            role,
          })
        }
      >
        {t("inviteSend")}
      </Button>
    </div>
  );
}
