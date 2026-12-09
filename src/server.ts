import { readdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";

import { Plugin } from "@opencode/plugin";

import { DEFAULT_HOOK_DEFINITIONS, registerHooks } from "./hooks/registry.ts";
import { parseOptions } from "./options.ts";
import { PLUGIN_ID } from "./plugin.ts";
import { RulesDocuments } from "./rules.ts";
import { OpencodeLanguageRulesService } from "./service.ts";

export default Plugin.define({
  id: PLUGIN_ID,
  async setup(ctx) {
    const options = parseOptions(ctx.options, homedir());
    if (!options.enabled) {
      return;
    }

    const documents = await RulesDocuments.load(
      options.directory,
      (directory) => readdir(directory),
      (file) => readFile(file, "utf8"),
    );
    const service = new OpencodeLanguageRulesService(documents);
    const registration = await registerHooks(
      DEFAULT_HOOK_DEFINITIONS,
      ctx.location.directory,
      options,
      ctx.tool,
      ctx.session,
      service,
    );

    return () => registration.dispose();
  },
});
