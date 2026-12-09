import plugin from "../../src/server.ts";
import { writeFakeProject } from "./project.ts";
import { FakeOpencodeSessionApi } from "./session-api.ts";
import { FakeOpencodeToolApi } from "./tool-api.ts";

const SERVER_CLEANUPS: Array<() => Promise<void> | void> = [];

export async function registerFakeServer(projectDirectory: string, rawOptions: unknown = {}) {
  const toolApi = new FakeOpencodeToolApi();
  const sessionApi = new FakeOpencodeSessionApi();

  const cleanup = await plugin.setup({
    location: { directory: projectDirectory },
    options: rawOptions,
    tool: toolApi.getApi(),
    session: sessionApi.getApi(),
  } as unknown as Parameters<typeof plugin.setup>[0]);
  if (cleanup) {
    SERVER_CLEANUPS.push(cleanup);
  }
  return { sendHookEvent: toolApi.sendHookEvent, sendContextEvent: sessionApi.sendContextEvent };
}

// A project with one Python file, and a rules directory with these documents.
export async function registerFakeServerWithRules(
  rulesTextByFile: Readonly<Record<string, string>>,
  rawOptions: Readonly<{ enabled?: boolean }> = {},
) {
  const projectDirectory = await writeFakeProject({ "src/app.py": "import os\n" });
  const rulesDirectory = await writeFakeProject(rulesTextByFile);
  const server = await registerFakeServer(projectDirectory, { directory: rulesDirectory, ...rawOptions });
  return { ...server, rulesDirectory };
}

export async function disposeServers(): Promise<void> {
  await Promise.all(SERVER_CLEANUPS.splice(0).map((cleanup) => cleanup()));
}
