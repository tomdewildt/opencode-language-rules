import path from "node:path";

import { isJsonObject } from "./utils.ts";

const DEFAULT_RELATIVE_DIRECTORY = ".config/opencode/rules";

export interface OpencodeLanguageRulesHookOverride {
  disabled?: boolean;
}

export interface OpencodeLanguageRulesOptions {
  enabled: boolean;
  directory: string;
  hooks: ReadonlyMap<string, OpencodeLanguageRulesHookOverride>;
}

export function parseOptions(raw: unknown, homeDirectory: string): OpencodeLanguageRulesOptions {
  const options = isJsonObject(raw) ? raw : {};

  return {
    enabled: options.enabled !== false,
    directory: parseDirectory(options.directory, homeDirectory),
    hooks: parseHookOverrides(options.hooks),
  };
}

function parseDirectory(value: unknown, homeDirectory: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    return path.join(homeDirectory, DEFAULT_RELATIVE_DIRECTORY);
  }
  // '~' is a shell convention, so node:fs would take it literally; relative paths resolve against the home directory.
  if (value === "~" || value.startsWith("~/")) {
    return path.join(homeDirectory, value.slice(1));
  }
  return path.resolve(homeDirectory, value);
}

function parseHookOverrides(value: unknown): ReadonlyMap<string, OpencodeLanguageRulesHookOverride> {
  const overrides = new Map<string, OpencodeLanguageRulesHookOverride>();
  for (const [name, entry] of Object.entries(isJsonObject(value) ? value : {})) {
    if (isJsonObject(entry)) {
      overrides.set(name, { disabled: entry.disabled === true });
    }
  }
  return overrides;
}
