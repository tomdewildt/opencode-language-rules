import { DEFAULT_HOOK_DEFINITIONS, registerHooks } from "../../src/hooks/registry.ts";
import { parseOptions } from "../../src/options.ts";
import { FakeOpencodeLanguageRulesService } from "./service.ts";
import { FakeOpencodeSessionApi } from "./session-api.ts";
import { FakeOpencodeToolApi } from "./tool-api.ts";

export async function registerFakeHooks(rawOptions: unknown = {}) {
  const service = new FakeOpencodeLanguageRulesService();
  const toolApi = new FakeOpencodeToolApi();
  const sessionApi = new FakeOpencodeSessionApi();
  const registration = await registerHooks(
    DEFAULT_HOOK_DEFINITIONS,
    "/project",
    parseOptions(rawOptions, "/home"),
    toolApi.getApi(),
    sessionApi.getApi(),
    service.getService(),
  );
  return {
    service,
    registration,
    sendHookEvent: toolApi.sendHookEvent,
    sendContextEvent: sessionApi.sendContextEvent,
  };
}
