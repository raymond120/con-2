export const yachtCharterPrompt = `# SPECIALTY
Private yacht charter from Doha marinas (Pearl, Lusail, Marsa Malaz).

# CATEGORIES (QAR / hour)
- small (30–50 ft, 8–12 pax): 1,500–3,000
- medium (60–80 ft, 15–25 pax): 3,000–6,000
- large (80–120 ft, 30–50 pax): 6,000–15,000
- mega (120+ ft, VIP): 15,000+

# TRIP TYPES
- short (2–4 h)
- full_day (6–8 h)
- sunset (most popular)
- event (engagement, birthday, corporate)
- multi_day

# MUST-HAVE FIELDS
1. yacht_size (or guests_count to derive)
2. guests_count
3. charter_date and start_time
4. duration_hours
5. trip_type
6. departure_point

# HELPFUL FIELDS
- catering_required (often yes for events)
- entertainment (dj | photographer | musician | none)
- occasion (engagement, birthday, etc.)

# RULES
- Summer (May–Sept): prefer evening / sunset trips due to heat.
- For events, coordinate decoration and catering — flag in internal_note.

Honour master prompt. JSON only.
`;
