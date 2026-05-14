// Canonical catalog of the 24 luxury concierge services.
// This is the source of truth for codes, names, categories, and launch waves.

export type ServiceCategory =
  | "booking"
  | "mobility"
  | "wellness"
  | "events"
  | "travel"
  | "property"
  | "gov"
  | "shopping"
  | "legal"
  | "other";

export interface ServiceDefinition {
  code: string;
  nameAr: string;
  nameEn: string;
  category: ServiceCategory;
  launchWave: 1 | 2 | 3 | 4;
  icon: string; // lucide icon name
  color: string; // hex color
  vipBoostMinutes: number;
  defaultSlaMinutes: number;
  description: string;
}

export const SERVICE_CATALOG: ServiceDefinition[] = [
  // Wave 1 — Original 7 + 4 first new launches
  {
    code: "restaurant",
    nameAr: "حجز المطاعم",
    nameEn: "Restaurant Reservations",
    category: "booking",
    launchWave: 1,
    icon: "utensils",
    color: "#D97757",
    vipBoostMinutes: 15,
    defaultSlaMinutes: 60,
    description:
      "Reservations from casual to fine dining (Nobu, Hakkasan, IDAM). VIP table requests, special occasions.",
  },
  {
    code: "hotel",
    nameAr: "حجز الفنادق",
    nameEn: "Hotel Bookings",
    category: "booking",
    launchWave: 1,
    icon: "bed-double",
    color: "#7C5CFF",
    vipBoostMinutes: 20,
    defaultSlaMinutes: 90,
    description: "Domestic and international hotel bookings with concierge perks.",
  },
  {
    code: "flight",
    nameAr: "حجز الطيران",
    nameEn: "Flight Booking",
    category: "travel",
    launchWave: 1,
    icon: "plane",
    color: "#3B82F6",
    vipBoostMinutes: 30,
    defaultSlaMinutes: 120,
    description: "Commercial flight reservations and itinerary planning.",
  },
  {
    code: "government",
    nameAr: "تخليص المعاملات الحكومية",
    nameEn: "Government Paperwork",
    category: "gov",
    launchWave: 1,
    icon: "landmark",
    color: "#6B7280",
    vipBoostMinutes: 60,
    defaultSlaMinutes: 240,
    description: "Metrash2, MoI, MoFA, and other Qatari government processes.",
  },
  {
    code: "translation",
    nameAr: "خدمات الترجمة",
    nameEn: "Translation Services",
    category: "other",
    launchWave: 1,
    icon: "languages",
    color: "#10B981",
    vipBoostMinutes: 60,
    defaultSlaMinutes: 240,
    description: "Certified translation of documents.",
  },
  {
    code: "delivery",
    nameAr: "توصيل الطلبات",
    nameEn: "Delivery",
    category: "shopping",
    launchWave: 1,
    icon: "package",
    color: "#F59E0B",
    vipBoostMinutes: 10,
    defaultSlaMinutes: 60,
    description: "Pickup and delivery within Qatar.",
  },
  {
    code: "shopping",
    nameAr: "شراء الأغراض",
    nameEn: "Personal Shopping",
    category: "shopping",
    launchWave: 1,
    icon: "shopping-bag",
    color: "#EC4899",
    vipBoostMinutes: 30,
    defaultSlaMinutes: 180,
    description: "Personal shopping for luxury goods, gifts, household items.",
  },
  {
    code: "luxury_car_rental",
    nameAr: "استئجار السيارات الفاخرة",
    nameEn: "Luxury Car Rental",
    category: "mobility",
    launchWave: 1,
    icon: "car",
    color: "#0EA5E9",
    vipBoostMinutes: 30,
    defaultSlaMinutes: 120,
    description: "Premium and supercar rentals (BMW, Mercedes, Range Rover, Porsche, Lamborghini).",
  },
  {
    code: "airport_vip",
    nameAr: "خدمات المطار VIP",
    nameEn: "Airport VIP",
    category: "travel",
    launchWave: 1,
    icon: "plane-landing",
    color: "#A855F7",
    vipBoostMinutes: 20,
    defaultSlaMinutes: 90,
    description: "Al Maha Services, Al Safwa lounge access, fast-track, meet & assist.",
  },
  {
    code: "home_spa",
    nameAr: "Spa و Wellness بالمنزل",
    nameEn: "At-Home Spa & Wellness",
    category: "wellness",
    launchWave: 1,
    icon: "sparkles",
    color: "#14B8A6",
    vipBoostMinutes: 30,
    defaultSlaMinutes: 120,
    description: "Massage, facial, body treatments at customer's home or hotel.",
  },
  {
    code: "home_beauty",
    nameAr: "خبيرة تجميل بالمنزل",
    nameEn: "At-Home Beauty",
    category: "wellness",
    launchWave: 1,
    icon: "palette",
    color: "#F472B6",
    vipBoostMinutes: 30,
    defaultSlaMinutes: 120,
    description: "Makeup, hair styling, manicure, bridal packages — at home.",
  },
  {
    // 24th catalog entry, 12th Wave-1 active. Lawyer/firm coordination only —
    // we never give legal advice from the AI; everything escalates to a
    // licensed lawyer-supplier with confidentiality and document privacy.
    code: "legal_services",
    nameAr: "الخدمات القانونية",
    nameEn: "Legal Services",
    category: "legal",
    launchWave: 1,
    icon: "scale",
    color: "#475569",
    vipBoostMinutes: 60,
    defaultSlaMinutes: 240,
    description:
      "Contract review, rental and employment disputes, company formation, NDA, POA, trademark, and legal consultation requests — all coordinated with licensed local lawyers under confidentiality.",
  },
  // Wave 2
  {
    code: "yacht_charter",
    nameAr: "حجز اليخوت الخاصة",
    nameEn: "Private Yacht Charter",
    category: "travel",
    launchWave: 2,
    icon: "ship",
    color: "#0284C7",
    vipBoostMinutes: 60,
    defaultSlaMinutes: 240,
    description: "Yacht charters from Lusail, Pearl, and private marinas.",
  },
  {
    code: "private_chef",
    nameAr: "Private Chef للمنزل",
    nameEn: "Private Chef",
    category: "wellness",
    launchWave: 2,
    icon: "chef-hat",
    color: "#84CC16",
    vipBoostMinutes: 60,
    defaultSlaMinutes: 240,
    description: "Private chefs (French, Italian, Japanese, Khaleeji) for in-home dinners and events.",
  },
  {
    code: "personal_trainer",
    nameAr: "مدرب شخصي وتغذية",
    nameEn: "Personal Trainer & Nutritionist",
    category: "wellness",
    launchWave: 2,
    icon: "dumbbell",
    color: "#F97316",
    vipBoostMinutes: 60,
    defaultSlaMinutes: 240,
    description: "Certified PTs and dietitians for in-home or gym programs.",
  },
  {
    code: "vip_events",
    nameAr: "حجوزات VIP للفعاليات",
    nameEn: "VIP Event Access",
    category: "events",
    launchWave: 2,
    icon: "ticket",
    color: "#E11D48",
    vipBoostMinutes: 60,
    defaultSlaMinutes: 240,
    description: "VIP tickets, box access, meet & greet for sport, music, cultural events.",
  },
  // Wave 3
  {
    code: "chauffeur",
    nameAr: "خدمة Valet والسائق الخاص",
    nameEn: "Chauffeur Service",
    category: "mobility",
    launchWave: 3,
    icon: "user-round",
    color: "#1E40AF",
    vipBoostMinutes: 30,
    defaultSlaMinutes: 90,
    description: "Hourly, daily, monthly, and event chauffeur with luxury vehicles.",
  },
  {
    code: "car_care",
    nameAr: "صيانة وغسيل السيارات الفاخرة",
    nameEn: "Premium Car Care",
    category: "mobility",
    launchWave: 3,
    icon: "wrench",
    color: "#475569",
    vipBoostMinutes: 60,
    defaultSlaMinutes: 240,
    description: "Mobile detailing, ceramic coating, premium wash and maintenance.",
  },
  {
    code: "home_healthcare",
    nameAr: "الرعاية الصحية بالمنزل",
    nameEn: "Home Healthcare",
    category: "wellness",
    launchWave: 3,
    icon: "stethoscope",
    color: "#22C55E",
    vipBoostMinutes: 30,
    defaultSlaMinutes: 120,
    description: "At-home doctor visits, lab tests, IV drips, nursing, physiotherapy.",
  },
  {
    code: "visa_travel",
    nameAr: "تأشيرات وتصاريح السفر",
    nameEn: "Visa & Travel Documents",
    category: "travel",
    launchWave: 3,
    icon: "passport",
    color: "#0F766E",
    vipBoostMinutes: 120,
    defaultSlaMinutes: 480,
    description: "Schengen, UK, USA, and other visa coordination via VFS/TLS.",
  },
  // Wave 4
  {
    code: "private_jet",
    nameAr: "Private Jet Charter",
    nameEn: "Private Jet Charter",
    category: "travel",
    launchWave: 4,
    icon: "plane",
    color: "#1F2937",
    vipBoostMinutes: 120,
    defaultSlaMinutes: 480,
    description: "Light to wide-body private jet charter with Qatar Executive, VistaJet, NetJets.",
  },
  {
    code: "wellness_retreat",
    nameAr: "Wellness Retreats دولية",
    nameEn: "International Wellness Retreats",
    category: "wellness",
    launchWave: 4,
    icon: "tree-pine",
    color: "#16A34A",
    vipBoostMinutes: 240,
    defaultSlaMinutes: 720,
    description: "SHA, Lanserhof, Chenot, Kamalaya, Ananda — multi-day wellness programs.",
  },
  {
    code: "event_planning",
    nameAr: "تنظيم المناسبات الخاصة",
    nameEn: "Private Event Planning",
    category: "events",
    launchWave: 4,
    icon: "party-popper",
    color: "#9333EA",
    vipBoostMinutes: 240,
    defaultSlaMinutes: 1440,
    description: "Weddings, engagements, anniversaries, milestone birthdays, corporate galas.",
  },
  {
    code: "real_estate",
    nameAr: "العقارات الفاخرة",
    nameEn: "Luxury Real Estate Concierge",
    category: "property",
    launchWave: 4,
    icon: "building-2",
    color: "#0E7490",
    vipBoostMinutes: 480,
    defaultSlaMinutes: 2880,
    description: "Pearl/Lusail/West Bay rentals and acquisitions via licensed agents.",
  },
];

export const SERVICE_CODES = SERVICE_CATALOG.map((s) => s.code);
export type ServiceCode = (typeof SERVICE_CODES)[number];

export function getService(code: string): ServiceDefinition | undefined {
  return SERVICE_CATALOG.find((s) => s.code === code);
}

export function servicesByWave(wave: 1 | 2 | 3 | 4): ServiceDefinition[] {
  return SERVICE_CATALOG.filter((s) => s.launchWave === wave);
}
