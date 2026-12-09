import { PLUGIN_ID } from "../plugin.ts";
import type { ActivatedRules, ActiveRules } from "../service.ts";

export function formatRulesNote({ file, rulesFile }: ActivatedRules): string {
  return (
    `<language-rules hook="${PLUGIN_ID}" file="${formatAttributeValue(file)}" rules="${formatAttributeValue(rulesFile)}">\n` +
    "These rules were added to your instructions. Check this edit against them.\n" +
    "</language-rules>"
  );
}

export function formatRulesSection({ file, content }: ActiveRules): string {
  return (
    `<language-rules hook="${PLUGIN_ID}" rules="${formatAttributeValue(file)}">\n` +
    `${content}\n` +
    "</language-rules>"
  );
}

function formatAttributeValue(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}
