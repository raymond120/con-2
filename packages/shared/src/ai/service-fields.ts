import { z } from "zod";

// Per-service Zod schemas for `extracted_data`. The orchestrator
// validates `extracted_data` against the right schema before persisting,
// raising the final confidence if it passes and lowering it if it fails.

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");
const timeString = z.string().regex(/^\d{2}:\d{2}$/, "expected HH:MM");

export const restaurantFields = z.object({
  restaurant_name: z.string().optional(),
  cuisine: z.string().optional(),
  party_size: z.number().int().min(1).max(50).optional(),
  date: dateString.optional(),
  time: timeString.optional(),
  occasion: z.string().optional(),
  preferences: z.array(z.string()).optional(),
  budget_qar: z.number().nonnegative().optional(),
});

export const luxuryCarRentalFields = z.object({
  car_category: z
    .enum(["economy_luxury", "mid_luxury", "premium", "sport", "supercar", "suv_luxury"])
    .optional(),
  car_model: z.string().optional(),
  pickup_date: dateString.optional(),
  return_date: dateString.optional(),
  rental_days: z.number().int().min(1).optional(),
  driver_age: z.number().int().min(18).max(99).optional(),
  pickup_location: z.string().optional(),
  delivery_required: z.boolean().optional(),
  insurance_type: z.enum(["comprehensive", "basic"]).optional(),
  additional_driver: z.boolean().optional(),
  preferred_color: z.string().optional(),
});

export const chauffeurFields = z.object({
  service_type: z.enum(["hourly", "daily", "monthly", "event", "airport_transfer"]).optional(),
  start_datetime: z.string().optional(),
  duration_hours: z.number().positive().optional(),
  passengers_count: z.number().int().min(1).max(20).optional(),
  vehicle_preference: z.enum(["sedan", "suv", "limousine", "van"]).optional(),
  pickup_location: z.string().optional(),
  destinations: z.array(z.string()).optional(),
  language_preference: z.enum(["arabic", "english", "both"]).optional(),
  special_requirements: z.string().optional(),
});

export const yachtCharterFields = z.object({
  yacht_size: z.enum(["small", "medium", "large", "mega"]).optional(),
  guests_count: z.number().int().min(1).max(200).optional(),
  charter_date: dateString.optional(),
  start_time: timeString.optional(),
  duration_hours: z.number().positive().optional(),
  trip_type: z.enum(["short", "full_day", "sunset", "event", "multi_day"]).optional(),
  occasion: z.string().optional(),
  departure_point: z.string().optional(),
  catering_required: z.boolean().optional(),
  entertainment: z.enum(["dj", "photographer", "musician", "none"]).optional(),
  special_requests: z.string().optional(),
});

export const privateJetFields = z.object({
  origin: z.string().optional(),
  destination: z.string().optional(),
  departure_date: dateString.optional(),
  departure_time: timeString.optional(),
  return_date: dateString.optional(),
  passengers_count: z.number().int().min(1).max(20).optional(),
  jet_category: z.enum(["light", "mid", "heavy", "wide_body"]).optional(),
  trip_type: z.enum(["one_way", "round_trip"]).optional(),
  catering_level: z.enum(["standard", "premium", "gourmet"]).optional(),
  ground_transport: z.boolean().optional(),
  budget_range: z.string().optional(),
});

export const homeSpaFields = z.object({
  treatment_type: z.string().optional(),
  duration_minutes: z.number().int().optional(),
  therapist_gender: z.enum(["female", "male", "no_preference"]).optional(),
  session_date: dateString.optional(),
  session_time: timeString.optional(),
  people_count: z.number().int().min(1).max(4).optional(),
  address: z.string().optional(),
  specific_concerns: z.string().optional(),
});

export const homeBeautyFields = z.object({
  services: z.array(z.string()).optional(),
  occasion: z.enum(["daily", "event", "wedding", "photoshoot"]).optional(),
  appointment_date: dateString.optional(),
  appointment_time: timeString.optional(),
  people_count: z.number().int().min(1).optional(),
  address: z.string().optional(),
  style_inspiration: z.string().optional(),
  preferred_brands: z.array(z.string()).optional(),
});

