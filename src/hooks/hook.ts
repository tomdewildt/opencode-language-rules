import type { OpencodeLanguageRulesService } from "../service.ts";
import type { OpencodeSessionContext, OpencodeToolEvent } from "../types.ts";
import { isJsonObject } from "../utils.ts";

export interface SessionHookDefinition {
  name: string;
  api: "session";
  sendRequest(event: OpencodeSessionContext, service: OpencodeLanguageRulesService): Promise<void>;
}

export interface ToolHookDefinition {
  name: string;
  api: "tool";
  toolNames: ReadonlyArray<string>;
  findFiles(event: OpencodeToolEvent): Array<string | undefined>;
  sendRequest(
    files: Array<string>,
    event: OpencodeToolEvent,
    directory: string,
    service: OpencodeLanguageRulesService,
  ): Promise<void>;
}

export type HookDefinition = SessionHookDefinition | ToolHookDefinition;

export function findToolString(toolData: unknown, key: string): string | undefined {
  const value = isJsonObject(toolData) ? toolData[key] : undefined;
  return typeof value === "string" ? value : undefined;
}
