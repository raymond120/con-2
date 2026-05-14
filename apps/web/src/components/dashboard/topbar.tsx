"use client";

import { Command, Search, LogOut, User, Settings, ChevronDown } from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { Avatar, Badge, Input } from "@/components/ui";
import { NotificationsBell } from "@/components/notifications-bell";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { MobileNav } from "@/components/dashboard/mobile-nav";
import { useMe } from "@/hooks/use-me";
import Link from "next/link";
import { toast } from "sonner";

export function Topbar() {
  const t = useTranslations("topbar");
  const tRole = useTranslations("enums.role");
  const [online, setOnline] = useState(true);
  const [search, setSearch] = useState("");
  const [avatarOpen, setAvatarOpen] = useState(false);
  const avatarRef = useRef<HTMLDivElement>(null);
  const { me } = useMe();
  const router = useRouter();

  useEffect(() => {
    const a = () => setOnline(true);
    const b = () => setOnline(false);
    window.addEventListener("online", a);
    window.addEventListener("offline", b);
    return () => {
      window.removeEventListener("online", a);
      window.removeEventListener("offline", b);
    };
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        document.getElementById("topbar-search")?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (avatarRef.current && !avatarRef.current.contains(e.target as Node)) setAvatarOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  async function signOut() {
    try {
      await api.post("/auth/logout");
    } catch { /* ignore */ }
    router.replace("/login");
    toast.success(t("signedOut"));
  }

  function onSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (search.trim()) {
      router.push(`/dashboard/search?q=${encodeURIComponent(search.trim())}`);
    }
  }

  return (
    <header className="sticky top-0 z-30 px-4 sm:px-6 lg:px-8 py-3 lg:py-4 bg-bg/85 backdrop-blur-xl">
      <div className="flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
        <MobileNav />

        <form className="flex-1 min-w-0 max-w-xl" onSubmit={onSearchSubmit}>
          <Input
            id="topbar-search"
            inputSize="md"
            placeholder={t("searchPlaceholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leadingIcon={<Search size={16} strokeWidth={2} />}
            trailingIcon={
              <kbd className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] text-muted bg-bg-soft rounded-md font-medium">
                <Command size={10} /> K
              </kbd>
            }
          />
        </form>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Badge tone={online ? "success" : "danger"} dot className="hidden sm:inline-flex">
            {online ? t("live") : t("offline")}
          </Badge>

          <LocaleSwitcher />
          <NotificationsBell />

          {me ? (
            <div ref={avatarRef} className="relative">
              <button
                className="flex items-center gap-2 sm:gap-3 ps-2 sm:ps-3 ms-1 hover:opacity-80 transition-opacity"
                onClick={() => setAvatarOpen((v) => !v)}
                aria-label={t("profile")}
              >
                <Avatar name={me.fullName} size={36} src={me.avatarUrl ?? undefined} />
                <div className="hidden md:block leading-tight pe-1 min-w-0">
                  <div className="text-[13px] font-medium text-foreground truncate max-w-[140px]">
                    {me.fullName}
                  </div>
                  <div className="text-caption text-muted truncate">{tRole(me.role)}</div>
                </div>
                <ChevronDown size={14} className="text-muted hidden md:block" />
              </button>

              {avatarOpen && (
                <div className="absolute end-0 top-12 w-[200px] z-50 surface-quiet hairline-soft shadow-float overflow-hidden py-1">
                  <Link
                    href="/dashboard/profile"
                    className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] text-foreground-soft hover:bg-bg-soft"
                    onClick={() => setAvatarOpen(false)}
                  >
                    <User size={14} /> {t("profile")}
                  </Link>
                  <Link
                    href="/dashboard/settings"
                    className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] text-foreground-soft hover:bg-bg-soft"
                    onClick={() => setAvatarOpen(false)}
                  >
                    <Settings size={14} /> {t("settings")}
                  </Link>
                  <div className="h-px bg-separator mx-3 my-1" />
                  <button
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] text-danger hover:bg-danger/10"
                    onClick={signOut}
                  >
                    <LogOut size={14} /> {t("signOut")}
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
