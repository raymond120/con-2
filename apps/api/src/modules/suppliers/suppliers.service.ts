import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { Prisma, SupplierStatus } from "@prisma/client";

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

  async get(id: string, tenantId: string) {
    const supplier = await this.prisma.supplier.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        serviceTypes: true,
        assignments: {
          take: 50,
          orderBy: { invitedAt: "desc" },
          include: { ticket: { select: { id: true, reference: true, title: true, status: true } } },
        },
      },
    });
    if (!supplier) throw new NotFoundException("Supplier not found");
    return supplier;
  }

  async create(tenantId: string, data: {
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
    await this.ensureServiceTypesBelongToTenant(tenantId, data.serviceTypeIds);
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
    status?: SupplierStatus;
    defaultCommissionPct?: number;
    notes?: string;
    serviceTypeIds?: string[];
  }) {
    const supplier = await this.prisma.supplier.findFirst({ where: { id, tenantId } });
    if (!supplier) throw new NotFoundException("Supplier not found");
    await this.ensureServiceTypesBelongToTenant(tenantId, data.serviceTypeIds);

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
    tenantId: string;
    ticketId: string;
    supplierId: string;
    quotedPriceQar?: number;
    notes?: string;
  }) {
    const [ticket, supplier] = await Promise.all([
      this.prisma.ticket.findFirst({ where: { id: args.ticketId, tenantId: args.tenantId }, select: { id: true } }),
      this.prisma.supplier.findFirst({ where: { id: args.supplierId, tenantId: args.tenantId, deletedAt: null }, select: { id: true } }),
    ]);
    if (!ticket) throw new NotFoundException("Ticket not found");
    if (!supplier) throw new NotFoundException("Supplier not found");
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

  async confirmAssignment(tenantId: string, assignmentId: string, finalPriceQar?: number) {
    const assignment = await this.prisma.supplierAssignment.findFirst({
      where: { id: assignmentId, ticket: { tenantId } },
      select: { id: true },
    });
    if (!assignment) throw new NotFoundException("Assignment not found");
    return this.prisma.supplierAssignment.update({
      where: { id: assignmentId },
      data: {
        status: "CONFIRMED",
        confirmedAt: new Date(),
        ...(finalPriceQar !== undefined ? { finalPriceQar: new Prisma.Decimal(finalPriceQar) } : {}),
      },
    });
  }

  async cancelAssignment(tenantId: string, assignmentId: string, notes?: string) {
    const assignment = await this.prisma.supplierAssignment.findFirst({
      where: { id: assignmentId, ticket: { tenantId } },
      select: { id: true },
    });
    if (!assignment) throw new NotFoundException("Assignment not found");
    return this.prisma.supplierAssignment.update({
      where: { id: assignmentId },
      data: { status: "CANCELLED", notes: notes ?? undefined },
    });
  }

  private async ensureServiceTypesBelongToTenant(tenantId: string, ids?: string[]) {
    if (!ids?.length) return;
    const count = await this.prisma.serviceType.count({ where: { tenantId, id: { in: ids } } });
    if (count !== new Set(ids).size) throw new NotFoundException("Service type not found");
  }
}
