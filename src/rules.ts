import path from "node:path";

import { isJsonObject, isNonEmptyString } from "./utils.ts";

// A '---' line at the very start, the frontmatter, and the next '---' line.
const FRONTMATTER_PATTERN = /^---\r?\n(?<frontmatter>[\s\S]*?)\r?\n---(?:\r?\n|$)/;

export type DirectoryLister = (directory: string) => Promise<Array<string>>;
export type FileReader = (file: string) => Promise<string>;

export interface RulesDocument {
  file: string;
  paths: ReadonlyArray<string>;
}

export type RulesDocumentParseResult =
  | { status: "ok"; document: RulesDocument; content: string }
  | { status: "invalid"; reason: string };

export class RulesDocuments {
  readonly #documents: ReadonlyArray<RulesDocument>;
  readonly #readFile: FileReader;

  constructor(documents: ReadonlyArray<RulesDocument>, readFile: FileReader) {
    this.#documents = documents;
    this.#readFile = readFile;
  }

  static async load(directory: string, listFiles: DirectoryLister, readFile: FileReader): Promise<RulesDocuments> {
    const names: Array<string> = await listFiles(directory).catch(() => []);
    const documents: Array<RulesDocument> = [];
    for (const name of names.filter((name) => name.endsWith(".md")).toSorted()) {
      const file = path.join(directory, name);
      const text = await readFile(file).catch(() => undefined);
      if (text === undefined) {
        continue;
      }

      const result = RulesDocuments.parseDocument(file, text);
      if (result.status === "ok") {
        documents.push(result.document);
      }
    }
    return new RulesDocuments(documents, readFile);
  }

  getDocuments(): ReadonlyArray<RulesDocument> {
    return this.#documents;
  }

  getDocumentsForFile(file: string): Array<RulesDocument> {
    return this.#documents.filter((document) =>
      document.paths.some((pattern) => RulesDocuments.#matchesPattern(pattern, file)),
    );
  }

  async readDocument(document: RulesDocument): Promise<string | undefined> {
    const text = await this.#readFile(document.file).catch(() => undefined);
    if (text === undefined) {
      return undefined;
    }

    const result = RulesDocuments.parseDocument(document.file, text);
    return result.status === "ok" ? result.content : undefined;
  }

  static parseDocument(file: string, text: string): RulesDocumentParseResult {
    const frontmatter = FRONTMATTER_PATTERN.exec(text);
    if (!frontmatter?.groups) {
      return { status: "invalid", reason: "the document has no frontmatter" };
    }

    const paths = RulesDocuments.#parsePaths(frontmatter.groups.frontmatter);
    if (!paths) {
      return { status: "invalid", reason: "the frontmatter has no valid paths" };
    }

    return {
      status: "ok",
      document: { file, paths },
      content: text.slice(frontmatter[0].length).trim(),
    };
  }

  static #matchesPattern(pattern: string, file: string): boolean {
    // A trailing slash only marks a directory: 'docs/' matches like 'docs'.
    let globPattern = pattern.replace(/\/+$/, "");

    if (globPattern.includes("/")) {
      // A slash anywhere else anchors the pattern to the project directory: '/app.py', 'src/*.py'.
      globPattern = globPattern.replace(/^\/+/, "");
    } else {
      // Without a slash it matches at any depth: '*.py' matches 'src/app.py'.
      globPattern = `**/${globPattern}`;
    }

    // A pattern that matches a directory matches every file inside it: 'docs' matches 'docs/guide.md'.
    const matchesFile = new Bun.Glob(globPattern).match(file);
    const matchesDirectory = new Bun.Glob(`${globPattern}/**`).match(file);
    return matchesFile || matchesDirectory;
  }

  static #parsePaths(frontmatter: string | undefined): Array<string> | undefined {
    const data = RulesDocuments.#parseYaml(frontmatter ?? "");
    const paths = isJsonObject(data) ? data.paths : undefined;
    if (isNonEmptyString(paths)) {
      return [paths];
    }

    const entries: ReadonlyArray<unknown> = Array.isArray(paths) ? paths : [];
    if (entries.length === 0 || !entries.every(isNonEmptyString)) {
      return undefined;
    }
    return entries.filter(isNonEmptyString);
  }

  static #parseYaml(text: string): ReturnType<typeof Bun.YAML.parse> {
    try {
      return Bun.YAML.parse(text);
    } catch {
      return undefined;
    }
  }
}
