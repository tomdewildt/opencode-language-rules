import { describe, expect, it } from "bun:test";

import { registerFakeHooks } from "../fixtures/hooks.ts";

const NOTE =
  '<language-rules hook="tomdewildt.language-rules" file="src/a.py" rules="/rules/python.md">\n' +
  "These rules were added to your instructions. Check this edit against them.\n" +
  "</language-rules>";

describe("registerHooks", () => {
  it("appends a block for each document an edit activated", async () => {
    // Arrange
    const { service, sendHookEvent } = await registerFakeHooks();
    service.activatedRules = [{ file: "src/a.py", rulesFile: "/rules/python.md" }];

    // Act
    const content = await sendHookEvent({
      tool: "edit",
      input: { path: "src/a.py" },
      result: { output: {}, content: "Edited." },
    });

    // Assert
    expect(content).toBe(`Edited.\n\n${NOTE}`);
    expect(service.activateRulesRequests).toEqual([
      { files: ["/project/src/a.py"], sessionID: "session", directory: "/project" },
    ]);
  });

  it.each([
    ["read", { path: "src/a.py" }, {}, undefined, ["/project/src/a.py"]],
    ["edit", { path: "src/a.py" }, {}, undefined, ["/project/src/a.py"]],
    ["write", { path: "src/a.py" }, { target: "/project/src/b.py" }, undefined, ["/project/src/b.py"]],
    ["write", { path: "src/a.py" }, {}, undefined, ["/project/src/a.py"]],
    [
      "patch",
      {},
      {},
      {
        files: [
          { file: "src/a.py", status: "added" },
          { file: "src/b.py", status: "modified" },
          { file: "src/c.py", status: "deleted" },
        ],
      },
      ["/project/src/a.py", "/project/src/b.py"],
    ],
  ] as const)(
    "activates the rules for the files a %s touched",
    async (tool, input, output, metadata, expectedFiles) => {
      // Arrange
      const { service, sendHookEvent } = await registerFakeHooks();

      // Act
      await sendHookEvent({ tool, input, result: { output, metadata, content: "" } });

      // Assert
      expect(service.activateRulesRequests.map(({ files }) => files)).toEqual([expectedFiles]);
    },
  );

  it("appends nothing after a read, because the model sees the rules before it edits", async () => {
    // Arrange
    const { service, sendHookEvent } = await registerFakeHooks();
    service.activatedRules = [{ file: "src/a.py", rulesFile: "/rules/python.md" }];

    // Act
    const content = await sendHookEvent({
      tool: "read",
      input: { path: "src/a.py" },
      result: { output: {}, content: "1: import os" },
    });

    // Assert
    expect(content).toBe("1: import os");
  });

  it("appends one block per activation, each as its own text part", async () => {
    // Arrange
    const { service, sendHookEvent } = await registerFakeHooks();
    service.activatedRules = [
      { file: "src/a.py", rulesFile: "/rules/python.md" },
      { file: "main.go", rulesFile: "/rules/go.md" },
    ];

    // Act
    const content = await sendHookEvent({
      tool: "patch",
      input: {},
      result: {
        output: {},
        metadata: { files: [{ file: "src/a.py", status: "added" }] },
        content: [{ type: "text", text: "Patched." }],
      },
    });

    // Assert
    expect(content).toEqual([
      { type: "text", text: "Patched." },
      { type: "text", text: NOTE },
      {
        type: "text",
        text:
          '<language-rules hook="tomdewildt.language-rules" file="main.go" rules="/rules/go.md">\n' +
          "These rules were added to your instructions. Check this edit against them.\n" +
          "</language-rules>",
      },
    ]);
  });

  it("escapes the attributes of the tool result block", async () => {
    // Arrange
    const { service, sendHookEvent } = await registerFakeHooks();
    service.activatedRules = [{ file: 'src/a "&<b>".py', rulesFile: "/rules/py&<.md" }];

    // Act
    const content = await sendHookEvent({
      tool: "edit",
      input: { path: 'src/a "&<b>".py' },
      result: { output: {}, content: "" },
    });

    // Assert
    expect(content).toContain('file="src/a &quot;&amp;&lt;b>&quot;.py" rules="/rules/py&amp;&lt;.md"');
  });

  it("escapes the attributes of the system part", async () => {
    // Arrange
    const { service, sendContextEvent } = await registerFakeHooks();
    service.activeRules = [{ file: '/rules/"a&<".md', content: "Use pytest." }];

    // Act
    const system = await sendContextEvent();

    // Assert
    expect(system[0]?.text).toContain('rules="/rules/&quot;a&amp;&lt;&quot;.md"');
  });

  it.each([
    ["the tool failed", { tool: "edit", status: "error" }, {}],
    ["the tool touches no files", { tool: "bash", status: "completed" }, {}],
    ["the hook is disabled", { tool: "edit", status: "completed" }, { hooks: { edit: { disabled: true } } }],
  ] as const)("activates nothing when %s", async (_case, { tool, status }, rawOptions) => {
    // Arrange
    const { service, sendHookEvent } = await registerFakeHooks(rawOptions);

    // Act
    await sendHookEvent({ tool, input: { path: "src/a.py" }, result: { output: {}, content: "" } }, status);

    // Assert
    expect(service.activateRulesRequests).toEqual([]);
  });

  it("keeps the tool's result when activating fails", async () => {
    // Arrange
    const { service, sendHookEvent } = await registerFakeHooks();
    service.error = new Error("Unexpected failure");

    // Act
    const content = await sendHookEvent({
      tool: "edit",
      input: { path: "src/a.py" },
      result: { output: {}, content: "Edited." },
    });

    // Assert
    expect(content).toBe("Edited.");
  });

  it("appends one system part per active document after the existing ones", async () => {
    // Arrange
    const { service, sendContextEvent } = await registerFakeHooks();
    service.activeRules = [
      { file: "/rules/python.md", content: "Use pytest." },
      { file: "/rules/go.md", content: "Use table tests." },
    ];

    // Act
    const system = await sendContextEvent("session", [{ type: "text", text: "You are a coding agent." }]);

    // Assert
    expect(system).toEqual([
      { type: "text", text: "You are a coding agent." },
      {
        type: "text",
        text:
          '<language-rules hook="tomdewildt.language-rules" rules="/rules/python.md">\n' +
          "Use pytest.\n" +
          "</language-rules>",
      },
      {
        type: "text",
        text:
          '<language-rules hook="tomdewildt.language-rules" rules="/rules/go.md">\n' +
          "Use table tests.\n" +
          "</language-rules>",
      },
    ]);
    expect(service.getActiveRulesRequests).toEqual(["session"]);
  });

  it.each([
    ["reading the rules fails", {}, new Error("Unexpected failure")],
    ["the hook is disabled", { hooks: { context: { disabled: true } } }, undefined],
  ] as const)("leaves the system prompt untouched when %s", async (_case, rawOptions, error) => {
    // Arrange
    const { service, sendContextEvent } = await registerFakeHooks(rawOptions);
    service.activeRules = [{ file: "/rules/python.md", content: "Use pytest." }];
    service.error = error;

    // Act
    const system = await sendContextEvent("session", [{ type: "text", text: "You are a coding agent." }]);

    // Assert
    expect(system).toEqual([{ type: "text", text: "You are a coding agent." }]);
  });

  it("unregisters every hook on dispose", async () => {
    // Arrange
    const { service, registration, sendHookEvent, sendContextEvent } = await registerFakeHooks();

    // Act
    await registration.dispose();
    await sendHookEvent({ tool: "read", input: { path: "src/a.py" }, result: { output: {}, content: "" } });
    await sendContextEvent();

    // Assert
    expect(service.activateRulesRequests).toEqual([]);
    expect(service.getActiveRulesRequests).toEqual([]);
  });
});
