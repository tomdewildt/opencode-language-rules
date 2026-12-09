import path from "node:path";

import type { OpencodeLanguageRulesOptions } from "../options.ts";
import type { OpencodeLanguageRulesService } from "../service.ts";
import type { OpencodeSessionApi, OpencodeToolApi } from "../types.ts";
import { context } from "./definitions/context.ts";
import { edit } from "./definitions/edit.ts";
import { read } from "./definitions/read.ts";
import type { HookDefinition, SessionHookDefinition, ToolHookDefinition } from "./hook.ts";

export const DEFAULT_HOOK_DEFINITIONS: ReadonlyArray<HookDefinition> = [context, edit, read];

type Registration = Awaited<ReturnType<OpencodeToolApi["hook"]>>;

export async function registerHooks(
  definitions: ReadonlyArray<HookDefinition>,
  directory: string,
  options: OpencodeLanguageRulesOptions,
  toolApi: OpencodeToolApi,
  sessionApi: OpencodeSessionApi,
  service: OpencodeLanguageRulesService,
): Promise<Registration> {
  const enabledDefinitions = definitions.filter((definition) => !options.hooks.get(definition.name)?.disabled);
  const toolDefinitions = enabledDefinitions.filter((definition) => definition.api === "tool");
  const sessionDefinitions = enabledDefinitions.filter((definition) => definition.api === "session");

  const pendingRegistrations = sessionDefinitions.map((definition) =>
    registerSessionHook(definition, sessionApi, service),
  );
  if (toolDefinitions.length > 0) {
    pendingRegistrations.push(registerToolHooks(toolDefinitions, directory, toolApi, service));
  }
  const registrations = await Promise.all(pendingRegistrations);

  return {
    dispose: async () => {
      await Promise.all(registrations.map((registration) => registration.dispose()));
    },
  };
}

function registerSessionHook(
  definition: SessionHookDefinition,
  api: OpencodeSessionApi,
  service: OpencodeLanguageRulesService,
): Promise<Registration> {
  return api.hook("context", async (event) => {
    try {
      await definition.sendRequest(event, service);
    } catch {
      // The rules are best effort, never fail the request they would be added to.
    }
  });
}

function registerToolHooks(
  definitions: ReadonlyArray<ToolHookDefinition>,
  directory: string,
  api: OpencodeToolApi,
  service: OpencodeLanguageRulesService,
): Promise<Registration> {
  return api.hook("execute.after", async (event) => {
    if (event.status !== "completed") {
      return;
    }

    const matchingDefinitions = definitions.filter((definition) => definition.toolNames.includes(event.tool));
    for (const definition of matchingDefinitions) {
      const files = definition
        .findFiles(event)
        .filter((file) => typeof file === "string")
        .map((file) => path.resolve(directory, file));
      if (files.length === 0) {
        continue;
      }

      try {
        await definition.sendRequest(files, event, directory, service);
      } catch {
        // The rules are best effort, never fail the tool call that triggered them.
      }
    }
  });
}
