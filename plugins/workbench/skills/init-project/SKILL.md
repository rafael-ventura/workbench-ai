---
name: init-project
description: Set up a repository for working with AI agents - AGENTS.md as the single source of truth, CLAUDE.md importing it, .claude/settings.json with permissions, guardians.json, docs/ skeleton and CI - detecting the stack and suggesting the matching stack plugin. Run it when the user types /workbench:init-project.
disable-model-invocation: true
---

# Init project: the repo explains itself to any agent

The templates ship with this plugin in `${CLAUDE_PLUGIN_ROOT}/templates/project/`. Read each one before copying.

## 1. Detect the stack
Look for manifest files and lockfiles: `package.json` (+ which lockfile: npm, pnpm, yarn, bun), `pyproject.toml`/`requirements.txt`, `go.mod`, `Cargo.toml`, `*.csproj`/`*.sln`, `pom.xml`/`build.gradle`, `Gemfile`, `composer.json`, `docker-compose.yml`. A repo can have several (e.g. `backend/` and `frontend/`).

For each stack, find the real commands by reading the manifests and CI files: install, build, test, lint/format, run. **Run them** to confirm they work before writing them down. A wrong command in `AGENTS.md` costs more than a missing one.

## 2. Show the plan before writing
List the files you'll create, and for existing ones, what you'll merge. Never overwrite an existing `AGENTS.md`, `CLAUDE.md`, `.claude/settings.json` or CI file: merge, and show the diff.

## 3. Create
| File | Content |
|---|---|
| `AGENTS.md` | From the template: what the project is (2 lines), the verified commands, layout, conventions seen in the code, what never to do. Under ~150 lines; detail goes to `docs/` |
| `CLAUDE.md` | `@AGENTS.md` plus only Claude Code specifics |
| `.claude/settings.json` | Template permissions; add `allow` rules for the verified test/lint commands |
| `.claude/guardians.json` | `prePush`/`verify` with the verified test command; `afterEdit` with the formatter the project already uses (never add a new one) |
| `docs/ARCHITECTURE.md`, `docs/known-issues.md`, `docs/decisions/0001-*.md` | Skeletons; fill ARCHITECTURE with what you saw |
| `.github/workflows/ci.yml` | Only if there is no CI yet, using the verified commands |
| `.gitignore` | Make sure `.env`, `.env.*` (but not `.env.example`) and `.claude/settings.local.json` are ignored |

## 4. Suggest stack plugins and MCPs
- The stack plugin for each stack found (listed in the marketplace README; `claude plugin marketplace list` shows them), `workbench-web` for web UI projects, plus the official LSP plugin for each language.
- MCPs only by the rule in the README: unique access, no cheaper CLI, and measured use. Web UI → Playwright in the project's `.mcp.json`. Database → a read-only server with credentials from environment variables.

## 5. Verify
Open a fresh session in the repo mentally: does `AGENTS.md` alone tell an agent how to build, test and what never to do? Run the guardian check by asking for `git push --force origin main` in a dry way: the hook must block it.
