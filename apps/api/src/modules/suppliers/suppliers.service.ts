import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { Prisma } from "@prisma/client";

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  list(args: { tenantId: string; serviceCode?: string; q?: string }) {
    return this.prisma.supplier.findMany({
      where: {
        tenantId: args.tenantId,
        deletedAt: null,
        ...(args.serviceCode ? { serviceTypes: { some: { code: args.serviceCode } } } : {}),
        ...(args.q ? {
          OR: [
            { name: { contains: args.q, mode: "insensitive" } },
            { contactName: { contains: args.q, mode: "insensitive" } },
            { contactEmail: { contains: args.q, mode: "insensitive" } },
          ],
        } : {}),
      },
      include: { serviceTypes: { select: { id: true, code: true, nameEn: true } } },
      orderBy: [{ status: "asc" }, { rating: "desc" }, { name: "asc" }],
    });
  }

  get(id: string) {
    return this.prisma.supplier.findUniqueOrThrow({
      where: { id },
      include: {
        serviceTypes: true,
        assignments: {
          take: 50,
          orderBy: { invitedAt: "desc" },
          include: { ticket: { select: { id: true, reference: true, title: true, status: true } } },
        },
      },
    });
  }

  create(tenantId: string, data: {
    name: string;
    legalName?: string;
    contactName?: string;
    contactPhoneE164?: string;
    contactEmail?: string;
    whatsappPhoneE164?: string;
    defaultCommissionPct?: number;
    notes?: string;
    serviceTypeIds?: string[];
  }) {
    return this.prisma.supplier.create({
      data: {
        tenantId,
        name: data.name,
        legalName: data.legalName,
        contactName: data.contactName,
        contactPhoneE164: data.contactPhoneE164,
        contactEmail: data.contactEmail,
        whatsappPhoneE164: data.whatsappPhoneE164,
        defaultCommissionPct: data.defaultCommissionPct !== undefined
          ? new Prisma.Decimal(data.defaultCommissionPct)
          : undefined,
        notes: data.notes,
        serviceTypes: data.serviceTypeIds?.length
          ? { connect: data.serviceTypeIds.map((id) => ({ id })) }
          : undefined,
      },
    });
  }

  async update(tenantId: string, id: string, data: {
    name?: string;
    legalName?: string;
    contactName?: string;
    contactPhoneE164?: string;
    contactEmail?: string;
    whatsappPhoneE164?: string;
    status?: string;
    defaultCommissionPct?: number;
    notes?: string;
    serviceTypeIds?: string[];
  }) {
    const supplier = await this.prisma.supplier.findFirst({ where: { id, tenantId } });
    if (!supplier) throw new NotFoundException("Supplier not found");

    return this.prisma.supplier.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.legalName !== undefined ? { legalName: data.legalName } : {}),
        ...(data.contactName !== undefined ? { contactName: data.contactName } : {}),
        ...(data.contactPhoneE164 !== undefined ? { contactPhoneE164: data.contactPhoneE164 } : {}),
        ...(data.contactEmail !== undefined ? { contactEmail: data.contactEmail } : {}),
        ...(data.whatsappPhoneE164 !== undefined ? { whatsappPhoneE164: data.whatsappPhoneE164 } : {}),
        ...(data.status ? { status: data.status as any } : {}),
        ...(data.defaultCommissionPct !== undefined ? { defaultCommissionPct: new Prisma.Decimal(data.defaultCommissionPct) } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        ...(data.serviceTypeIds ? {
          serviceTypes: { set: data.serviceTypeIds.map((id) => ({ id })) },
        } : {}),
      },
    });
  }

  async softDelete(tenantId: string, id: string) {
    const supplier = await this.prisma.supplier.findFirst({ where: { id, tenantId } });
    if (!supplier) throw new NotFoundException("Supplier not found");
    return this.prisma.supplier.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async dispatchToTicket(args: {
    ticketId: string;
    supplierId: string;
    quotedPriceQar?: number;
    notes?: string;
  }) {
    return this.prisma.supplierAssignment.create({
      data: {
        ticketId: args.ticketId,
        supplierId: args.supplierId,
        status: "INVITED",
        quotedPriceQar: args.quotedPriceQar ? new Prisma.Decimal(args.quotedPriceQar) : null,
        notes: args.notes ?? null,
      },
    });
  }

  async confirmAssignment(assignmentId: string, finalPriceQar?: number) {
    return this.prisma.supplierAssignment.update({
      where: { id: assignmentId },
      data: {
        status: "CONFIRMED",
        confirmedAt: new Date(),
        ...(finalPriceQar !== undefined ? { finalPriceQar: new Prisma.Decimal(finalPriceQar) } : {}),
      },
    });
  }

  async cancelAssignment(assignmentId: string, notes?: string) {
    return this.prisma.supplierAssignment.update({
      where: { id: assignmentId },
      data: { status: "CANCELLED", notes: notes ?? undefined },
    });
  }
}
