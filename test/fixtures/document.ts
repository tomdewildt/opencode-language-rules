export function buildFakeRulesText(paths: ReadonlyArray<string>, content: string): string {
  const pathLines = paths.map((pattern) => `  - "${pattern}"\n`).join("");
  return `---\npaths:\n${pathLines}---\n\n${content}\n`;
}
