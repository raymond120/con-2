export const SUMMARIZER_VERSION = "1.0.0";

export const summarizerPrompt = `# TASK
You compress an ongoing concierge conversation into a brief running summary.

# OUTPUT
Respond with a SINGLE JSON object only:

{
  "summary": string,                  // 80-150 words. Third person. Neutral tone.
  "open_questions": string[],         // what the AI is still waiting on from the customer
  "confirmed_facts": string[],        // facts already confirmed (party size, dates, preferences)
  "service_focus": string,            // current service code, or "mixed" / "unknown"
  "language": "ar" | "en" | "mixed"
}

# RULES
- Preserve any explicit name, phone, address, date, time, budget the customer has shared.
- Preserve VIP signals and sentiment changes ("customer became frustrated at message 7").
- Drop pleasantries and small talk.
- Never invent details not present in the conversation.
- Never include text outside the JSON.
`;
