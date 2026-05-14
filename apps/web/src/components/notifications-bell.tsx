"use client";

import { useState, useEffect, useRef } from "react";
import { Bell, CheckCheck, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";
import { useFormatters } from "@/hooks/use-formatters";
import Link from "next/link";

interface Notification {
  id: string;
  kind: string;
  title: string;
  body?: string;
  link?: string;
  readAt: string | null;
  createdAt: string;
}

export function NotificationsBell() {
  const t = useTranslations("topbar");
  const fmt = useFormatters();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();

  const { data: notifications = [] } = useQuery<Notification[]>({
    queryKey: ["notifications"],
    queryFn: async () => (await api.get("/notifications")).data,
    refetchInterval: 30_000,
  });

  const unread = notifications.filter((n) => !n.readAt).length;

  const markRead = useMutation({
    mutationFn: (id: string) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const markAll = useMutation({
    mutationFn: () => api.post("/notifications/read-all"),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <Button
        variant="icon"
        size="icon-sm"
        aria-label={t("notifications")}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="relative inline-flex">
          <Bell size={16} strokeWidth={1.75} />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-primary ring-2 ring-bg" />
          )}
        </span>
      </Button>

      {open && (
        <div className="absolute end-0 top-10 w-[min(360px,calc(100vw-2rem))] z-50 surface-quiet hairline-soft shadow-float overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-separator">
            <span className="text-[14px] font-semibold text-foreground">
              {t("notifications")} {unread > 0 && <span className="text-primary">({unread})</span>}
            </span>
            {unread > 0 && (
              <button
                className="text-caption text-primary hover:underline flex items-center gap-1"
                onClick={() => markAll.mutate()}
              >
                <CheckCheck size={12} /> {t("markAllRead")}
              </button>
            )}
          </div>
          <div className="overflow-y-auto max-h-[400px] divide-y divide-separator">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-muted text-body">
                {t("noNotifications")}
              </div>
            ) : (
              notifications.slice(0, 20).map((n) => (
                <div
                  key={n.id}
                  className={cn(
                    "px-4 py-3 flex gap-3 hover:bg-bg-soft transition-colors",
                    !n.readAt && "bg-primary/5",
                  )}
                >
                  <div className="flex-1 min-w-0">
                    {n.link ? (
                      <Link
                        href={n.link}
                        className="text-[13px] font-medium text-foreground hover:underline"
                        onClick={() => { markRead.mutate(n.id); setOpen(false); }}
                      >
                        {n.title}
                      </Link>
                    ) : (
                      <div className="text-[13px] font-medium text-foreground">{n.title}</div>
                    )}
                    {n.body && <div className="text-caption text-muted mt-0.5 line-clamp-2">{n.body}</div>}
                    <div className="text-[11px] text-muted-2 mt-1">
                      {fmt.relative(n.createdAt)}
                    </div>
                  </div>
                  {!n.readAt && (
                    <button
                      className="shrink-0 text-muted hover:text-foreground mt-0.5"
                      onClick={() => markRead.mutate(n.id)}
                      title={t("markAsRead")}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
