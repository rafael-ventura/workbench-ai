# workbench-ai

**workbench** is a Claude Code kit that any project inherits, whatever the language: a working method, a small set of
measured knowledge sources, and limits enforced as code. One agnostic core, plus optional stack packs.

```
            you ── intent, context, judgment
             │
   ┌─────────▼─────────┐
   │      skills       │  method: what to do, in which order, how to verify
   ├───────────────────┤
   │  MCP / LSP        │  knowledge: current docs, real symbols, a real browser
   ├───────────────────┤
   │     guardians     │  limits: what must never happen, enforced by hooks
   └─────────┬─────────┘
             ▼
        your codebase
```

## Principles

1. **Limits are code, not requests.** A critical rule becomes a hook that exits 2 or a `permissions.deny` rule. Text in `CLAUDE.md` is a wish; a hook runs every time.
2. **Context is a budget.** Every skill, MCP server and line of `CLAUDE.md` costs tokens in every session. Only what pays for itself stays.
3. **Humans decide at the expensive points:** spec, plan and diff. The agent does the rest and proves it.
4. **Agnostic core, optional stack packs.** No language in the core. Stack knowledge lives in packs you install per project.
5. **Personal ≠ project ≠ kit.** Your preferences go in `~/.claude/CLAUDE.md`; project rules in the repo's `AGENTS.md`; method in the plugin.
6. **Measure before keeping.** An MCP server, skill or hook nobody uses gets removed. Usage is logged, not assumed.
7. **Portable across agents.** Project instructions live in `AGENTS.md` (read by Codex, Cursor, Copilot, Gemini CLI and others), and `CLAUDE.md` imports it with `@AGENTS.md`. Skills use the open Agent Skills format.

## Install

Without cloning:

```bash
claude plugin marketplace add rafael-ventura/workbench-ai
claude plugin install workbench@workbench-ai
# optional stack packs
claude plugin install workbench-node@workbench-ai      # + typescript-lsp@claude-plugins-official
claude plugin install workbench-python@workbench-ai    # + pyright-lsp@claude-plugins-official
claude plugin install workbench-dotnet@workbench-ai    # + csharp-lsp@claude-plugins-official
claude plugin install workbench-web@workbench-ai
claude mcp add -s user --transport http context7 https://mcp.context7.com/mcp
```

Or from a clone, with the installer (Windows, macOS, Linux; needs Node 20+, 22 LTS recommended):

```bash
node install.mjs                                    # interactive
node install.mjs --yes --stacks=node,web            # unattended
node install.mjs --dry-run --stacks=node            # show what would change
```

The installer also merges secret-read denials (`Read(**/.env)`, keys, certificates) into `~/.claude/settings.json`
without removing anything you have, offers to install `global/CLAUDE.md` (personal preferences; edit it first), and
removes the v1 user-scope servers that are now retired or moved into packs.

Then, in each repository: `/workbench:init-project`.

## The core plugin: `workbench`

### Skills

Skills marked *manual* run only when you type them (`disable-model-invocation`), so the model can't jump into the middle of a flow.

| Moment | Skill | Invocation | What it does |
|---|---|---|---|
| Build | `develop` | auto | The entry point. Sizes the request: small → change, test, prove; medium → plan mode; large → spec flow |
| | `spec` → `plan` → `tasks` → `implement` | manual | Spec-driven flow for large features, stopping for approval at each step |
| | `wrap-up` | manual / end of implement | Captures what was learned into `docs/known-issues.md`, `AGENTS.md` or an ADR |
| | `refactor` | auto | Same behavior, better shape: characterization tests first, one mechanical step at a time |
| Understand | `trace` | auto | Follows a flow end to end and draws a sequence diagram |
| | `read-docs` | auto | PDFs and images as engineering input, with page references |
| | `learn` | manual | Teaches by mapping to what you already know (read from your `~/.claude/CLAUDE.md`) |
| Verify | `unit-tests` | auto | Tests that protect behavior, proven by breaking the code on purpose |
| | `verify-e2e` | auto | Runs the real app: browser, HTTP or CLI |
| | `review` | auto | Reports only bugs with a concrete failure scenario |
| | `security-review` | manual | Attack surface, OWASP classes, secrets, reachable vulnerable dependencies |
| Fix | `debug` | auto | Hypotheses before searching, one at a time, regression test |
| | `incident` | manual | War-room timeline, mitigation first, read-only on production, blameless postmortem |
| | `sql-tune` | auto | Execution plans, indexes, rewrites, measured before and after |
| Ship | `git` | auto | Branches, commits, PRs and conflict resolution, asking before anything destructive |
| | `adr` | auto | Records a decision with real options and consequences |
| Setup | `init-project` | manual | `AGENTS.md`, `CLAUDE.md`, settings, guardians, docs and CI for a repo, with verified commands |
| | `mcp-audit` | manual | Keep / move to project / remove, per MCP server, from measured usage |

### Agents

| Agent | Use |
|---|---|
| `bug-hunter` | Diagnoses a bug in its own context and reports root cause with evidence. Doesn't edit |
| `reviewer` | Independent review with a clean context, not anchored on the conversation that wrote the code |
| `messaging-reviewer` | Duplicates, lost messages, retries, poison messages, ordering and compensation, for any broker |

### Guardians (hooks)

