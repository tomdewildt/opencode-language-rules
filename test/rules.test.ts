import { describe, expect, it } from "bun:test";
import path from "node:path";

import { RulesDocuments } from "../src/rules.ts";
import type { RulesDocument } from "../src/rules.ts";
import { listFiles, readText } from "./fixtures/directory.ts";
import { buildFakeRulesText } from "./fixtures/document.ts";
import { writeFakeProject } from "./fixtures/project.ts";
import { FakeFileReader } from "./fixtures/service.ts";

const FILE = "/rules/python.md";
const PYTHON: RulesDocument = { file: "/rules/python.md", paths: ["**/*.py", "**/*.pyi"] };
const TYPESCRIPT: RulesDocument = { file: "/rules/typescript.md", paths: ["**/*.{ts,tsx}"] };
const INFRA: RulesDocument = { file: "/rules/infra.md", paths: ["infra/**"] };

describe("RulesDocuments.load", () => {
  it("loads every valid markdown document directly in the directory, sorted by name", async () => {
    // Arrange
    const directory = await writeFakeProject({
      "python.md": buildFakeRulesText(["**/*.py"], "Use pytest."),
      "go.md": buildFakeRulesText(["**/*.go"], "Use table tests."),
      "invalid.md": "No frontmatter.\n",
      "notes.txt": buildFakeRulesText(["**/*.txt"], "Not a rules document."),
      "nested/rust.md": buildFakeRulesText(["**/*.rs"], "Not read: in a subdirectory."),
    });

    // Act
    const documents = (await RulesDocuments.load(directory, listFiles, readText)).getDocuments();

    // Assert
    expect(documents).toEqual([
      { file: path.join(directory, "go.md"), paths: ["**/*.go"] },
      { file: path.join(directory, "python.md"), paths: ["**/*.py"] },
    ]);
  });

  it("loads nothing when the directory does not exist", async () => {
    // Arrange
    const directory = await writeFakeProject({});

    // Act
    const documents = (await RulesDocuments.load(path.join(directory, "missing"), listFiles, readText)).getDocuments();

    // Assert
    expect(documents).toEqual([]);
  });

  it("skips an entry that ends in .md but can't be read", async () => {
    // Arrange
    const directory = await writeFakeProject({ "folder.md/python.md": buildFakeRulesText(["**/*.py"], "") });

    // Act
    const documents = (await RulesDocuments.load(directory, listFiles, readText)).getDocuments();

    // Assert
    expect(documents).toEqual([]);
  });
});

describe("RulesDocuments.getDocumentsForFile", () => {
  it.each([
    ["src/app.py", [PYTHON.file]],
    ["app.pyi", [PYTHON.file]],
    ["src/components/button.tsx", [TYPESCRIPT.file]],
    ["infra/main.ts", [TYPESCRIPT.file, INFRA.file]],
    ["README.md", []],
  ] as const)("finds the documents for %s", (file, expected) => {
    // Act
    const documents = new RulesDocuments([PYTHON, TYPESCRIPT, INFRA], new FakeFileReader().read).getDocumentsForFile(
      file,
    );

    // Assert
    expect(documents.map(({ file }) => file)).toEqual([...expected]);
  });

  it.each([
    ["*.py", "src/app.py", true],
    ["*.{ts,tsx}", "src/button.tsx", true],
    ["src/*.py", "src/app.py", true],
    ["src/*.py", "src/models/app.py", false],
    ["src/*.py", "lib/src/app.py", false],
    ["/app.py", "app.py", true],
    ["/app.py", "src/app.py", false],
    ["docs", "docs/guide.md", true],
    ["docs/", "site/docs/guide.md", true],
    ["src/legacy", "src/legacy/old.py", true],
  ] as const)("matches %s against %s like gitignore", (pattern, file, expected) => {
    // Arrange
    const document: RulesDocument = { file: "/rules/rules.md", paths: [pattern] };

    // Act
    const documents = new RulesDocuments([document], new FakeFileReader().read).getDocumentsForFile(file);

    // Assert
    expect(documents.length === 1).toBe(expected);
  });
});

describe("RulesDocuments.parseDocument", () => {
  it("reads the paths and the content without its frontmatter", () => {
    // Act
    const result = RulesDocuments.parseDocument(
      FILE,
      buildFakeRulesText(["**/*.py", "**/*.pyi"], "# Testing\n\nUse pytest."),
    );

    // Assert
    expect(result).toEqual({ status: "ok", document: PYTHON, content: "# Testing\n\nUse pytest." });
  });

  it("reads a single string as one pattern, braces included", () => {
    // Act
    const result = RulesDocuments.parseDocument(FILE, '---\npaths: "**/*.{py,pyi}"\n---\nUse pytest.\n');

    // Assert
    expect(result).toEqual({
      status: "ok",
      document: { file: FILE, paths: ["**/*.{py,pyi}"] },
      content: "Use pytest.",
    });
  });

  it("accepts Windows line endings", () => {
    // Act
    const result = RulesDocuments.parseDocument(FILE, '---\r\npaths:\r\n  - "**/*.py"\r\n---\r\nUse pytest.\r\n');

    // Assert
    expect(result.status).toBe("ok");
  });

  it.each([
    ["it has no frontmatter", "Use pytest.\n"],
    ["its frontmatter is not closed", '---\npaths: "**/*.py"\nUse pytest.\n'],
    ["its frontmatter is not valid YAML", "---\npaths: [\n---\nUse pytest.\n"],
    ["its frontmatter is not a mapping", "---\n- a\n---\nUse pytest.\n"],
    ["it has no paths", "---\nname: python\n---\nUse pytest.\n"],
    ["its paths are empty", "---\npaths: []\n---\nUse pytest.\n"],
    ["its paths are a blank string", '---\npaths: " "\n---\nUse pytest.\n'],
    ["one of its paths is not a string", '---\npaths:\n  - "**/*.py"\n  - 42\n---\nUse pytest.\n'],
  ] as const)("is invalid when %s", (_case, text) => {
    // Act
    const result = RulesDocuments.parseDocument(FILE, text);

    // Assert
    expect(result.status).toBe("invalid");
  });
});
