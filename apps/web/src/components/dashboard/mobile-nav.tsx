"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity, Bot, ChartPie, ClipboardList, MessagesSquare, Menu, Settings, ShieldCheck, Truck, Users, X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/brand-mark";

const ITEMS = [
  { href: "/dashboard", labelKey: "overview", icon: Activity },
  { href: "/dashboard/conversations", labelKey: "conversations", icon: MessagesSquare },
  { href: "/dashboard/tickets", labelKey: "tickets", icon: ClipboardList },
  { href: "/dashboard/customers", labelKey: "customers", icon: Users },
  { href: "/dashboard/suppliers", labelKey: "suppliers", icon: Truck },
  { href: "/dashboard/ai", labelKey: "aiMonitoring", icon: Bot },
  { href: "/dashboard/analytics", labelKey: "analytics", icon: ChartPie },
  { href: "/dashboard/audit", labelKey: "audit", icon: ShieldCheck },
  { href: "/dashboard/settings", labelKey: "settings", icon: Settings },
];

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const t = useTranslations("nav");
  const tBrand = useTranslations("brand");

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === "/dashboard" : pathname?.startsWith(href);

  return (
    <>
      <button
        type="button"
        className="lg:hidden inline-flex items-center justify-center size-10 rounded-xl hover:bg-bg-soft transition-colors shrink-0"
        onClick={() => setOpen(true)}
        aria-label="Open navigation"
      >
        <Menu size={18} strokeWidth={1.75} />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <button
            aria-label="Close navigation"
            className="absolute inset-0 bg-foreground/30 backdrop-blur-sm animate-in fade-in"
            onClick={() => setOpen(false)}
          />
          <aside
            className="absolute inset-y-0 start-0 w-[280px] max-w-[85vw] bg-bg shadow-xl flex flex-col px-4 py-6 animate-in slide-in-from-start duration-200"
          >
            <div className="flex items-center justify-between mb-7">
              <Link href="/dashboard" className="flex items-center gap-3 min-w-0" onClick={() => setOpen(false)}>
                <BrandMark size={36} />
                <div className="min-w-0">
                  <div className="display text-[18px] leading-none truncate">{tBrand("name")}</div>
                  <div className="text-caption text-muted tracking-[0.16em] uppercase mt-1 truncate">
                    {tBrand("footerOps")}
                  </div>
                </div>
              </Link>
              <button
                className="inline-flex items-center justify-center size-9 rounded-xl hover:bg-bg-soft transition-colors shrink-0"
                onClick={() => setOpen(false)}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto">
              <ul className="space-y-0.5">
                {ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isOn = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={cn(
                          "flex items-center gap-3 h-11 px-3 rounded-xl transition-colors",
                          isOn
                            ? "bg-primary-soft text-foreground"
                            : "text-foreground-soft hover:bg-bg-soft",
                        )}
                      >
                        <Icon
                          size={18}
                          strokeWidth={isOn ? 2.25 : 1.75}
                          className={cn(isOn ? "text-primary" : "text-muted")}
                        />
                        <span className="text-[14px] font-medium">{t(item.labelKey)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>
        </div>
      )}
    </>
  );
}
