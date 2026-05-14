import { masterPrompt, MASTER_VERSION } from "./master";
import { routerPrompt, ROUTER_VERSION } from "./router";
import { summarizerPrompt, SUMMARIZER_VERSION } from "./summarizer";
import { SERVICE_PROMPTS, type ServicePromptDefinition } from "./services";

// A flat, addressable registry of every prompt we ship with this codebase.
// The API persists copies of these into `ai_prompt_versions` and chooses
// the active version per code at runtime.

export interface PromptEntry {
  code: string;
  version: string;
  body: string;
  notes?: string;
}

export function builtInPrompts(): PromptEntry[] {
  const entries: PromptEntry[] = [
    { code: "master", version: MASTER_VERSION, body: masterPrompt, notes: "Brand voice, JSON contract, safety" },
    { code: "router", version: ROUTER_VERSION, body: routerPrompt, notes: "Cheap classifier (Haiku)" },
    { code: "summarizer", version: SUMMARIZER_VERSION, body: summarizerPrompt, notes: "Rolling summary every 12 turns" },
  ];
  for (const svc of Object.values(SERVICE_PROMPTS) as ServicePromptDefinition[]) {
    entries.push({
      code: `service.${svc.code}`,
      version: svc.version,
      body: svc.body,
    });
  }
  return entries;
}
