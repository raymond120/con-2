/**
 * Realistic demo seed for Qatar Concierge.
 * Run with: pnpm --filter @conserige/api prisma:seed
 *
 * Resets nothing — uses upserts so it's safe to run repeatedly.
 */
import { PrismaClient } from "@prisma/client";
import * as bcrypt from "bcryptjs";
import { SERVICE_CATALOG, DEFAULT_TENANT_SLUG } from "@conserige/shared";
import { builtInPrompts } from "@conserige/ai-prompts";

const prisma = new PrismaClient();

async function main() {
  // ── Tenant ─────────────────────────────────────────────────────────
  // We use the slug as the id so `TENANT_ID=qa-doha` env matches FKs directly.
  const tenant = await prisma.tenant.upsert({
    where: { slug: DEFAULT_TENANT_SLUG },
    update: {},
    create: {
      id: DEFAULT_TENANT_SLUG,
      slug: DEFAULT_TENANT_SLUG,
      name: "Qatar Concierge",
      brandName: "كونسيرج قطر",
      brandLocale: "ar",
      config: {
        primaryColor: "#0EA5A4",
        currency: "QAR",
        country: "Qatar",
        timezone: "Asia/Qatar",
      },
    },
  });

  // ── Service types ──────────────────────────────────────────────────
  for (const svc of SERVICE_CATALOG) {
    await prisma.serviceType.upsert({
      where: { tenantId_code: { tenantId: tenant.id, code: svc.code } },
      update: {
        nameAr: svc.nameAr,
        nameEn: svc.nameEn,
        category: svc.category,
        icon: svc.icon,
        color: svc.color,
        active: svc.launchWave === 1, // wave 1 active by default
        launchWave: svc.launchWave,
        defaultSlaMinutes: svc.defaultSlaMinutes,
        vipBoostMinutes: svc.vipBoostMinutes,
      },
      create: {
        tenantId: tenant.id,
        code: svc.code,
        nameAr: svc.nameAr,
        nameEn: svc.nameEn,
        category: svc.category,
        icon: svc.icon,
        color: svc.color,
        active: svc.launchWave === 1,
        launchWave: svc.launchWave,
        defaultSlaMinutes: svc.defaultSlaMinutes,
        vipBoostMinutes: svc.vipBoostMinutes,
        pricingRules: {
          client_fee_qar: 0,
          supplier_commission_pct: 15,
          margin_target_pct: 30,
        },
        fieldSchema: {},
      },
    });
  }

  // ── Operators ──────────────────────────────────────────────────────
  const operators = [
    { email: "admin@conserige.qa", fullName: "Ahmed Al-Mansoori", role: "ADMIN" as const },
    { email: "sara.manager@conserige.qa", fullName: "Sara Al-Thani", role: "MANAGER" as const },
    { email: "khalid.ops@conserige.qa", fullName: "Khalid Al-Kuwari", role: "OPERATOR" as const },
    { email: "mariam.ops@conserige.qa", fullName: "Mariam Al-Marri", role: "OPERATOR" as const },
    { email: "noor.ops@conserige.qa", fullName: "Noor Al-Sulaiti", role: "OPERATOR" as const },
    {
      email: "youssef.suppliers@conserige.qa",
      fullName: "Youssef Hassan",
      role: "SUPPLIER_COORDINATOR" as const,
    },
  ];

  const passwordHash = await bcrypt.hash("Admin@2026!", 12);
  for (const op of operators) {
    await prisma.operator.upsert({
      where: { tenantId_email: { tenantId: tenant.id, email: op.email } },
      update: { fullName: op.fullName, role: op.role, status: "ACTIVE" },
      create: {
        tenantId: tenant.id,
        email: op.email,
        passwordHash,
        fullName: op.fullName,
        role: op.role,
        status: "ACTIVE",
        language: "en",
      },
    });
  }

  // ── Suppliers ──────────────────────────────────────────────────────
  const suppliers = [
    { name: "Carz Rental Qatar", category: "luxury_car_rental", phone: "+97444123100", commission: 12 },
    { name: "Avis Premium Qatar", category: "luxury_car_rental", phone: "+97444123101", commission: 10 },
    { name: "Sixt Luxury Cars", category: "luxury_car_rental", phone: "+97444123102", commission: 12 },
    { name: "Al Maha Services", category: "airport_vip", phone: "+97440106666", commission: 15, customerVisible: true },
    { name: "Qatar Executive Limousine", category: "chauffeur", phone: "+97444123200", commission: 20 },
    { name: "Lusail Yacht Club", category: "yacht_charter", phone: "+97444123300", commission: 12 },
    { name: "Pearl Marina Yachts", category: "yacht_charter", phone: "+97444123301", commission: 14 },
    { name: "Qatar Executive (Private Jet)", category: "private_jet", phone: "+97444123400", commission: 6 },
    { name: "VistaJet Middle East", category: "private_jet", phone: "+97444123401", commission: 5 },
    { name: "Anantara Spa Outcall", category: "home_spa", phone: "+97444123500", commission: 18 },
    { name: "Six Senses Wellness", category: "home_spa", phone: "+97444123501", commission: 18 },
    { name: "Glow Beauty Doha", category: "home_beauty", phone: "+97444123600", commission: 22 },
    { name: "Bridal Studio Pearl", category: "home_beauty", phone: "+97444123601", commission: 25 },
    { name: "Hamad Home Healthcare", category: "home_healthcare", phone: "+97444123700", commission: 18 },
    { name: "PharmaQ Home Services", category: "home_healthcare", phone: "+97444123701", commission: 18 },
    { name: "Aspetar Sports Medicine", category: "personal_trainer", phone: "+97444123800", commission: 15 },
    { name: "Q-Tickets VIP", category: "vip_events", phone: "+97444123900", commission: 8 },
    { name: "Live Nation Qatar", category: "vip_events", phone: "+97444123901", commission: 7 },
    { name: "Chef Marc (French)", category: "private_chef", phone: "+97444124000", commission: 25 },
    { name: "Chef Hiroshi (Japanese)", category: "private_chef", phone: "+97444124001", commission: 25 },
    { name: "VFS Global Qatar", category: "visa_travel", phone: "+97444124100", commission: 15, customerVisible: true },
    { name: "TLScontact Qatar", category: "visa_travel", phone: "+97444124101", commission: 15 },
    { name: "Engel & Völkers Qatar", category: "real_estate", phone: "+97444124200", commission: 20, customerVisible: true },
    { name: "Knight Frank Middle East", category: "real_estate", phone: "+97444124201", commission: 22 },
    { name: "IDAM Events", category: "event_planning", phone: "+97444124300", commission: 12, customerVisible: true },
    // Wave-1 legal partners (added in Phase 1)
    { name: "Al-Hashemi Law Firm", category: "legal_services", phone: "+97444124400", commission: 18, customerVisible: false },
    { name: "Doha Legal Counsel", category: "legal_services", phone: "+97444124401", commission: 20, customerVisible: false },
  ];

  for (const s of suppliers) {
    const sv = await prisma.serviceType.findUnique({
      where: { tenantId_code: { tenantId: tenant.id, code: s.category } },
    });
    if (!sv) continue;
    const supplier = await prisma.supplier.upsert({
      where: { id: `seed-${s.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}` },
      update: {
        contactPhoneE164: s.phone,
        defaultCommissionPct: s.commission,
        customerVisible: !!s.customerVisible,
      },
      create: {
        id: `seed-${s.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        tenantId: tenant.id,
        name: s.name,
        legalName: s.name,
        contactPhoneE164: s.phone,
        whatsappPhoneE164: s.phone,
        status: "ACTIVE",
        rating: 4.4 + Math.random() * 0.5,
        reliabilityScore: 0.7 + Math.random() * 0.25,
        defaultCommissionPct: s.commission,
        customerVisible: !!s.customerVisible,
      },
    });
    await prisma.supplier.update({
      where: { id: supplier.id },
      data: { serviceTypes: { connect: { id: sv.id } } },
    });
  }

  // ── Customers ──────────────────────────────────────────────────────
  const customers = [
    { phone: "+97455500001", name: "Mohammed Al-Khater", lang: "ar", vip: "PLATINUM" as const, total: 62, completed: 58, revenue: 152_400 },
    { phone: "+97455500002", name: "Fatima Al-Sulaiti", lang: "ar", vip: "GOLD" as const, total: 31, completed: 29, revenue: 47_300 },
    { phone: "+97455500003", name: "Aisha Al-Marri", lang: "mixed", vip: "GOLD" as const, total: 27, completed: 24, revenue: 38_900 },
    { phone: "+97455500004", name: "Hassan Al-Kuwari", lang: "ar", vip: "PLATINUM" as const, total: 71, completed: 66, revenue: 184_200 },
    { phone: "+97455500005", name: "Layla Hamdan", lang: "en", vip: "SILVER" as const, total: 14, completed: 12, revenue: 11_500 },
    { phone: "+97455500006", name: "Omar Al-Attiyah", lang: "ar", vip: "GOLD" as const, total: 22, completed: 21, revenue: 28_700 },
    { phone: "+97455500007", name: "Reem Al-Thani", lang: "ar", vip: "PLATINUM" as const, total: 89, completed: 85, revenue: 211_000 },
    { phone: "+97455500008", name: "James Whitfield", lang: "en", vip: "SILVER" as const, total: 9, completed: 8, revenue: 8_400 },
    { phone: "+97455500009", name: "Sofia Petrova", lang: "en", vip: "REGULAR" as const, total: 2, completed: 1, revenue: 1_200 },
    { phone: "+97455500010", name: "Yousef Al-Mannai", lang: "ar", vip: "GOLD" as const, total: 19, completed: 17, revenue: 23_400 },
    { phone: "+97455500011", name: "Noura Al-Subaie", lang: "ar", vip: "SILVER" as const, total: 11, completed: 10, revenue: 9_800 },
    { phone: "+97455500012", name: "Dr. Khalid Hassan", lang: "mixed", vip: "PLATINUM" as const, total: 53, completed: 49, revenue: 167_300 },
  ];

  const now = Date.now();
  for (const c of customers) {
    await prisma.customer.upsert({
      where: { tenantId_phoneE164: { tenantId: tenant.id, phoneE164: c.phone } },
      update: {
        fullName: c.name,
        language: c.lang as any,
        vipLevel: c.vip,
        totalTickets: c.total,
        completedTickets: c.completed,
        totalRevenueQar: c.revenue,
        lastOrderAt: new Date(now - Math.floor(Math.random() * 1000 * 60 * 60 * 24 * 21)),
      },
      create: {
        tenantId: tenant.id,
        phoneE164: c.phone,
        fullName: c.name,
        preferredName: c.name.split(" ")[0],
        language: c.lang as any,
        vipLevel: c.vip,
        totalTickets: c.total,
        completedTickets: c.completed,
        totalRevenueQar: c.revenue,
        lastOrderAt: new Date(now - Math.floor(Math.random() * 1000 * 60 * 60 * 24 * 21)),
        preferences: c.vip === "PLATINUM" ? {
          favoriteRestaurants: ["Nobu Doha", "IDAM"],
          dietaryRestrictions: ["halal"],
        } : {},
      },
    });
  }

  // ── Prompt versions: persist built-ins as the active set ───────────
  // Done early so re-running the seed always refreshes the active prompt
  // bodies, even when the demo-conversations block is skipped.
  for (const p of builtInPrompts()) {
    await prisma.aiPromptVersion.upsert({
      where: {
        tenantId_code_version: {
          tenantId: tenant.id,
          code: p.code,
          version: p.version,
        },
      },
      update: { active: true, body: p.body },
      create: {
        tenantId: tenant.id,
        code: p.code,
        version: p.version,
        body: p.body,
        active: true,
        rolloutPct: 100,
        notes: p.notes,
        activatedAt: new Date(),
      },
    });
  }

  // ── Sample conversations + tickets ─────────────────────────────────
  // Idempotency guard: skip the demo block once it has been seeded once,
  // so re-running `prisma:seed` for catalog/operator updates won't crash
  // on `Ticket.reference` unique-constraint violations.
  const demoAlready = await prisma.ticket.findUnique({
    where: { reference: "TCK-DEMO-0001" },
  });
  if (demoAlready) {
    console.log("Seed complete (catalog + prompts upserted; demo data already present).");
    console.log(`Login: admin@conserige.qa  /  Admin@2026!`);
    return;
  }

  const seedCustomer = await prisma.customer.findFirstOrThrow({
    where: { tenantId: tenant.id, phoneE164: "+97455500001" },
  });
  const seedCustomer2 = await prisma.customer.findFirstOrThrow({
    where: { tenantId: tenant.id, phoneE164: "+97455500002" },
  });
  const seedCustomer3 = await prisma.customer.findFirstOrThrow({
    where: { tenantId: tenant.id, phoneE164: "+97455500007" },
  });

  // Conversation 1: Luxury car rental — INFO_GATHERING
  const carService = await prisma.serviceType.findUniqueOrThrow({
    where: { tenantId_code: { tenantId: tenant.id, code: "luxury_car_rental" } },
  });
  const conv1 = await prisma.conversation.create({
    data: {
      tenantId: tenant.id,
      customerId: seedCustomer.id,
      status: "ACTIVE_AI",
      language: "ar",
      lastMessageAt: new Date(),
      messages: {
        create: [
          {
            direction: "INBOUND",
            sender: "CUSTOMER",
            kind: "TEXT",
            text: "السلام عليكم، أبي أستأجر سيارة فاخرة لأخوي زائر من السعودية، أسبوع تقريباً",
            createdAt: new Date(now - 1000 * 60 * 12),
          },
          {
            direction: "OUTBOUND",
            sender: "AI",
            kind: "TEXT",
            text: "وعليكم السلام، أبشر. استئجار سيارة فاخرة لأسبوع. عشان نلقى الأنسب: أي فئة تناسب أخوك (سيدان فاخرة، SUV، أو رياضية)؟ ومتى الاستلام ومن أين (المطار أو الفندق)؟",
            createdAt: new Date(now - 1000 * 60 * 11),
          },
          {
            direction: "INBOUND",
            sender: "CUSTOMER",
            kind: "TEXT",
            text: "Range Rover يكون ممتاز، استلام من مطار حمد يوم الجمعة الجاي",
            createdAt: new Date(now - 1000 * 60 * 3),
          },
        ],
      },
    },
  });

  await prisma.ticket.create({
    data: {
      reference: "TCK-DEMO-0001",
      tenantId: tenant.id,
      customerId: seedCustomer.id,
      conversationId: conv1.id,
      serviceTypeId: carService.id,
      status: "INFO_GATHERING",
      priority: "HIGH",
      title: "Range Rover — مطار حمد",
      extractedData: {
        car_category: "suv_luxury",
        car_model: "Range Rover",
        rental_days: 7,
        pickup_location: "Hamad International Airport",
        purpose: "guest_from_saudi",
      },
      missingFields: ["pickup_date", "driver_age", "insurance_type"],
      aiConfidence: 0.78,
      aiNote: "Range Rover for Saudi guest, ensure comfort + comprehensive insurance.",
      estimatedValueQar: 6500,
      responseSlaAt: new Date(now + 1000 * 60 * 30),
    },
  });

  // Conversation 2: Home spa — READY_TO_DISPATCH
  const spaService = await prisma.serviceType.findUniqueOrThrow({
    where: { tenantId_code: { tenantId: tenant.id, code: "home_spa" } },
  });
  const conv2 = await prisma.conversation.create({
    data: {
      tenantId: tenant.id,
      customerId: seedCustomer2.id,
      status: "ACTIVE_AI",
      language: "ar",
      lastMessageAt: new Date(now - 1000 * 60 * 6),
      messages: {
        create: [
          {
            direction: "INBOUND",
            sender: "CUSTOMER",
            kind: "TEXT",
            text: "أبي مساج للزوجة في البيت، تفضل معالجة بنت طبعاً، يوم الخميس بعد العصر",
            createdAt: new Date(now - 1000 * 60 * 25),
          },
          {
            direction: "OUTBOUND",
            sender: "AI",
            kind: "TEXT",
            text: "تمام، جلسة مساج للزوجة بمعالجة. أي نوع تفضل: استرخاء (Swedish) أو لتخفيف الألم (Deep Tissue) أو فاخر (Hot Stone)؟ والمدة (60 أو 90 دقيقة)؟",
            createdAt: new Date(now - 1000 * 60 * 24),
          },
          {
            direction: "INBOUND",
            sender: "CUSTOMER",
            kind: "TEXT",
            text: "Hot Stone، 90 دقيقة. الفلل في اللؤلؤة Quartier 2",
            createdAt: new Date(now - 1000 * 60 * 6),
          },
        ],
      },
    },
  });

  await prisma.ticket.create({
    data: {
      reference: "TCK-DEMO-0002",
      tenantId: tenant.id,
      customerId: seedCustomer2.id,
      conversationId: conv2.id,
      serviceTypeId: spaService.id,
      status: "READY_TO_DISPATCH",
      priority: "NORMAL",
      title: "Hot Stone Massage — The Pearl Q2",
      extractedData: {
        treatment_type: "hot_stone",
        duration_minutes: 90,
        therapist_gender: "female",
        people_count: 1,
        address: "The Pearl, Qanat Quartier 2",
        session_date: "2026-05-15",
      },
      missingFields: ["session_time"],
      aiConfidence: 0.91,
      aiNote: "Female client, female therapist mandatory. Recommend Anantara Spa.",
      estimatedValueQar: 550,
      responseSlaAt: new Date(now + 1000 * 60 * 60),
    },
  });

  // Conversation 3: Yacht charter — Platinum, escalated
  const yachtService = await prisma.serviceType.findUniqueOrThrow({
    where: { tenantId_code: { tenantId: tenant.id, code: "yacht_charter" } },
  });
  const conv3 = await prisma.conversation.create({
    data: {
      tenantId: tenant.id,
      customerId: seedCustomer3.id,
      status: "PENDING_HUMAN",
      language: "mixed",
      pinned: true,
      lastMessageAt: new Date(now - 1000 * 60 * 2),
      messages: {
        create: [
          {
            direction: "INBOUND",
            sender: "CUSTOMER",
            kind: "TEXT",
            text: "Need a yacht for engagement party — 30 guests, dinner at sea, premium catering, end of next week. Budget is open.",
            createdAt: new Date(now - 1000 * 60 * 6),
          },
          {
            direction: "OUTBOUND",
            sender: "AI",
            kind: "TEXT",
            text: "Congratulations! For 30 guests with dinner on board we'd recommend a medium yacht (60–80 ft). Our concierge team will personally curate options for you and respond within minutes.",
            createdAt: new Date(now - 1000 * 60 * 5),
          },
        ],
      },
    },
  });

  await prisma.ticket.create({
    data: {
      reference: "TCK-DEMO-0003",
      tenantId: tenant.id,
      customerId: seedCustomer3.id,
      conversationId: conv3.id,
      serviceTypeId: yachtService.id,
      status: "INFO_GATHERING",
      priority: "URGENT",
      title: "Engagement yacht event — 30 guests",
      extractedData: {
        yacht_size: "medium",
        guests_count: 30,
        trip_type: "event",
        occasion: "engagement",
        catering_required: true,
      },
      missingFields: ["charter_date", "duration_hours"],
      aiConfidence: 0.88,
      aiNote: "Platinum customer; route to Lusail Yacht Club + premium catering (IDAM Events).",
      estimatedValueQar: 38_000,
      responseSlaAt: new Date(now + 1000 * 60 * 15),
    },
  });

  // eslint-disable-next-line no-console
  console.log("Seed complete.");
  // eslint-disable-next-line no-console
  console.log(`Login: admin@conserige.qa  /  Admin@2026!`);
}

main()
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
