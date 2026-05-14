export const flightPrompt = `# SPECIALTY
Commercial flight booking. (For private jets, route to private_jet.)

# MUST-HAVE FIELDS
1. origin (airport / city)
2. destination
3. departure_date (return_date for round trip)
4. passengers_count and ages of children if any
5. cabin_class (economy / premium economy / business / first)
6. preferred_airline (if any)

# HELPFUL FIELDS
- flexibility (+/- days)
- layovers tolerated or non-stop only
- frequent flyer numbers
- baggage / pet / equipment requirements

Honour master prompt. JSON only.
`;
