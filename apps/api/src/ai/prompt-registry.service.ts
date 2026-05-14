import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { builtInPrompts } from "@conserige/ai-prompts";

export interface ResolvedPrompt {
  code: string;
  version: string;
  body: string;
}

/**
 * Source of truth for which prompt body to use for a given code at runtime.
 * The DB row marked `active=true` wins. If none exists, we fall back to the
 * built-in compiled prompt shipped with the codebase.
 */
@Injectable()
export class PromptRegistryService implements OnModuleInit {
  private readonly log = new Logger(PromptRegistryService.name);
  private cache = new Map<string, ResolvedPrompt>();

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.refresh();
  }

  async refresh() {
    this.cache.clear();
    // Built-ins loaded from package.
    for (const p of builtInPrompts()) {
      this.cache.set(p.code, { code: p.code, version: p.version, body: p.body });
    }
    // DB overrides — only `active=true` rows.
    const rows = await this.prisma.aiPromptVersion.findMany({ where: { active: true } });
    for (const r of rows) {
      this.cache.set(r.code, { code: r.code, version: r.version, body: r.body });
    }
    this.log.log(`Prompt registry loaded: ${this.cache.size} entries`);
  }

  get(code: string): ResolvedPrompt {
    const found = this.cache.get(code);
    if (!found) {
      throw new Error(`Prompt not found in registry: ${code}`);
    }
    return found;
  }

  master() {
    return this.get("master");
  }

  router() {
    return this.get("router");
  }

  summarizer() {
    return this.get("summarizer");
  }

  service(code: string) {
    return this.get(`service.${code}`);
  }
}
