import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class TemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  list(tenantId: string) {
    return this.prisma.messageTemplate.findMany({
      where: { tenantId },
      orderBy: { code: "asc" },
    });
  }

  get(tenantId: string, id: string) {
    return this.prisma.messageTemplate.findFirstOrThrow({
      where: { tenantId, id },
    });
  }

  create(tenantId: string, data: {
    code: string;
    nameEn: string;
    nameAr: string;
    bodyEn: string;
    bodyAr: string;
    variables?: string[];
  }) {
    return this.prisma.messageTemplate.create({
      data: { tenantId, ...data },
    });
  }

  update(tenantId: string, id: string, data: Partial<{
    nameEn: string;
    nameAr: string;
    bodyEn: string;
    bodyAr: string;
    variables: string[];
    active: boolean;
  }>) {
    return this.prisma.messageTemplate.updateMany({
      where: { tenantId, id },
      data,
    });
  }

  delete(tenantId: string, id: string) {
    return this.prisma.messageTemplate.deleteMany({
      where: { tenantId, id },
    });
  }

  render(template: { bodyEn: string; bodyAr: string }, variables: Record<string, string>, lang: "en" | "ar" = "en") {
    const body = lang === "ar" ? template.bodyAr : template.bodyEn;
    return body.replace(/\{\{(\w+)\}\}/g, (_, key: string) => variables[key] ?? `{{${key}}}`);
  }

  async renderById(tenantId: string, id: string, variables: Record<string, string>, lang: "en" | "ar" = "en") {
    const tpl = await this.prisma.messageTemplate.findFirstOrThrow({ where: { tenantId, id } });
    return {
      en: this.render(tpl, variables, "en"),
      ar: this.render(tpl, variables, "ar"),
    };
  }
}