export const homeHealthcareFields = z.object({
  service_type: z.enum(["doctor_visit", "lab_test", "nursing", "physio", "health_check"]).optional(),
  specialty: z.string().optional(),
  urgency: z.enum(["emergency", "urgent", "regular", "scheduled"]).optional(),
  patient_age: z.number().int().min(0).max(120).optional(),
  symptoms: z.string().optional(),
  appointment_datetime: z.string().optional(),
  address: z.string().optional(),
  existing_conditions: z.array(z.string()).optional(),
  current_medications: z.array(z.string()).optional(),
});

export const personalTrainerFields = z.object({
  goal: z.enum(["weight_loss", "muscle_gain", "performance", "rehab", "general_fitness"]).optional(),
  training_location: z.enum(["home", "gym", "outdoor"]).optional(),
  sessions_per_week: z.number().int().min(1).max(7).optional(),
  preferred_time: z.enum(["morning", "afternoon", "evening"]).optional(),
  trainer_gender: z.enum(["male", "female"]).optional(),
  experience_level: z.enum(["beginner", "intermediate", "advanced"]).optional(),
  health_conditions: z.array(z.string()).optional(),
  injuries: z.array(z.string()).optional(),
  needs_nutrition: z.boolean().optional(),
  package_preference: z.enum(["basic", "premium", "elite"]).optional(),
});

export const vipEventsFields = z.object({
  event_name: z.string().optional(),
  event_type: z.enum(["sport", "music", "film", "cultural", "gala", "business"]).optional(),
  event_date: dateString.optional(),
  event_location: z.string().optional(),
  tickets_count: z.number().int().min(1).optional(),
  ticket_category: z.enum(["vip", "premium", "backstage", "meet_greet"]).optional(),
  additional_services: z.array(z.string()).optional(),
  budget_per_ticket: z.number().nonnegative().optional(),
});

export const privateChefFields = z.object({
  service_type: z.enum(["single_meal", "event", "subscription", "cooking_class"]).optional(),
  meal_type: z.enum(["breakfast", "lunch", "dinner", "brunch"]).optional(),
  guests_count: z.number().int().min(1).optional(),
  cuisine_type: z.string().optional(),
  event_date: dateString.optional(),
  event_time: timeString.optional(),
  budget_per_person: z.number().nonnegative().optional(),
  dietary_restrictions: z.array(z.string()).optional(),
  ingredients_provided_by: z.enum(["client", "chef"]).optional(),
  service_staff_needed: z.boolean().optional(),
});

export const airportVipFields = z.object({
  service_type: z.enum(["arrival", "departure", "transit"]).optional(),
  airport: z.string().optional(),
  passenger_name: z.string().optional(),
  flight_number: z.string().optional(),
  flight_date: dateString.optional(),
  flight_time: timeString.optional(),
  cabin_class: z.enum(["economy", "business", "first"]).optional(),
  passengers_count: z.number().int().min(1).optional(),
  special_needs: z.string().optional(),
  nationality: z.string().optional(),
  lounge_access: z.boolean().optional(),
});

export const visaTravelFields = z.object({
  destination_country: z.string().optional(),
  travel_date: dateString.optional(),
  duration_days: z.number().int().min(1).optional(),
  purpose: z.enum(["tourism", "business", "family", "study", "medical"]).optional(),
  applicants_count: z.number().int().min(1).optional(),
  nationality: z.string().optional(),
  residency_status: z.string().optional(),
  documents_status: z.enum(["ready", "partial", "needs_help"]).optional(),
  urgency: z.enum(["normal", "urgent"]).optional(),
});

export const wellnessRetreatFields = z.object({
  retreat_type: z.enum(["detox", "weight", "mental", "antiaging", "spiritual"]).optional(),
  duration_days: z.number().int().min(1).optional(),
  preferred_dates: z.string().optional(),
  people_count: z.number().int().min(1).optional(),
  budget_per_person: z.number().nonnegative().optional(),
  preferred_destination: z.string().optional(),
  health_concerns: z.array(z.string()).optional(),
  previous_experience: z.string().optional(),
});

