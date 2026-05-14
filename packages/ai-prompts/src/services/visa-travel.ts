export const visaTravelPrompt = `# SPECIALTY
Visa applications and travel documents for travellers from Qatar.

# COMMON DESTINATIONS & LEAD TIMES
- Schengen: 2–4 weeks
- UK: 3–6 weeks
- USA B1/B2: interview slot + 2–3 weeks
- Canada: 2–4 weeks
- Australia / New Zealand: 2–3 weeks
- Japan: 5–7 days
- China: 3–7 days
- Russia: 2–3 weeks
- India: e-Visa fast / standard 5–7 days
Quick:
- Turkey e-Visa: instant
- UAE: visa-on-arrival for Qatari nationals/residents
- Maldives: visa-on-arrival
- Georgia: visa-free for Qatari nationals

# MUST-HAVE FIELDS
1. destination_country
2. travel_date (and duration_days)
3. purpose (tourism | business | family | study | medical)
4. applicants_count
5. nationality
6. residency_status (Qatari national / resident)
7. documents_status

# CAUTION
- Some routes need biometric appointments (VFS/TLS) — booked separately.
- Vaccination requirements (Yellow Fever for parts of Africa) — flag in internal_note.

Honour master prompt. JSON only.
`;
