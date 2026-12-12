# <Project name>

<Two lines: what it is, who uses it, main stack.>

## Commands
<!-- Every command here was run and works. Keep them copy-pasteable. -->
- Install: `<command>`
- Run: `<command>`
- Test: `<command>` (single test: `<command> <filter>`)
- Lint/format: `<command>`
- Build: `<command>`

## Layout
- `<dir>/`: <what lives there>

## Conventions
- <naming, error handling, folder structure: only what isn't obvious from the code>
- Code, identifiers, commits and docs in English.
- Commits: Conventional Commits (`feat: ...`, `fix: ...`). Branches: `type/short-description`.

## Working rules
- Every non-trivial task: plan first, approved by a human, then code with tests.
- A test that fails before the fix and passes after; no test, not done.
- Minimal change: no refactoring outside the task's scope.
- Never push to main, never commit secrets, never read `.env`.

## Where things are
- Architecture: `docs/ARCHITECTURE.md`
- Known traps: `docs/known-issues.md`
- Decisions: `docs/decisions/`
