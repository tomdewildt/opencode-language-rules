import { afterEach, describe, expect, it } from "bun:test";
import path from "node:path";

import { buildFakeRulesText } from "./fixtures/document.ts";
import { writeFakeProject } from "./fixtures/project.ts";
import { disposeServers, registerFakeServer, registerFakeServerWithRules } from "./fixtures/server.ts";

const RULES = {
  "python.md": buildFakeRulesText(["*.py"], "Use pytest."),
  "go.md": buildFakeRulesText(["*.go"], "Use table tests."),
  "always.md": "No paths, so never active.\n",
};
const READ_EVENT = { tool: "read", input: { path: "src/app.py" }, result: { output: {}, content: "1: import os" } };
const WRITE_EVENT = { tool: "write", input: { path: "main.go" }, result: { output: {}, content: "Wrote main.go." } };

describe("server", () => {
  afterEach(disposeServers);

  it("adds the rules to the next request after the agent reads a matching file", async () => {
    // Arrange
    const { rulesDirectory, sendHookEvent, sendContextEvent } = await registerFakeServerWithRules(RULES);

    // Act
    const content = await sendHookEvent({ ...READ_EVENT });
    const system = await sendContextEvent();

    // Assert
    expect(content).toBe("1: import os");
    expect(system).toEqual([
      {
        type: "text",
        text: `<language-rules hook="tomdewildt.language-rules" rules="${path.join(rulesDirectory, "python.md")}">\nUse pytest.\n</language-rules>`,
      },
    ]);
  });

  it("asks the model to check its first edit of a new file against the rules it activated", async () => {
    // Arrange
    const { rulesDirectory, sendHookEvent, sendContextEvent } = await registerFakeServerWithRules(RULES);

    // Act
    const firstContent = await sendHookEvent({ ...WRITE_EVENT });
    const secondContent = await sendHookEvent({ ...WRITE_EVENT });
    const system = await sendContextEvent();

    // Assert
    expect(firstContent).toBe(
      "Wrote main.go.\n\n" +
        `<language-rules hook="tomdewildt.language-rules" file="main.go" rules="${path.join(rulesDirectory, "go.md")}">\n` +
        "These rules were added to your instructions. Check this edit against them.\n" +
        "</language-rules>",
    );
    expect(secondContent).toBe("Wrote main.go.");
    expect(system).toEqual([
      {
        type: "text",
        text: `<language-rules hook="tomdewildt.language-rules" rules="${path.join(rulesDirectory, "go.md")}">\nUse table tests.\n</language-rules>`,
      },
    ]);
  });

  it("keeps the rules of one session out of another", async () => {
    // Arrange
    const { sendHookEvent, sendContextEvent } = await registerFakeServerWithRules(RULES);
    await sendHookEvent({ ...READ_EVENT });

    // Act
    const system = await sendContextEvent("other-session");

    // Assert
    expect(system).toEqual([]);
  });

  it("adds nothing when the plugin is disabled", async () => {
    // Arrange
    const { sendHookEvent, sendContextEvent } = await registerFakeServerWithRules(RULES, { enabled: false });

    // Act
    const content = await sendHookEvent({ ...WRITE_EVENT });
    const system = await sendContextEvent();

    // Assert
    expect(content).toBe("Wrote main.go.");
    expect(system).toEqual([]);
  });

  it("adds nothing when the rules directory does not exist", async () => {
    // Arrange
    const projectDirectory = await writeFakeProject({ "src/app.py": "import os\n" });
    const { sendHookEvent, sendContextEvent } = await registerFakeServer(projectDirectory, {
      directory: `${projectDirectory}/missing`,
    });

    // Act
    await sendHookEvent({ ...READ_EVENT });
    const system = await sendContextEvent();

    // Assert
    expect(system).toEqual([]);
  });
});
