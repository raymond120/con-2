import { Injectable, Inject } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { LLM_CLIENT, type LlmClient } from "./llm.client";
import { PromptRegistryService } from "./prompt-registry.service";
import { ConfigService } from "@nestjs/config";

export interface ContextPacket {
  systemMessage: string;
  messages: { role: "user" | "assistant"; content: string }[];
  customerSummary: string;
  ticketSummary: string | null;
  rollingSummary: string | null;
}

const RAW_TAIL = 10;
const SUMMARIZE_EVERY_N_MSGS = 12;

@Injectable()
export class MemoryService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LLM_CLIENT) private readonly llm: LlmClient,
    private readonly registry: PromptRegistryService,
    private readonly config: ConfigService,
  ) {}

  /** Build context for a service prompt call. */
  async buildContext(conversationId: string): Promise<ContextPacket> {
    const conv = await this.prisma.conversation.findUniqueOrThrow({
      where: { id: conversationId },
      include: {
        customer: true,
        tickets: {
          where: { status: { notIn: ["COMPLETED", "CANCELLED", "FAILED"] } },
          orderBy: { createdAt: "desc" },
          take: 1,
          include: { serviceType: true },
        },
      },
    });

    const recent = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "desc" },
      take: RAW_TAIL,
    });
    const ordered = recent.reverse();

    const customerSummary = this.renderCustomerCard(conv.customer);
    const activeTicket = conv.tickets[0];
    const ticketSummary = activeTicket ? this.renderTicketCard(activeTicket) : null;
    const rollingSummary = conv.aiSummary ?? null;

    const master = this.registry.master().body;

    const systemMessage = [
      master,
      "",
      "---",
      "# CUSTOMER PROFILE",
      customerSummary,
      "",
      ticketSummary ? `# ACTIVE TICKET\n${ticketSummary}\n` : "",
      rollingSummary
        ? `# CONVERSATION SUMMARY (rolling)\n${rollingSummary}\n`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const messages = ordered.map((m) => ({
      role: (m.direction === "INBOUND" ? "user" : "assistant") as "user" | "assistant",
      content: m.text ?? "[non-text message]",
    }));

    return { systemMessage, messages, customerSummary, ticketSummary, rollingSummary };
  }

  /** Decide whether a summary refresh is due, and run it. */
  async maybeRefreshSummary(conversationId: string): Promise<void> {
    const totalMessages = await this.prisma.message.count({ where: { conversationId } });
    if (totalMessages < RAW_TAIL + 2) return;
    if (totalMessages % SUMMARIZE_EVERY_N_MSGS !== 0) return;

    const all = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
    });

    const transcript = all
      .map((m) => `${m.direction === "INBOUND" ? "Customer" : m.sender}: ${m.text ?? "[media]"}`)
      .join("\n");

    const summarizer = this.registry.summarizer();
    const summarizerModel =
      this.config.get<string>("LLM_SUMMARIZER_MODEL") ??
      this.config.getOrThrow<string>("ANTHROPIC_SUMMARIZER_MODEL"); // legacy alias
    const out = await this.llm.call({
      system: summarizer.body,
      messages: [{ role: "user", content: transcript.slice(-12_000) }],
      model: summarizerModel,
      maxTokens: 600,
      temperature: 0.2,
      responseFormat: "json",
    });

    let summary = "";
    try {
      const parsed = JSON.parse(this.extractJson(out.text));
      summary = String(parsed.summary ?? "").slice(0, 2000);
    } catch {
      summary = out.text.slice(0, 2000);
    }
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { aiSummary: summary, aiSummaryUpdatedAt: new Date() },
    });
  }

  private extractJson(text: string): string {
    const first = text.indexOf("{");
    const last = text.lastIndexOf("}");
    return first >= 0 && last > first ? text.slice(first, last + 1) : text;
  }

  private renderCustomerCard(c: {
    fullName: string | null;
    preferredName: string | null;
    phoneE164: string;
    language: string;
    vipLevel: string;
    totalTickets: number;
    completedTickets: number;
    preferences: any;
    lastOrderAt: Date | null;
  }): string {
    const lines = [
      `Name: ${c.preferredName ?? c.fullName ?? "Unknown"}`,
      `Phone: ${c.phoneE164}`,
      `Language preference: ${c.language}`,
      `VIP tier: ${c.vipLevel}`,
      `Lifetime tickets: ${c.totalTickets} (${c.completedTickets} completed)`,
    ];
    if (c.lastOrderAt) lines.push(`Last order: ${c.lastOrderAt.toISOString().slice(0, 10)}`);
    if (c.preferences && Object.keys(c.preferences).length > 0) {
      lines.push(`Preferences: ${JSON.stringify(c.preferences)}`);
    }
    return lines.join("\n");
  }

  private renderTicketCard(t: any): string {
    return [
      `Reference: ${t.reference}`,
      `Service: ${t.serviceType?.code ?? "unknown"}`,
      `Status: ${t.status}`,
      `Title: ${t.title}`,
      `Extracted so far: ${JSON.stringify(t.extractedData ?? {})}`,
      `Missing: ${(t.missingFields ?? []).join(", ") || "—"}`,
    ].join("\n");
  }
}
