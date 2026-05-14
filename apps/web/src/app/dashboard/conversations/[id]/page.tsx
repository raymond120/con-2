"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Bot,
  CheckCheck,
  Hand,
  Paperclip,
  Send,
  Sparkles,
  Tag,
  User,
  UserCheck,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { io, type Socket } from "socket.io-client";
import { useTranslations } from "next-intl";
import { api, realtimeUrl } from "@/lib/api";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  Progress,
  Textarea,
} from "@/components/ui";
import { cn, serviceTint, vipBadgeClasses } from "@/lib/utils";
import { useFormatters } from "@/hooks/use-formatters";

const STATUS_TONE: Record<string, any> = {
  ACTIVE_AI: "primary",
  PENDING_HUMAN: "warning",
  HUMAN_TAKEOVER: "success",
  RESOLVED: "neutral",
};

export default function ConversationDetailPage() {
  const t = useTranslations("conversation");
  const tActions = useTranslations("actions");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("enums.conversationStatus");
  const tStatusTk = useTranslations("enums.ticketStatusLong");
  const tVip = useTranslations("enums.vipLevel");
  const fmt = useFormatters();

  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const { data, refetch } = useQuery({
    queryKey: ["conversation", id],
    queryFn: async () => (await api.get(`/conversations/${id}`)).data,
    refetchInterval: 8_000,
  });

  useEffect(() => {
    const socket: Socket = io(`${realtimeUrl}/ops`, {
      path: "/realtime",
      transports: ["websocket"],
    });
    socket.emit("conversation:join", id);
    socket.on("message.created", () => void refetch());
    socket.on("conversation.takenover", () => void refetch());
    return () => {
      socket.emit("conversation:leave", id);
      socket.disconnect();
    };
  }, [id, refetch]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [data?.messages?.length]);

  const send = useMutation({
    mutationFn: async (text: string) =>
      api.post(`/conversations/${id}/messages`, { text }),
    onSuccess: () => {
      setDraft("");
      qc.invalidateQueries({ queryKey: ["conversation", id] });
    },
    onError: () => toast.error(t("failedToSend")),
  });
  const takeover = useMutation({
    mutationFn: async () => api.post(`/conversations/${id}/takeover`, {}),
    onSuccess: () => {
      toast.success(t("youHaveControl"));
      qc.invalidateQueries({ queryKey: ["conversation", id] });
    },
  });
  const release = useMutation({
    mutationFn: async () => api.post(`/conversations/${id}/release`, {}),
    onSuccess: () => {
      toast.success(t("returnedToAi"));
      qc.invalidateQueries({ queryKey: ["conversation", id] });
    },
  });

  if (!data) return <div className="px-8 py-10 text-muted">{tCommon("loading")}</div>;
  const customer = data.customer;
  const messages = data.messages ?? [];
  const ticket = data.tickets?.[0];

  const isHumanTakeover = data.status === "HUMAN_TAKEOVER";
  const canSend = isHumanTakeover;

  const customerName =
    customer.preferredName ?? customer.fullName ?? customer.phoneE164;

  return (
    <div className="anim-rise">
      <Link
        href="/dashboard/conversations"
        className="inline-flex items-center gap-1.5 text-caption text-muted hover:text-foreground transition-colors mb-3"
      >
        <ArrowLeft size={12} className="rtl:rotate-180" /> {t("back")}
      </Link>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_400px] gap-5 h-[calc(100vh-7rem)]">
        <Card className="flex flex-col p-0 overflow-hidden">
          <div className="px-4 sm:px-6 py-4 flex items-center justify-between gap-3 sm:gap-4 bg-[linear-gradient(180deg,#FFFCF5_0%,transparent_100%)] flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar
                name={customerName}
                size={44}
                tone={customer.vipLevel === "PLATINUM" ? "cool" : "warm"}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="text-[15px] font-medium truncate">{customerName}</div>
                  {customer.vipLevel && (
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-pill ${vipBadgeClasses(customer.vipLevel)}`}>
                      {tVip(customer.vipLevel)}
                    </span>
                  )}
                </div>
                <div className="text-caption text-muted truncate" dir="ltr">
                  {customer.phoneE164} · {customer.language}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Badge tone={STATUS_TONE[data.status] ?? "neutral"} dot>
                {tStatus(data.status)}
              </Badge>
              {isHumanTakeover ? (
                <Button
                  variant="secondary"
                  size="sm"
                  trailingIcon={null}
                  leadingIcon={<Bot size={14} />}
                  loading={release.isPending}
                  onClick={() => release.mutate()}
                >
                  {tActions("returnToAi")}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  leadingIcon={<Hand size={14} />}
                  trailingIcon={null}
                  loading={takeover.isPending}
                  onClick={() => takeover.mutate()}
                >
                  {tActions("takeOver")}
                </Button>
              )}
            </div>
          </div>
          <Divider />

          <div className="flex-1 overflow-auto px-4 sm:px-6 py-6">
            <div className="space-y-3.5">
              {messages.map((m: any) => (
                <Bubble
                  key={m.id}
                  message={m}
                  labelCustomer={t("senderCustomer")}
                  labelAi={t("senderAi")}
                  labelOperator={t("senderOperator")}
                  labelMedia={t("media")}
                  fmtRelative={fmt.relative}
                />
              ))}
              <div ref={endRef} />
            </div>
          </div>

          <div className="px-3 sm:px-4 pt-3 pb-4">
            {!canSend ? (
              <div className="mx-2 mb-3 px-4 py-2.5 rounded-2xl bg-primary-soft text-[12px] text-[#8A4F11] flex items-center gap-2">
                <Sparkles size={12} className="shrink-0" />
                <span>{t("aiHandling", { takeover: tActions("takeOver") })}</span>
              </div>
            ) : null}
            <div className="flex items-end gap-2">
              <Button variant="icon" size="icon" aria-label={t("attach")}>
                <Paperclip size={16} />
              </Button>
              <div className="flex-1 min-w-0">
                <Textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  disabled={!canSend}
                  rows={1}
                  placeholder={canSend ? t("typeReply") : t("aiComposing")}
                  className="rounded-pill px-5 py-3 max-h-32"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if (canSend && draft.trim()) send.mutate(draft.trim());
                    }
                  }}
                />
              </div>
              <Button
                variant="primary"
                size="icon"
                aria-label={t("send")}
                disabled={!canSend || !draft.trim() || send.isPending}
                onClick={() => canSend && draft.trim() && send.mutate(draft.trim())}
                trailingIcon={null}
              >
                <Send size={15} className="rtl:rotate-180" />
              </Button>
            </div>
          </div>
        </Card>

        <aside className="space-y-4 overflow-y-auto pe-1">
          {ticket && <TicketCard ticket={ticket} statusLabel={tStatusTk(ticket.status)} />}

          <Card className="p-6">
            <div className="text-caption uppercase tracking-[0.16em] text-muted mb-3">
              {t("panelCustomer")}
            </div>
            <div className="grid grid-cols-2 gap-y-4 gap-x-3 text-[13px]">
              <Field label={t("panelLifetimeTickets")} value={fmt.number(customer.totalTickets)} />
              <Field label={t("panelCompleted")} value={fmt.number(customer.completedTickets)} />
              <Field label={t("panelLastOrder")} value={fmt.relative(customer.lastOrderAt)} />
              <Field label={t("panelJoined")} value={fmt.relative(customer.firstSeenAt)} />
            </div>
          </Card>

          {data.aiSummary && (
            <Card className="p-6">
              <div className="text-caption uppercase tracking-[0.16em] text-muted mb-2 flex items-center gap-1.5">
                <Bot size={12} /> {t("panelRollingSummary")}
              </div>
              <p className="text-[13px] leading-relaxed text-foreground-soft">
                {data.aiSummary}
              </p>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}

function Bubble({
  message,
  labelCustomer,
  labelAi,
  labelOperator,
  labelMedia,
  fmtRelative,
}: {
  message: any;
  labelCustomer: string;
  labelAi: string;
  labelOperator: string;
  labelMedia: string;
  fmtRelative: (d: string | Date | null | undefined) => string;
}) {
  const isInbound = message.direction === "INBOUND";
  const isAi = message.sender === "AI";
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("flex gap-2.5", isInbound ? "justify-start" : "justify-end")}
    >
      {isInbound ? (
        <div className="size-7 mt-1 rounded-full bg-[#EFEAE2] text-[#6B6357] flex items-center justify-center shrink-0">
          <User size={13} />
        </div>
      ) : null}
      <div
        className={cn(
          "max-w-[78%] px-4 py-2.5 text-[14px] leading-relaxed",
          isInbound
            ? "bg-surface text-foreground rounded-3xl rounded-tl-md shadow-xs hairline"
            : isAi
            ? "rounded-3xl rounded-tr-md text-foreground bg-[linear-gradient(135deg,#FFF1DD_0%,#FFE7C8_100%)] shadow-xs"
            : "rounded-3xl rounded-tr-md text-white bg-foreground shadow-md",
        )}
      >
        <div
          className={cn(
            "text-[10px] uppercase tracking-[0.14em] mb-1 flex items-center gap-1.5",
            isInbound ? "text-muted" : isAi ? "text-[#8A4F11]" : "text-white/70",
          )}
        >
          {isInbound ? (
            labelCustomer
          ) : isAi ? (
            <>
              <Bot size={10} /> {labelAi}
            </>
          ) : (
            <>
              <UserCheck size={10} /> {labelOperator}
            </>
          )}
          <span className="ms-1 num opacity-80">{fmtRelative(message.createdAt)}</span>
          {!isInbound && (
            <CheckCheck size={11} className={cn("ms-auto", isAi ? "text-[#8A4F11]" : "text-white/60")} />
          )}
        </div>
        <div className="whitespace-pre-wrap">{message.text ?? labelMedia}</div>
      </div>
      {!isInbound ? (
        <div
          className={cn(
            "size-7 mt-1 rounded-full flex items-center justify-center shrink-0",
            isAi ? "grad-peach text-white" : "bg-foreground text-white",
          )}
        >
          {isAi ? <Bot size={13} /> : <UserCheck size={13} />}
        </div>
      ) : null}
    </motion.div>
  );
}

function TicketCard({ ticket, statusLabel }: { ticket: any; statusLabel: string }) {
  const t = useTranslations("conversation");
  const tTicket = useTranslations("ticket");
  const tint = serviceTint(ticket.serviceType?.code);
  return (
    <Card className="p-6">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="text-caption uppercase tracking-[0.16em] text-muted">
          {t("panelActiveTicket")}
        </div>
        <Badge tone="primary">{statusLabel}</Badge>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <span
          className="size-9 rounded-xl flex items-center justify-center text-[12px] font-medium ring-1 ring-inset shrink-0"
          style={{ background: tint.bg, color: tint.fg, borderColor: tint.ring }}
        >
          <Tag size={14} />
        </span>
        <div className="min-w-0">
          <div className="text-[15px] font-medium truncate">{ticket.title}</div>
          <div className="text-caption text-muted truncate">
            {ticket.reference} · {ticket.serviceType?.nameEn}
          </div>
        </div>
      </div>

      {ticket.aiConfidence != null && (
        <div className="mt-5">
          <div className="flex items-baseline justify-between text-caption mb-1.5">
            <span className="text-muted">{tTicket("aiConfidence")}</span>
            <span className="num text-foreground">
              {Math.round(Number(ticket.aiConfidence) * 100)}%
            </span>
          </div>
          <Progress value={Math.round(Number(ticket.aiConfidence) * 100)} />
        </div>
      )}

      {ticket.aiNote && (
        <div className="mt-5 text-[12px] leading-relaxed text-foreground-soft bg-bg-soft rounded-2xl px-4 py-3">
          <div className="text-caption uppercase tracking-[0.14em] text-muted mb-1 flex items-center gap-1.5">
            <Bot size={11} /> {tTicket("aiInternalNote")}
          </div>
          {ticket.aiNote}
        </div>
      )}

      <div className="mt-5">
        <div className="text-caption uppercase tracking-[0.14em] text-muted mb-2">
          {tTicket("extractedData")}
        </div>
        <pre className="font-mono text-[11px] leading-relaxed bg-bg-soft text-foreground-soft rounded-2xl px-4 py-3 max-h-56 overflow-auto whitespace-pre-wrap" dir="ltr">
          {JSON.stringify(ticket.extractedData ?? {}, null, 2)}
        </pre>
      </div>

      {(ticket.missingFields ?? []).length > 0 && (
        <div className="mt-4">
          <div className="text-caption uppercase tracking-[0.14em] text-muted mb-2">
            {tTicket("missing")}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ticket.missingFields.map((f: string) => (
              <Badge key={f} tone="warning" size="sm">{f}</Badge>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-caption uppercase tracking-[0.14em] text-muted mb-1">{label}</div>
      <div className="text-[14px] num text-foreground">{value ?? "—"}</div>
    </div>
  );
}
