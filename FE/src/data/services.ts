import {
  BadgeCheck,
  BedDouble,
  Building2,
  Car,
  ChefHat,
  Dumbbell,
  Landmark,
  Languages,
  Package,
  Palette,
  Plane,
  PlaneLanding,
  Scale,
  Ship,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Ticket,
  Trees,
  UserRound,
  Utensils,
  Wrench,
} from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import { translate, type TranslationKey } from "@/i18n";
import type { Locale } from "@/theme/typography";
import { images } from "./images";

export type ServiceCategory =
  | "all"
  | "mobility"
  | "travel"
  | "stays"
  | "wellness"
  | "events"
  | "gov"
  | "dining"
  | "shopping"
  | "property"
  | "legal";

type ServiceCategoryValue = Exclude<ServiceCategory, "all">;

export type Service = {
  code: keyof typeof serviceCopyKeys;
  titleKey: TranslationKey;
  descriptionKey: TranslationKey;
  countKey: TranslationKey;
  category: ServiceCategoryValue;
  icon: LucideIcon;
  image: string;
  popular?: boolean;
};

const serviceCopyKeys = {
  luxury_car_rental: true,
  chauffeur: true,
  car_care: true,
  flight: true,
  airport_vip: true,
  visa_travel: true,
  private_jet: true,
  hotel: true,
  restaurant: true,
  private_chef: true,
  yacht_charter: true,
  vip_events: true,
  event_planning: true,
  home_spa: true,
  home_beauty: true,
  personal_trainer: true,
  home_healthcare: true,
  wellness_retreat: true,
  government: true,
  translation: true,
  shopping: true,
  delivery: true,
  real_estate: true,
  legal_services: true,
} as const;

function serviceKeys(code: keyof typeof serviceCopyKeys) {
  return {
    titleKey: `servicesCatalog.${code}.title` as TranslationKey,
    descriptionKey: `servicesCatalog.${code}.description` as TranslationKey,
    countKey: `servicesCatalog.${code}.count` as TranslationKey,
  };
}

export const categories: ServiceCategory[] = [
  "all",
  "mobility",
  "travel",
  "stays",
  "wellness",
  "events",
  "gov",
  "legal",
  "dining",
  "shopping",
  "property",
];

export const services: Service[] = [
  {
    code: "luxury_car_rental",
    ...serviceKeys("luxury_car_rental"),
    category: "mobility",
    icon: Car,
    image: images.car,
    popular: true,
  },
  {
    code: "chauffeur",
    ...serviceKeys("chauffeur"),
    category: "mobility",
    icon: UserRound,
    image: images.car,
  },
  {
    code: "car_care",
    ...serviceKeys("car_care"),
    category: "mobility",
    icon: Wrench,
    image: images.car,
  },
  {
    code: "flight",
    ...serviceKeys("flight"),
    category: "travel",
    icon: Plane,
    image: images.airport,
  },
  {
    code: "airport_vip",
    ...serviceKeys("airport_vip"),
    category: "travel",
    icon: PlaneLanding,
    image: images.airport,
    popular: true,
  },
  {
    code: "visa_travel",
    ...serviceKeys("visa_travel"),
    category: "travel",
    icon: BadgeCheck,
    image: images.airport,
  },
  {
    code: "private_jet",
    ...serviceKeys("private_jet"),
    category: "travel",
    icon: Plane,
    image: images.jet,
  },
  {
    code: "hotel",
    ...serviceKeys("hotel"),
    category: "stays",
    icon: BedDouble,
    image: images.hotel,
    popular: true,
  },
  {
    code: "restaurant",
    ...serviceKeys("restaurant"),
    category: "dining",
    icon: Utensils,
    image: images.restaurant,
    popular: true,
  },
  {
    code: "private_chef",
    ...serviceKeys("private_chef"),
    category: "dining",
    icon: ChefHat,
    image: images.restaurant,
  },
  {
    code: "yacht_charter",
    ...serviceKeys("yacht_charter"),
    category: "travel",
    icon: Ship,
    image: images.yacht,
  },
  {
    code: "vip_events",
    ...serviceKeys("vip_events"),
    category: "events",
    icon: Ticket,
    image: images.event,
  },
  {
    code: "event_planning",
    ...serviceKeys("event_planning"),
    category: "events",
    icon: Sparkles,
    image: images.event,
  },
  {
    code: "home_spa",
    ...serviceKeys("home_spa"),
    category: "wellness",
    icon: Sparkles,
    image: images.spa,
  },
  {
    code: "home_beauty",
    ...serviceKeys("home_beauty"),
    category: "wellness",
    icon: Palette,
    image: images.spa,
  },
  {
    code: "personal_trainer",
    ...serviceKeys("personal_trainer"),
    category: "wellness",
    icon: Dumbbell,
    image: images.spa,
  },
  {
    code: "home_healthcare",
    ...serviceKeys("home_healthcare"),
    category: "wellness",
    icon: Stethoscope,
    image: images.spa,
  },
  {
    code: "wellness_retreat",
    ...serviceKeys("wellness_retreat"),
    category: "wellness",
    icon: Trees,
    image: images.spa,
  },
  {
    code: "government",
    ...serviceKeys("government"),
    category: "gov",
    icon: Landmark,
    image: images.realEstate,
  },
  {
    code: "translation",
    ...serviceKeys("translation"),
    category: "gov",
    icon: Languages,
    image: images.realEstate,
  },
  {
    code: "shopping",
    ...serviceKeys("shopping"),
    category: "shopping",
    icon: ShoppingBag,
    image: images.shopping,
  },
  {
    code: "delivery",
    ...serviceKeys("delivery"),
    category: "shopping",
    icon: Package,
    image: images.shopping,
  },
  {
    code: "real_estate",
    ...serviceKeys("real_estate"),
    category: "property",
    icon: Building2,
    image: images.realEstate,
  },
  {
    code: "legal_services",
    ...serviceKeys("legal_services"),
    category: "legal",
    icon: Scale,
    image: images.realEstate,
  },
];

export const popularServices = services.filter((service) => service.popular).slice(0, 4);

export function localizedService(service: Service, locale: Locale) {
  return {
    title: translate(locale, service.titleKey),
    description: translate(locale, service.descriptionKey),
    countLabel: translate(locale, service.countKey),
  };
}

export function localizedCategory(category: ServiceCategory, locale: Locale) {
  return translate(locale, `services.categories.${category}` as TranslationKey);
}

