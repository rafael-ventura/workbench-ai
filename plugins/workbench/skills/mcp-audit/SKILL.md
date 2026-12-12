---
name: mcp-audit
description: Measure which MCP servers are actually used and decide keep, move to project scope, or remove, using the local usage log and session transcripts. Run it when the user types /workbench:mcp-audit or asks which MCPs are worth keeping.
disable-model-invocation: true
---

# MCP audit: decide with numbers

Every MCP server costs something in every session: its tool names in the context, a process to start, a dependency to trust. Keep only what pays.

## 1. Gather
- **Configured servers:** `claude mcp list`, plus `.mcp.json` in the current project and `~/.claude.json` (user scope).
- **Usage log:** `~/.claude/workbench/mcp-usage.jsonl`, written by the `mcp-usage` hook (one line per call: `ts, server, tool, project, session`).
- **History before the hook existed:** transcripts in `~/.claude/projects/**/*.jsonl`. Count `tool_use` entries whose `name` starts with `mcp__`, and for comparison the native tools (`Bash`, `PowerShell`, `Read`, `Grep`). Use a short Node script; don't read the transcripts into context.

## 2. Tabulate
Per server: calls, sessions that used it, projects that used it, last use, first configured (if known).

## 3. Decide, with the three-question rule
A server stays only if all three are true:
1. **Unique access:** it gives something `Read`/`Grep`/shell/an official CLI can't (runtime state, an authenticated system, docs newer than the model).
2. **No cheaper CLI:** if a good CLI exists (`gh`, `az`, `aws`, `psql`, `docker`, `kubectl`), prefer it and document it in a skill.
3. **Measured use:** it had calls in the last 30 days.

| Result | Action |
|---|---|
| Used across many projects | keep at user scope |
| Used in one or two projects only | move to those projects' `.mcp.json` |
| Zero calls in 30 days, or fails rule 1 or 2 | remove |

## Output
The table with the decision per server and the exact commands to apply it (`claude mcp remove -s user <name>`, `claude mcp add -s project ...`). Apply nothing without the user's approval.
