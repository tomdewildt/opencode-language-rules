import { formatRulesSection } from "../format.ts";
import type { SessionHookDefinition } from "../hook.ts";

export const context: SessionHookDefinition = {
  name: "context",
  api: "session",
  sendRequest: async (event, service) => {
    const rules = await service.getActiveRules(event.sessionID);
    event.system.push(
      ...rules.map((activeRules) => ({ type: "text" as const, text: formatRulesSection(activeRules) })),
    );
  },
};
