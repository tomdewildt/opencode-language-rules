# OpenCode Language Rules

[![Version](https://img.shields.io/npm/v/@tomdewildt/opencode-language-rules)](https://www.npmjs.com/package/@tomdewildt/opencode-language-rules)
[![Build](https://img.shields.io/github/actions/workflow/status/tomdewildt/opencode-language-rules/ci.yml?branch=master&label=build)](https://github.com/tomdewildt/opencode-language-rules/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/actions/workflow/status/tomdewildt/opencode-language-rules/cd.yml?label=release)](https://github.com/tomdewildt/opencode-language-rules/actions/workflows/cd.yml)
[![License](https://img.shields.io/github/license/tomdewildt/opencode-language-rules)](https://github.com/tomdewildt/opencode-language-rules/blob/master/LICENSE)

Plugin for [OpenCode](https://opencode.ai/) v2 that adds a rules document to the system prompt once the agent reads or edits a file it covers.

# How To Run

Prerequisites:

- mise version `2025.1.0` or later
- bun version `1.4.0` or later
- opencode version `2.0.0` or later

### Development

1. Run `mise run init` to initialize the environment.
2. Run `mise run test` to run the tests.
3. Run `mise run build` to bundle the plugin into `dist/`.

# How To Use

List the plugin last, so its block comes after other plugins' notes:

```json
{
  "plugins": ["@tomdewildt/opencode-lsp", "@tomdewildt/opencode-language-rules"]
}
```

### Configuration

| Option    | Default                     | Description                                                 |
| --------- | --------------------------- | ----------------------------------------------------------- |
| enabled   | `true`                      | Set to `false` to turn the plugin off.                      |
| directory | `~/.config/opencode/rules/` | Where the rules documents are read from.                    |
| hooks     | `{}`                        | Per-hook overrides, e.g. `{ "edit": { "disabled": true } }` |

### Rules Documents

Each Markdown file in the directory is one document. Its `paths` take [.gitignore patterns](https://git-scm.com/docs/gitignore#_pattern_format) relative to the project, braces included. A document without them is skipped.

```markdown
---
paths: ["*.py", "*.pyi"]
---

- Use pytest, with fakes over mocks.
```

New documents and `paths` changes apply after a restart; content changes apply on the next request.

### Hooks

| Hook    | Tools                    | Description                                                                       |
| ------- | ------------------------ | --------------------------------------------------------------------------------- |
| read    | `read`                   | Activates the documents that match the file                                       |
| edit    | `edit`, `write`, `patch` | Activates the documents that match the files and asks the model to check its edit |
| context | (every model request)    | Adds the session's active documents to the system prompt                          |

The hooks depend on each other: without `context` the rules never reach the model, without `read` and `edit` nothing activates.

Each active document goes into the system prompt in its own block:

```
<language-rules hook="tomdewildt.language-rules" rules="/Users/you/.config/opencode/rules/python.md">
# Python Rules

- Use pytest, with fakes over mocks.
</language-rules>
```

When an edit activates a document, the tool result gets:

```
<language-rules hook="tomdewildt.language-rules" file="src/app.py" rules="/Users/you/.config/opencode/rules/python.md">
These rules were added to your instructions. Check this edit against them.
</language-rules>
```

# References

[Bun Docs](https://bun.sh/docs)

[OpenCode Docs](https://opencode.ai/docs/)

[OpenCode Plugins Docs](https://opencode.ai/docs/plugins/)
