import { SERVICE_CATALOG, type ServiceDefinition } from "@conserige/shared";
import { restaurantPrompt } from "./restaurant";
import { luxuryCarRentalPrompt } from "./luxury-car-rental";
import { chauffeurPrompt } from "./chauffeur";
import { yachtCharterPrompt } from "./yacht-charter";
import { privateJetPrompt } from "./private-jet";
import { homeSpaPrompt } from "./home-spa";
import { homeBeautyPrompt } from "./home-beauty";
import { homeHealthcarePrompt } from "./home-healthcare";
import { personalTrainerPrompt } from "./personal-trainer";
import { vipEventsPrompt } from "./vip-events";
import { privateChefPrompt } from "./private-chef";
import { airportVipPrompt } from "./airport-vip";
import { visaTravelPrompt } from "./visa-travel";
import { wellnessRetreatPrompt } from "./wellness-retreat";
import { eventPlanningPrompt } from "./event-planning";
import { realEstatePrompt } from "./real-estate";
import { carCarePrompt } from "./car-care";
import { hotelPrompt } from "./hotel";
import { flightPrompt } from "./flight";
import { legalServicesPrompt } from "./legal-services";
import { governmentPrompt } from "./government";
import { translationPrompt } from "./translation";
import { deliveryPrompt } from "./delivery";
import { shoppingPrompt } from "./shopping";
import { genericServicePrompt } from "./generic";

export interface ServicePromptDefinition {
  code: string;
  version: string;
  body: string;
}

export const SERVICE_PROMPTS: Record<string, ServicePromptDefinition> = {
  restaurant: { code: "restaurant", version: "1.0.0", body: restaurantPrompt },
  hotel: { code: "hotel", version: "1.0.0", body: hotelPrompt },
  flight: { code: "flight", version: "1.0.0", body: flightPrompt },
  luxury_car_rental: { code: "luxury_car_rental", version: "1.0.0", body: luxuryCarRentalPrompt },
  chauffeur: { code: "chauffeur", version: "1.0.0", body: chauffeurPrompt },
  yacht_charter: { code: "yacht_charter", version: "1.0.0", body: yachtCharterPrompt },
  private_jet: { code: "private_jet", version: "1.0.0", body: privateJetPrompt },
  home_spa: { code: "home_spa", version: "1.0.0", body: homeSpaPrompt },
  home_beauty: { code: "home_beauty", version: "1.0.0", body: homeBeautyPrompt },
  home_healthcare: { code: "home_healthcare", version: "1.0.0", body: homeHealthcarePrompt },
  personal_trainer: { code: "personal_trainer", version: "1.0.0", body: personalTrainerPrompt },
  vip_events: { code: "vip_events", version: "1.0.0", body: vipEventsPrompt },
  private_chef: { code: "private_chef", version: "1.0.0", body: privateChefPrompt },
  airport_vip: { code: "airport_vip", version: "1.0.0", body: airportVipPrompt },
  visa_travel: { code: "visa_travel", version: "1.0.0", body: visaTravelPrompt },
  wellness_retreat: { code: "wellness_retreat", version: "1.0.0", body: wellnessRetreatPrompt },
  event_planning: { code: "event_planning", version: "1.0.0", body: eventPlanningPrompt },
  real_estate: { code: "real_estate", version: "1.0.0", body: realEstatePrompt },
  car_care: { code: "car_care", version: "1.0.0", body: carCarePrompt },
  legal_services: { code: "legal_services", version: "1.0.0", body: legalServicesPrompt },
  government: { code: "government", version: "1.0.0", body: governmentPrompt },
  translation: { code: "translation", version: "1.0.0", body: translationPrompt },
  delivery: { code: "delivery", version: "1.0.0", body: deliveryPrompt },
  shopping: { code: "shopping", version: "1.0.0", body: shoppingPrompt },
};

// Fill in any catalog services that don't have a specialized prompt yet
// with the generic service template.
for (const svc of SERVICE_CATALOG as ServiceDefinition[]) {
  if (!SERVICE_PROMPTS[svc.code]) {
    SERVICE_PROMPTS[svc.code] = {
      code: svc.code,
      version: "1.0.0",
      body: genericServicePrompt(svc),
    };
  }
}

export function servicePromptByCode(code: string): ServicePromptDefinition | undefined {
  return SERVICE_PROMPTS[code];
}
