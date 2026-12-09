import path from "node:path";

import type { RulesDocument, RulesDocuments } from "./rules.ts";

export interface ActivatedRules {
  file: string;
  rulesFile: string;
}

export interface ActiveRules {
  file: string;
  content: string;
}

export class OpencodeLanguageRulesService {
  readonly #documents: RulesDocuments;
  readonly #documentsBySessionID = new Map<string, Set<RulesDocument>>();

  constructor(documents: RulesDocuments) {
    this.#documents = documents;
  }

  async getActiveRules(sessionID: string): Promise<Array<ActiveRules>> {
    const rules: Array<ActiveRules> = [];
    for (const document of this.#documentsBySessionID.get(sessionID) ?? []) {
      const content = await this.#documents.readDocument(document);
      if (content !== undefined) {
        rules.push({ file: document.file, content });
      }
    }
    return rules;
  }

  activateRules(files: ReadonlyArray<string>, sessionID: string, directory: string): Array<ActivatedRules> {
    const activeDocuments = this.#documentsBySessionID.get(sessionID) ?? new Set<RulesDocument>();
    const activated: Array<ActivatedRules> = [];
    for (const file of files) {
      const relativeFile = path.relative(directory, file);
      if (!isInsideDirectory(relativeFile)) {
        continue;
      }

      for (const document of this.#documents.getDocumentsForFile(relativeFile)) {
        if (activeDocuments.has(document)) {
          continue;
        }
        activeDocuments.add(document);
        activated.push({ file: relativeFile, rulesFile: document.file });
      }
    }

    if (activeDocuments.size > 0) {
      this.#documentsBySessionID.set(sessionID, activeDocuments);
    }
    return activated;
  }
}

function isInsideDirectory(relativeFile: string): boolean {
  return (
    relativeFile !== "" &&
    relativeFile !== ".." &&
    !relativeFile.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relativeFile)
  );
}
