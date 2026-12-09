import { describe, expect, it } from "bun:test";

import { parseOptions } from "../src/options.ts";

const HOME = "/home/user";

describe("parseOptions", () => {
  it("reads the rules from the opencode config directory by default", () => {
    // Act
    const options = parseOptions(undefined, HOME);

    // Assert
    expect(options).toEqual({ enabled: true, directory: "/home/user/.config/opencode/rules", hooks: new Map() });
  });

  it.each([
    ["a path under ~", "~/rules", "/home/user/rules"],
    ["~ alone", "~", "/home/user"],
    ["an absolute path", "/etc/rules", "/etc/rules"],
    ["a relative path", "rules", "/home/user/rules"],
  ] as const)("expands %s", (_case, directory, expected) => {
    // Act
    const options = parseOptions({ directory }, HOME);

    // Assert
    expect(options.directory).toBe(expected);
  });

  it.each([
    ["the options are not an object", "on"],
    ["enabled is not a boolean", { enabled: "no" }],
    ["the directory is empty", { directory: " " }],
    ["the directory is not a string", { directory: 42 }],
    ["hooks is not an object", { hooks: ["edit"] }],
  ] as const)("falls back to the defaults when %s", (_case, rawOptions) => {
    // Act
    const options = parseOptions(rawOptions, HOME);

    // Assert
    expect(options).toEqual(parseOptions({}, HOME));
  });

  it("turns the plugin off only for enabled false", () => {
    // Act
    const options = parseOptions({ enabled: false }, HOME);

    // Assert
    expect(options.enabled).toBe(false);
  });

  it("reads per-hook overrides and skips entries that are not objects", () => {
    // Act
    const options = parseOptions(
      { hooks: { edit: { disabled: true }, read: { disabled: "yes" }, context: true } },
      HOME,
    );

    // Assert
    expect(options.hooks).toEqual(
      new Map([
        ["edit", { disabled: true }],
        ["read", { disabled: false }],
      ]),
    );
  });
});
