# Changelog

All notable changes to this project. Versions follow semver per plugin (`plugin.json`).

## 2.0.0

The kit stops being a .NET-on-Windows setup and becomes an agnostic core plus optional stack packs.

### Guardians
- Guard `PowerShell` and `NotebookEdit` tool calls, not only `Bash`/`Edit`/`Write` (G1, G2).
- Block reading or writing secret files through the shell: redirections, `tee`, `sed -i`, `cp`/`mv`, `Set-Content`, `Out-File`, `cat`, `Get-Content` (G3).
- Deny `Read` of secrets through `permissions.deny` in the project template and the installer (G4).
- `git commit -a`/`-am`/`--all` checks modified tracked secrets (G5).
- Block `git add` of secrets, explicit or through `-A`/`.`/`--all` when a secret is not ignored (G6).
- Treat `+ref` refspecs as force-push (G7).
- `after-edit` runs formatters as argument arrays without a shell; the v1 string form is split the same way (G8).
- Commands are tokenized (quotes, operators, redirections, `bash -c`/`pwsh -Command`, `git -C`) instead of regex-matched (G9).
- Test suite for every rule, run in CI on Windows, Linux and macOS with Node 20 and 22 (G10).
- New hooks: `route` (UserPromptSubmit), `mcp-usage` (PostToolUse `mcp__.*`), `context` (SessionStart), `verify` (Stop, opt-in).
- `prePush` and `verify` accept an argument array.

### Plugins
- Split into `workbench` (core) and the packs `workbench-node`, `workbench-python`, `workbench-dotnet`, `workbench-web`.
- `upgrade-dotnet`, Microsoft Learn and NuGet moved to `workbench-dotnet`; Playwright moved to `workbench-web`, pinned.

### Skills and agents
- `test` renamed to `verify-e2e`; covers browser, HTTP and CLI projects.
- `spec`, `plan`, `tasks`, `implement`, `learn`, `incident` are manual only (`disable-model-invocation`).
- New: `wrap-up`, `init-project`, `security-review`, `mcp-audit`.
- `develop` uses native plan mode for medium changes.
- Every description says when to use and, where a neighbor exists, when not to.
- `dotnet-bug-hunter` became the generic `bug-hunter`, in English, without project-specific context.
- `messaging-reviewer` is broker-agnostic. New `reviewer` agent for independent reviews.

### Layers and install
- `global/CLAUDE.md` holds only personal preferences; engineering rules moved into `develop` and the project template.
- Project template (`AGENTS.md` + `CLAUDE.md` with `@AGENTS.md`, settings, guardians, docs, CI) inside the core plugin.
- `install.mjs` replaces `install.ps1`: one Node installer for every OS, `--dry-run`, merges settings without overwriting.
- Serena and Roslyn removed (zero measured use). Context7 is the only user-scope MCP.
- Removed the personal e-mail from the public manifests.

## 0.4.0

Last v1 release: .NET-oriented skills, Serena/Roslyn/NuGet/Microsoft Learn MCPs, guard and after-edit hooks.
