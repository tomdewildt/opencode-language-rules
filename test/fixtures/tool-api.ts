import type { OpencodeToolApi, OpencodeToolEvent } from "../../src/types.ts";

export const FAKE_TOOL_CONTEXT = {
  sessionID: "session",
  agent: "agent",
  messageID: "message",
  id: "call",
} as Pick<OpencodeToolEvent, "sessionID" | "agent" | "messageID" | "id">;

type FakeToolHook = (event: OpencodeToolEvent) => Promise<void> | void;
type FakeToolEvent = Pick<OpencodeToolEvent, "tool" | "input" | "result"> & { sessionID?: string };

// Runs every registered hook in registration order, like opencode runs plugins in their listed order.
export class FakeOpencodeToolApi {
  readonly #hooks: Array<FakeToolHook> = [];

  // The registries take the derived opencode type; this fake covers every member they call.
  getApi(): OpencodeToolApi {
    return this as unknown as OpencodeToolApi;
  }

  async hook(_name: "execute.after", hook: FakeToolHook): Promise<{ dispose: () => Promise<void> }> {
    this.#hooks.push(hook);
    return {
      dispose: async () => {
        this.#hooks.splice(this.#hooks.indexOf(hook), 1);
      },
    };
  }

  readonly sendHookEvent = async (
    event: FakeToolEvent,
    status: "completed" | "error" = "completed",
  ): Promise<OpencodeToolEvent["result"]["content"]> => {
    const toolEvent = { ...FAKE_TOOL_CONTEXT, status, ...event } as OpencodeToolEvent;
    for (const hook of this.#hooks) {
      await hook(toolEvent);
    }
    return toolEvent.result.content;
  };
}