export const eventPlanningFields = z.object({
  event_type: z.enum(["wedding", "engagement", "birthday", "corporate", "other"]).optional(),
  event_date: z.string().optional(),
  guest_count: z.number().int().min(1).optional(),
  budget_total: z.number().nonnegative().optional(),
  venue_preference: z.string().optional(),
  style: z.enum(["traditional", "modern", "luxury", "fusion"]).optional(),
  religious_requirements: z.string().optional(),
  special_requests: z.string().optional(),
});

export const realEstateFields = z.object({
  service_type: z.enum(["rent", "buy", "investment", "property_management"]).optional(),
  property_type: z.enum(["villa", "apartment", "penthouse", "office", "townhouse"]).optional(),
  preferred_areas: z.array(z.string()).optional(),
  budget_monthly: z.number().nonnegative().optional(),
  budget_total: z.number().nonnegative().optional(),
  size_bedrooms: z.number().int().min(1).optional(),
  size_sqm: z.number().nonnegative().optional(),
  features: z.array(z.string()).optional(),
  move_in_date: dateString.optional(),
  nationality_status: z.string().optional(),
});

export const carCareFields = z.object({
  service_type: z.string().optional(),
  car_make_model: z.string().optional(),
  service_location: z.enum(["at_workshop", "mobile_at_address"]).optional(),
  preferred_date: dateString.optional(),
  preferred_time: z.enum(["morning", "afternoon", "evening"]).optional(),
  additional_services: z.array(z.string()).optional(),
});

// Legal Services — added in Phase 1 as service #24 / Wave-1 #12.
// Confidentiality and document privacy are mandatory; the AI never gives
// advice, only collects intake info for a licensed lawyer.
export const legalServicesFields = z.object({
  issue_type: z
    .enum([
      "contract_review",
      "rental_dispute",
      "employment_dispute",
      "company_formation",
      "nda",
      "poa",
      "trademark",
      "consultation",
      "other",
    ])
    .optional(),
  urgency: z.enum(["normal", "urgent", "emergency"]).optional(),
  jurisdiction: z.string().optional(),
  preferred_language: z.enum(["arabic", "english", "both"]).optional(),
  consultation_type: z.enum(["phone", "in_person", "video", "written"]).optional(),
  is_business: z.boolean().optional(),
  has_documents: z.boolean().optional(),
  documents: z
    .array(
      z.object({
        name: z.string(),
        ref: z.string(),
        mime: z.string().optional(),
      }),
    )
    .optional(),
  confidentiality_acknowledged: z.boolean().optional(),
  short_summary: z.string().max(2000).optional(),
});

// Government / PRO services — Metrash2, MoI, MoFA, PRO transactions.
export const governmentFields = z.object({
  transaction_type: z
    .enum([
      "qid_renewal",
      "metrash_setup",
      "exit_permit",
      "family_visa",
      "work_permit",
      "vehicle",
      "moi_attestation",
      "mofa_attestation",
      "other",
    ])
    .optional(),
  applicant_type: z.enum(["citizen", "resident", "visitor", "company"]).optional(),
  ministry: z.string().optional(),
  required_documents: z.array(z.string()).optional(),
  documents_uploaded: z.boolean().optional(),
  // We deliberately DO NOT collect QID/passport in plaintext through chat.
  // The prompt asks customers to upload as a document instead.
  qid_provided_via_upload: z.boolean().optional(),
  deadline: dateString.optional(),
  notes: z.string().max(2000).optional(),
});

// Translation
export const translationFields = z.object({
  source_language: z.string().optional(),
  target_language: z.string().optional(),
  document_type: z
    .enum([
      "contract",
      "certificate",
      "id_document",
      "academic",
      "medical",
      "legal",
      "marketing",
      "other",
    ])
    .optional(),
  page_count: z.number().int().min(1).optional(),
  word_count: z.number().int().min(1).optional(),
  certified: z.boolean().optional(),
  notarized: z.boolean().optional(),
  deadline: dateString.optional(),
  delivery_method: z.enum(["digital_pdf", "courier", "pickup"]).optional(),
  notes: z.string().max(2000).optional(),
});

