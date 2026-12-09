import { RulesDocuments } from "../../src/rules.ts";
import type { FileReader, RulesDocument } from "../../src/rules.ts";
import { OpencodeLanguageRulesService } from "../../src/service.ts";
import type { ActivatedRules, ActiveRules } from "../../src/service.ts";

interface ActivateRulesRequest {
  files: ReadonlyArray<string>;
  sessionID: string;
  directory: string;
}

export class FakeFileReader {
  readonly readRequests: Array<string> = [];
  readonly contentByFile = new Map<string, string>();

  constructor(contentByFile: Readonly<Record<string, string>> = {}) {
    for (const [file, content] of Object.entries(contentByFile)) {
      this.contentByFile.set(file, content);
    }
  }

  readonly read: FileReader = async (file) => {
    this.readRequests.push(file);
    const content = this.contentByFile.get(file);
    if (content === undefined) {
      throw new Error(`ENOENT: no such file, open '${file}'`);
    }
    return content;
  };
}

// The real service, reading its documents through a fake reader.
export function buildFakeService(
  documents: ReadonlyArray<RulesDocument>,
  contentByFile: Readonly<Record<string, string>> = {},
) {
  const reader = new FakeFileReader(contentByFile);
  const service = new OpencodeLanguageRulesService(new RulesDocuments(documents, reader.read));
  return { reader, service };
}

export class FakeOpencodeLanguageRulesService {
  readonly activateRulesRequests: Array<ActivateRulesRequest> = [];
  readonly getActiveRulesRequests: Array<string> = [];
  activatedRules: Array<ActivatedRules> = [];
  activeRules: Array<ActiveRules> = [];
  error: Error | undefined;

  getService(): OpencodeLanguageRulesService {
    return this as unknown as OpencodeLanguageRulesService;
  }

  async getActiveRules(sessionID: string): Promise<Array<ActiveRules>> {
    this.getActiveRulesRequests.push(sessionID);
    if (this.error) {
      throw this.error;
    }
    return this.activeRules;
  }

  activateRules(files: ReadonlyArray<string>, sessionID: string, directory: string): Array<ActivatedRules> {
    this.activateRulesRequests.push({ files, sessionID, directory });
    if (this.error) {
      throw this.error;
    }
    return this.activatedRules;
  }
}
