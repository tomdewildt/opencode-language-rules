import type { OpencodeSessionApi, OpencodeSessionContext } from "../../src/types.ts";

type FakeContextHook = (event: OpencodeSessionContext) => Promise<void> | void;

// Runs every registered context hook in registration order, like opencode does before a model request.
export class FakeOpencodeSessionApi {
  readonly #hooks: Array<FakeContextHook> = [];

  // The registries take the derived opencode type; this fake covers every member they call.
  getApi(): OpencodeSessionApi {
    return this as unknown as OpencodeSessionApi;
  }

  async hook(_name: "context", hook: FakeContextHook): Promise<{ dispose: () => Promise<void> }> {
    this.#hooks.push(hook);
    return {
      dispose: async () => {
        this.#hooks.splice(this.#hooks.indexOf(hook), 1);
      },
    };
  }

  readonly sendContextEvent = async (
    sessionID = "session",
    system: OpencodeSessionContext["system"] = [],
  ): Promise<OpencodeSessionContext["system"]> => {
    const event = {
      sessionID,
      agent: "agent",
      system,
      messages: [],
      options: {},
      tools: {},
    } as unknown as OpencodeSessionContext;
    for (const hook of this.#hooks) {
      await hook(event);
    }
    return event.system;
  };
}