| Event | Script | Does |
|---|---|---|
| `PreToolUse` Edit, Write, MultiEdit, NotebookEdit, Bash, PowerShell | `guard.mjs` | Blocks editing, reading or writing secret files (including through the shell), `git add`/`commit` of secrets (`-a` included), force-push to main/master (including `+ref`), per-project forbidden text, and runs `prePush` before pushes |
| `PostToolUse` Edit, Write, MultiEdit, NotebookEdit | `after-edit.mjs` | Runs the project's formatter on the edited file, without a shell |
| `PostToolUse` `mcp__.*` | `mcp-usage.mjs` | Appends server and tool name (never arguments) to `~/.claude/workbench/mcp-usage.jsonl` |
| `UserPromptSubmit` | `route.mjs` | For build/fix prompts that name no flow, adds one line pointing to `develop`. Never blocks |
| `SessionStart` | `context.mjs` | Current branch and specs in progress |
| `Stop` | `verify.mjs` | Opt-in: if files were edited this turn, runs the project's `verify` and sends failures back |

Shell commands are tokenized (operators, quotes, redirections, `bash -c`/`pwsh -Command` wrappers, `git -C`), not regex-matched.
Every rule has a test: `node --test plugins/workbench/hooks/test test`, run in CI on Windows, Linux and macOS.

Per project, in `.claude/guardians.json`:

```json
{
  "forbidden": [{ "text": "console.log(", "reason": "Use the logger.", "paths": ["src/"] }],
  "prePush": "npm test",
  "verify": "npm run lint && npm test",
  "afterEdit": [
    { "ext": [".ts", ".tsx"], "run": ["npx", "prettier", "--write", "{file}"] },
    { "ext": [".py"], "run": ["ruff", "format", "{file}"] }
  ]
}
```

`afterEdit.run` is an argument array and never goes through a shell. `prePush` and `verify` may be a string (your own
command line, shell syntax allowed) or an array.

## Stack packs

| Pack | Contents |
|---|---|
| `workbench-node` | `node-stack` notes (lockfile discipline, scripts, ESM/CJS, formatters), `upgrade-deps` |
| `workbench-python` | `python-stack` notes (uv/poetry/pip, pytest, ruff, types) |
| `workbench-dotnet` | `upgrade-dotnet`, `dotnet-stack` notes (EF Core, NHibernate, MassTransit), Microsoft Learn and NuGet MCP |
| `workbench-web` | Playwright MCP pinned to a version, `web-quality` (accessibility, performance, responsive) |

Pair each with the official LSP plugin (`typescript-lsp`, `pyright-lsp`, `csharp-lsp`, `gopls-lsp`, `rust-analyzer-lsp`...):
diagnostics right after each edit are the cheapest form of code knowledge.

## The project layer

`/workbench:init-project` creates, from `plugins/workbench/templates/project/`:

```text
AGENTS.md                 single source of truth: stack, verified commands, conventions, what never to do
CLAUDE.md                 @AGENTS.md (+ Claude Code specifics only)
.claude/settings.json     permissions allow/ask/deny + enabled plugins
.claude/guardians.json    forbidden, prePush, verify, afterEdit
.mcp.json                 project MCP servers, credentials from environment variables
docs/ARCHITECTURE.md
docs/known-issues.md      fed by wrap-up, pruned monthly
docs/decisions/           ADRs
.github/workflows/ci.yml  build and tests required on every PR
```

## MCP servers: the rule

Measured over 45 Claude Code sessions on one machine (Jul to Dec 2026):

| Server | Calls | Sessions |
|---|---:|---:|
| playwright | 765 | 10 |
| azure-devops | 337 | 24 |
| claude-in-chrome | 237 | 6 |
| Microsoft 365 (connector) | 87 | 7 |
| Claude Docs (connector) | 71 | 5 |
| graylog | 15 | 3 |
| serena | 0 | 0 |
| rpt-mcp | 0 | 0 |

For comparison: `Bash` 3,797, `Read` 770, `PowerShell` 718, `Grep` 151. Servers that reach something the agent can't
reach otherwise (a browser, an authenticated system, logs) get used a lot. Servers that compete with native tools
(semantic code navigation) don't.

A server stays only if all three hold:

1. **Unique access:** it gives something `Read`/`Grep`/shell/an official CLI can't.
2. **No cheaper CLI:** if `gh`, `az`, `psql`, `docker` or `kubectl` does it, use the CLI and document it in a skill.
3. **Measured use:** it had calls in the last 30 days. `/workbench:mcp-audit` checks.

| Server | Where |
|---|---|
| Context7 | user scope, the only global MCP |
| Playwright | `workbench-web` pack, pinned version |
| Claude in Chrome | comes with Claude; used by `verify-e2e` for logged-in sessions |
| Microsoft Learn, NuGet | `workbench-dotnet` pack |
| Postgres, SQL Server, RabbitMQ, Aspire, Azure DevOps | the project's `.mcp.json`, read-only user, credentials from env |
| GitHub MCP, Memory, Sequential Thinking | left out: `gh`, built-in memory and extended thinking cover them |
| Serena, Roslyn | removed: zero measured use, replaced by LSP plugins |

## It works best when you bring your part

The kit multiplies what you already know. Read the skills (they are the method written down), know the language and
the domain well enough to judge the output, say precisely what you want and what "done" means, and read specs, plans
and diffs before approving them.

## Development

```bash
node --test plugins/workbench/hooks/test test   # all tests
claude plugin validate .                         # manifests
```

After editing: `claude plugin marketplace update workbench-ai` and restart Claude Code. See `CHANGELOG.md`.
