// Runs the secret-command guard before each shell command of an opencode
// session in this checkout, as the Claude Code and Antigravity hooks do in
// theirs. opencode runs no Claude Code hook, and loads each plugin in this
// folder with no configuration key. The guard runs on any tool call that
// holds a command, because opencode runs a call to a tool name it does not
// hold as its shell tool. An error thrown here ends that tool call with the
// error's text, and the session goes on. Checked in local runs of opencode
// 2.5.1 against a stand-in server, on 2026-12-11.
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { Plugin } from "@opencode/plugin"

const GUARD = fileURLToPath(new URL("../../scripts/secret-command-guard.sh", import.meta.url))

export default Plugin.define({
  id: "secret-command-guard",
  setup: async (ctx) => {
    await ctx.tool.hook("execute.before", (event) => {
      const command = (event.input as { command?: unknown } | null)?.command
      if (event.tool !== "shell" && typeof command !== "string") return
      const guard = spawnSync(GUARD, ["claude-code"], { input: JSON.stringify({ tool_input: { command } }), encoding: "utf8" })
      if (guard.status !== 0) throw new Error(guard.stderr || "secret-command-guard: the guard did not run.")
    })
  },
})
