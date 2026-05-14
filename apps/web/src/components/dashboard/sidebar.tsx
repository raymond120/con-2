"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity, Bot, ChartPie, ClipboardList, FileText, Hand, LayoutGrid, MessagesSquare, Scale, Settings, ShieldCheck, Truck, UserCog, Users,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui";
import { BrandMark } from "@/components/brand-mark";
import { useMe } from "@/hooks/use-me";

type NavItem = {
  href: string;
  labelKey: string;
  icon: any;
  hint?: "live";
};

const PRIMARY: NavItem[] = [
  { href: "/dashboard", labelKey: "overview", icon: Activity },
  { href: "/dashboard/conversations", labelKey: "conversations", icon: MessagesSquare, hint: "live" },
  { href: "/dashboard/escalations", labelKey: "escalations", icon: Hand },
  { href: "/dashboard/tickets", labelKey: "tickets", icon: ClipboardList },
  { href: "/dashboard/legal-requests", labelKey: "legalRequests", icon: Scale },
  { href: "/dashboard/customers", labelKey: "customers", icon: Users },
  { href: "/dashboard/suppliers", labelKey: "suppliers", icon: Truck },
];

const INTELLIGENCE: NavItem[] = [
  { href: "/dashboard/ai", labelKey: "aiMonitoring", icon: Bot },
  { href: "/dashboard/analytics", labelKey: "analytics", icon: ChartPie },
];

const ADMIN: NavItem[] = [
  { href: "/dashboard/operators", labelKey: "operators", icon: UserCog },
  { href: "/dashboard/services", labelKey: "services", icon: LayoutGrid },
  { href: "/dashboard/templates", labelKey: "templates", icon: FileText },
  { href: "/dashboard/audit", labelKey: "audit", icon: ShieldCheck },
  { href: "/dashboard/settings", labelKey: "settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const { me } = useMe();
  const t = useTranslations("nav");
  const tBrand = useTranslations("brand");
  const tRole = useTranslations("enums.role");

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === "/dashboard" : pathname?.startsWith(href);

  return (
    <aside className="hidden lg:flex w-[240px] xl:w-[260px] shrink-0 sticky top-0 h-screen flex-col px-4 py-6">
      <Link href="/dashboard" className="flex items-center gap-3 px-3 mb-9 group">
        <BrandMark size={40} className="transition-transform duration-300 group-hover:scale-[1.03]" />
        <div className="min-w-0">
          <div className="display text-[20px] leading-none text-foreground truncate">
            {tBrand("name")}
          </div>
          <div className="text-caption text-muted tracking-[0.16em] uppercase mt-1 truncate">
            {tBrand("footerOps")}
          </div>
        </div>
      </Link>

      <nav className="flex-1 overflow-y-auto pr-1">
        <NavGroup label={t("groupWorkspace")} items={PRIMARY} active={isActive} t={t} />
        <NavGroup label={t("groupIntelligence")} items={INTELLIGENCE} active={isActive} t={t} className="mt-7" />
        <NavGroup label={t("groupAdmin")} items={ADMIN} active={isActive} t={t} className="mt-7" />
      </nav>

      <Link
        href="/dashboard/profile"
        className="mt-6 surface-quiet p-4 hairline-soft block hover:bg-bg-soft transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <Avatar name={me?.fullName ?? "…"} size={36} src={me?.avatarUrl ?? undefined} />
          <div className="min-w-0">
            <div className="text-[13px] font-medium text-foreground truncate">
              {me?.fullName ?? "…"}
            </div>
            <div className="text-caption text-muted truncate">
              {me?.role ? tRole(me.role) : "—"} · {tBrand("footerOps")}
            </div>
          </div>
        </div>
      </Link>
    </aside>
  );
}

function NavGroup({
  label,
  items,
  active,
  className,
  t,
}: {
  label: string;
  items: NavItem[];
  active: (href: string) => boolean | undefined;
  className?: string;
  t: (key: string) => string;
}) {
  return (
    <div className={className}>
      <div className="px-3 mb-2 text-[10px] uppercase tracking-[0.18em] text-muted-2 font-medium">
        {label}
      </div>
      <ul className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const isOn = active(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "group relative flex items-center gap-3 h-10 px-3 rounded-xl transition-all duration-200",
                  isOn
                    ? "bg-primary-soft text-foreground"
                    : "text-foreground-soft hover:bg-[hsl(36_24%_94%)] hover:text-foreground",
                )}
              >
                {isOn ? (
                  <span
                    aria-hidden
                    className="absolute start-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-e-full bg-primary"
                  />
                ) : null}
                <Icon
                  size={17}
                  strokeWidth={isOn ? 2.25 : 1.75}
                  className={cn(isOn ? "text-primary" : "text-muted")}
                />
                <span className="text-[14px] font-medium truncate">{t(item.labelKey)}</span>
                {item.hint === "live" ? (
                  <span className="ms-auto inline-flex items-center gap-1 text-[10px] text-success">
                    <span className="size-1.5 rounded-full bg-success animate-pulse" />
                    {t("live")}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
