import { Controller, Get, Inject } from "@nestjs/common";
import { HealthCheck, HealthCheckService } from "@nestjs/terminus";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";
import { REDIS_CLIENT } from "../common/redis.provider";
import type { Redis } from "ioredis";
import { S3Service } from "../common/s3.service";

type CheckStatus = "up" | "down" | "skipped";

@Controller("/health")
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly s3: S3Service,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  @Get("live")
  live() {
    return { status: "ok" };
  }

  @Get("ready")
  @HealthCheck()
  ready() {
    return this.health.check([
      async () => {
        try {
          await this.prisma.$queryRaw`SELECT 1`;
          return { db: { status: "up" } };
        } catch (err) {
          return { db: { status: "down", message: (err as Error).message } };
        }
      },
      async () => {
        try {
          const pong = await this.redis.ping();
          return { redis: { status: pong === "PONG" ? "up" : "down" } };
        } catch (err) {
          return { redis: { status: "down", message: (err as Error).message } };
        }
      },
    ]);
  }

  /**
   * Extended dependency matrix for ops / staging (does not replace Kubernetes
   * probes — use `/health/live` + `/health/ready` for that).
   */
  @Get("deep")
  async deep() {
    const checks: Record<string, { status: CheckStatus; detail?: string }> = {};

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      checks.database = { status: "up" };
    } catch (err) {
      checks.database = { status: "down", detail: (err as Error).message };
    }

    try {
      const pong = await this.redis.ping();
      checks.redis = { status: pong === "PONG" ? "up" : "down", detail: pong };
    } catch (err) {
      checks.redis = { status: "down", detail: (err as Error).message };
    }

    const minio = await this.s3.bucketReachable();
    checks.minio = minio.ok
      ? { status: "up" }
      : { status: "down", detail: minio.message };

    const waProvider = (this.config.get<string>("WHATSAPP_PROVIDER") ?? "mock").toLowerCase();
    if (waProvider === "waha") {
      const base = (this.config.get<string>("WAHA_BASE_URL") ?? "http://localhost:3030").replace(
        /\/+$/,
        "",
      );
      const apiKey = this.config.get<string>("WAHA_API_KEY");
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 3_000);
        const res = await fetch(`${base}/api/sessions`, {
          signal: ctrl.signal,
          headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
        });
        clearTimeout(t);
        checks.waha = { status: res.ok ? "up" : "down", detail: `HTTP ${res.status}` };
      } catch (err) {
        checks.waha = { status: "down", detail: (err as Error).message };
      }
    } else {
      checks.waha = { status: "skipped", detail: `provider=${waProvider}` };
    }

    const llmProvider = (this.config.get<string>("LLM_PROVIDER") ?? "openrouter").toLowerCase();
    if (llmProvider === "ollama" || llmProvider === "hybrid") {
      const base = (this.config.get<string>("OLLAMA_BASE_URL") ?? "http://localhost:11434").replace(
        /\/+$/,
        "",
      );
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 3_000);
        const res = await fetch(`${base}/api/tags`, { signal: ctrl.signal });
        clearTimeout(t);
        checks.ollama = { status: res.ok ? "up" : "down", detail: `HTTP ${res.status}` };
      } catch (err) {
        checks.ollama = { status: "down", detail: (err as Error).message };
      }
    } else {
      checks.ollama = { status: "skipped", detail: `LLM_PROVIDER=${llmProvider}` };
    }

    if (llmProvider === "openrouter" || llmProvider === "hybrid" || llmProvider === "mock") {
      const key = this.config.get<string>("OPENROUTER_API_KEY");
      if (!key && llmProvider !== "mock") {
        checks.openrouter = { status: "skipped", detail: "no OPENROUTER_API_KEY" };
      } else {
        try {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 4_000);
          const res = await fetch("https://openrouter.ai/api/v1/models", {
            signal: ctrl.signal,
            headers: key
              ? { Authorization: `Bearer ${key}` }
              : {},
          });
          clearTimeout(t);
          checks.openrouter = { status: res.ok ? "up" : "down", detail: `HTTP ${res.status}` };
        } catch (err) {
          checks.openrouter = { status: "down", detail: (err as Error).message };
        }
      }
    } else {
      checks.openrouter = { status: "skipped" };
    }

    const criticalDown =
      checks.database?.status === "down" ||
      checks.redis?.status === "down" ||
      checks.minio?.status === "down";

    return {
      status: criticalDown ? "degraded" : "ok",
      checks,
      at: new Date().toISOString(),
    };
  }
}