// Delivery
export const deliveryFields = z.object({
  pickup_location: z.string().optional(),
  pickup_contact_name: z.string().optional(),
  pickup_contact_phone: z.string().optional(),
  dropoff_location: z.string().optional(),
  dropoff_contact_name: z.string().optional(),
  dropoff_contact_phone: z.string().optional(),
  item_type: z.string().optional(),
  size: z.enum(["envelope", "small", "medium", "large", "xlarge"]).optional(),
  weight_kg: z.number().nonnegative().optional(),
  urgency: z.enum(["scheduled", "same_day", "express", "now"]).optional(),
  fragile: z.boolean().optional(),
  valuable: z.boolean().optional(),
  payment_on_delivery: z.boolean().optional(),
  cod_amount_qar: z.number().nonnegative().optional(),
  preferred_pickup_time: z.string().optional(),
  notes: z.string().max(2000).optional(),
});

// Personal shopping
export const shoppingFields = z.object({
  item: z.string().optional(),
  brand_preference: z.string().optional(),
  budget_min_qar: z.number().nonnegative().optional(),
  budget_max_qar: z.number().nonnegative().optional(),
  size: z.string().optional(),
  color: z.string().optional(),
  quantity: z.number().int().min(1).optional(),
  delivery_location: z.string().optional(),
  is_gift: z.boolean().optional(),
  gift_wrapping: z.boolean().optional(),
  occasion: z.string().optional(),
  // Hold-and-confirm: AI must NEVER buy on the customer's behalf without a
  // human-confirmed go-ahead. This flag captures the customer's intent.
  approval_required: z.boolean().optional(),
  notes: z.string().max(2000).optional(),
});

// Hotel — promoted from generic record to a typed object.
export const hotelFields = z.object({
  destination_city: z.string().optional(),
  check_in_date: dateString.optional(),
  check_out_date: dateString.optional(),
  guests_count: z.number().int().min(1).max(20).optional(),
  rooms_count: z.number().int().min(1).max(20).optional(),
  room_type: z.string().optional(),
  preferred_brand: z.string().optional(),
  budget_per_night_qar: z.number().nonnegative().optional(),
  view: z.string().optional(),
  bed_type: z.string().optional(),
  special_requests: z.string().max(2000).optional(),
});

// Flight — promoted from generic record to a typed object.
export const flightFields = z.object({
  origin: z.string().optional(),
  destination: z.string().optional(),
  departure_date: dateString.optional(),
  return_date: dateString.optional(),
  passengers_count: z.number().int().min(1).max(20).optional(),
  cabin_class: z.enum(["economy", "premium_economy", "business", "first"]).optional(),
  preferred_airline: z.string().optional(),
  flexibility_days: z.number().int().min(0).optional(),
  layovers_acceptable: z.boolean().optional(),
  frequent_flyer_number: z.string().optional(),
  baggage_special: z.string().optional(),
  notes: z.string().max(2000).optional(),
});

// Catalog mapping: service code → Zod schema for its extracted_data.
export const SERVICE_FIELD_SCHEMAS: Record<string, z.ZodTypeAny> = {
  restaurant: restaurantFields,
  luxury_car_rental: luxuryCarRentalFields,
  chauffeur: chauffeurFields,
  yacht_charter: yachtCharterFields,
  private_jet: privateJetFields,
  home_spa: homeSpaFields,
  home_beauty: homeBeautyFields,
  home_healthcare: homeHealthcareFields,
  personal_trainer: personalTrainerFields,
  vip_events: vipEventsFields,
  private_chef: privateChefFields,
  airport_vip: airportVipFields,
  visa_travel: visaTravelFields,
  wellness_retreat: wellnessRetreatFields,
  event_planning: eventPlanningFields,
  real_estate: realEstateFields,
  car_care: carCareFields,
  // Wave-1 prompts hardened in Phase 1:
  hotel: hotelFields,
  flight: flightFields,
  government: governmentFields,
  translation: translationFields,
  delivery: deliveryFields,
  shopping: shoppingFields,
  legal_services: legalServicesFields,
};

export function validateExtractedData(
  serviceCode: string,
  data: unknown,
): { ok: true } | { ok: false; error: string } {
  const schema = SERVICE_FIELD_SCHEMAS[serviceCode];
  if (!schema) return { ok: true };
  const result = schema.safeParse(data ?? {});
  if (result.success) return { ok: true };
  return {
    ok: false,
    error: result.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; "),
  };
}
