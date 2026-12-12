# 0001 · Adopt the agent workflow and repository layout

Status: accepted · Date: <YYYY-MM-DD>

## Context
More than one person and more than one AI agent work in this repo. Without a shared setup each agent behaves differently.

## Decision
`AGENTS.md` is the single source of truth for commands and rules; `CLAUDE.md` imports it. Permissions, hooks and MCP servers are versioned in `.claude/` and `.mcp.json`. Critical rules are enforced by hooks, permissions and CI, not only by text.

## Consequences
Changing a rule means a PR to `AGENTS.md` or `.claude/`, reviewed like code.
