import { describe, expect, it } from "bun:test";

import type { RulesDocument } from "../src/rules.ts";
import { buildFakeRulesText } from "./fixtures/document.ts";
import { buildFakeService } from "./fixtures/service.ts";

const DIRECTORY = "/project";
const PYTHON: RulesDocument = { file: "/rules/python.md", paths: ["**/*.py"] };
const GO: RulesDocument = { file: "/rules/go.md", paths: ["**/*.go"] };
const TESTS: RulesDocument = { file: "/rules/tests.md", paths: ["**/test_*.py"] };
const DOCUMENTS = [PYTHON, GO, TESTS];

describe("OpencodeLanguageRulesService", () => {
  describe("getActiveRules", () => {
    it("gets the content of the session's active documents, in the order they were activated", async () => {
      // Arrange
      const { service } = buildFakeService(DOCUMENTS, {
        [PYTHON.file]: buildFakeRulesText(["**/*.py"], "Use pytest."),
        [GO.file]: buildFakeRulesText(["**/*.go"], "Use table tests."),
      });
      service.activateRules(["/project/main.go", "/project/app.py"], "session", DIRECTORY);

      // Act
      const rules = await service.getActiveRules("session");

      // Assert
      expect(rules).toEqual([
        { file: GO.file, content: "Use table tests." },
        { file: PYTHON.file, content: "Use pytest." },
      ]);
    });

    it("gets nothing and reads no file for a session without active documents", async () => {
      // Arrange
      const { reader, service } = buildFakeService(DOCUMENTS);

      // Act
      const rules = await service.getActiveRules("session");

      // Assert
      expect(rules).toEqual([]);
      expect(reader.readRequests).toEqual([]);
    });

    it("reads a document again on every call, so an edit applies right away", async () => {
      // Arrange
      const { reader, service } = buildFakeService(DOCUMENTS, {
        [PYTHON.file]: buildFakeRulesText(["**/*.py"], "Use pytest."),
      });
      service.activateRules(["/project/app.py"], "session", DIRECTORY);
      await service.getActiveRules("session");
      reader.contentByFile.set(PYTHON.file, buildFakeRulesText(["**/*.py"], "Use pytest with fakes."));

      // Act
      const rules = await service.getActiveRules("session");

      // Assert
      expect(rules).toEqual([{ file: PYTHON.file, content: "Use pytest with fakes." }]);
    });

    it.each([
      ["has been removed", undefined],
      ["has become invalid", "No frontmatter.\n"],
    ] as const)("skips a document that %s", async (_case, text) => {
      // Arrange
      const { reader, service } = buildFakeService(DOCUMENTS, {
        [GO.file]: buildFakeRulesText(["**/*.go"], "Use table tests."),
      });
      if (text !== undefined) {
        reader.contentByFile.set(PYTHON.file, text);
      }
      service.activateRules(["/project/app.py", "/project/main.go"], "session", DIRECTORY);

      // Act
      const rules = await service.getActiveRules("session");

      // Assert
      expect(rules).toEqual([{ file: GO.file, content: "Use table tests." }]);
    });
  });

  describe("activateRules", () => {
    it("activates every document a file matches, with the file relative to the project", () => {
      // Arrange
      const { service } = buildFakeService(DOCUMENTS);

      // Act
      const activated = service.activateRules(["/project/test/test_app.py", "/project/main.go"], "session", DIRECTORY);

      // Assert
      expect(activated).toEqual([
        { file: "test/test_app.py", rulesFile: PYTHON.file },
        { file: "test/test_app.py", rulesFile: TESTS.file },
        { file: "main.go", rulesFile: GO.file },
      ]);
    });

    it("activates a document once per session", () => {
      // Arrange
      const { service } = buildFakeService(DOCUMENTS);
      service.activateRules(["/project/a.py"], "session", DIRECTORY);

      // Act
      const activatedInSameSession = service.activateRules(["/project/b.py"], "session", DIRECTORY);
      const activatedInNewSession = service.activateRules(["/project/b.py"], "other-session", DIRECTORY);

      // Assert
      expect(activatedInSameSession).toEqual([]);
      expect(activatedInNewSession).toEqual([{ file: "b.py", rulesFile: PYTHON.file }]);
    });

    it.each([
      ["outside the project", "/elsewhere/app.py"],
      ["in the project's parent", "/app.py"],
      ["the project directory itself", "/project"],
    ] as const)("activates nothing for a file %s", (_case, file) => {
      // Arrange
      const { service } = buildFakeService(DOCUMENTS);

      // Act
      const activated = service.activateRules([file], "session", DIRECTORY);

      // Assert
      expect(activated).toEqual([]);
    });

    it("activates a file whose name starts with two dots", () => {
      // Arrange
      const { service } = buildFakeService(DOCUMENTS);

      // Act
      const activated = service.activateRules(["/project/..hidden.py"], "session", DIRECTORY);

      // Assert
      expect(activated).toEqual([{ file: "..hidden.py", rulesFile: PYTHON.file }]);
    });
  });
});
