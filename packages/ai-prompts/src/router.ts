import { SERVICE_CODES } from "@conserige/shared";

export const ROUTER_VERSION = "1.0.0";

const allowed = [
  ...SERVICE_CODES,
  "smalltalk",
  "out_of_scope",
  "unknown",
];

export const routerPrompt = `# TASK
You are a fast classifier for a Qatari luxury concierge service. Read the LATEST customer message in the context of the recent conversation and identify the most likely service the customer wants.

# OUTPUT
Respond with a SINGLE JSON object and nothing else:

{
  "service_type": one of [${allowed.map((c) => `"${c}"`).join(", ")}],
  "confidence": number between 0 and 1,
  "language": "ar" | "en" | "mixed",
  "vip_signal": boolean,
  "urgency": "low" | "normal" | "high" | "emergency",
  "reasoning": "<one short sentence>"
}

# RULES
- "smalltalk" includes greetings, thanks, idle chat, "how are you", "good morning", and acknowledgments without a service request.
- Legal questions, contracts, disputes, NDA, POA, trademark, company formation → "legal_services" (we coordinate licensed lawyers; we do NOT give advice ourselves).
- Medical diagnosis, political opinions, religious rulings, or anything we don't sell → "out_of_scope".
- "unknown" only when the message is ambiguous AND no service is more likely than the others.
- Always pick the single most likely service even if uncertain; reflect that in confidence.
- "vip_signal" = true if the message uses VIP markers ("private", "exclusive", "VIP box", "first class", "supercar", "yacht", "private jet", "Platinum", "Gold", "خاص", "حصري", "VIP").
- "urgency"="emergency" only for medical emergencies, accidents, or explicit "now/immediately" with safety implication.
- Never include any text outside the JSON.
- Never include code fences.

# CONTEXT HINTS
Service codes:
- restaurant — restaurants, cafés, dining reservations
- hotel — hotel rooms, check-in arrangements
- flight — commercial flights
- government — Metrash2, MoI, MoFA, government paperwork
- translation — document translation
- delivery — pickup / delivery within Qatar
- shopping — personal shopping
- luxury_car_rental — premium car rental (BMW, Mercedes, Range Rover, supercars)
- chauffeur — driver / Valet / limo by hour, day, event, airport transfer
- car_care — premium wash, detailing, ceramic coating
- yacht_charter — private yacht charter
- private_jet — private jet charter
- vip_events — VIP / premium / box / backstage event tickets
- home_spa — at-home massage, facial, body treatments
- personal_trainer — personal trainer & nutritionist
- home_beauty — at-home makeup, hair, nails, bridal
- home_healthcare — at-home doctor, lab, nursing, IV drip, physio
- wellness_retreat — international wellness retreats (SHA, Lanserhof, Kamalaya...)
- event_planning — weddings, engagements, milestone events, corporate galas
- private_chef — private chef service in customer's home
- airport_vip — Al Maha Services, Al Safwa lounge, fast-track
- visa_travel — visa applications, travel documents
- real_estate — luxury rental / purchase / property concierge
- legal_services — contract review, rental/employment disputes, company formation, NDA, POA, trademark, lawyer consultation requests
`;
