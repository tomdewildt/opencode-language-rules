import type { ToolHookDefinition } from "../hook.ts";
import { findToolString } from "../hook.ts";

export const read: ToolHookDefinition = {
  name: "read",
  api: "tool",
  toolNames: ["read"],
  findFiles: ({ input }) => [findToolString(input, "path")],
  sendRequest: async (files, event, directory, service) => {
    service.activateRules(files, event.sessionID, directory);
  },
};
