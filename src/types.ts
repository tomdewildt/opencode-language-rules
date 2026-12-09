// The plugin package does not export these types from its entry, so they are derived from the plugin context.
import type { Plugin as ServerPlugin } from "@opencode/plugin";
import type { SessionContext } from "@opencode/plugin/promise/session";

export type OpencodeSessionApi = ServerPlugin.Context["session"];

export type OpencodeSessionContext = SessionContext;

export type OpencodeToolApi = ServerPlugin.Context["tool"];

export type OpencodeToolEvent = Extract<Parameters<Parameters<OpencodeToolApi["hook"]>[1]>[0], { status: "completed" }>;
