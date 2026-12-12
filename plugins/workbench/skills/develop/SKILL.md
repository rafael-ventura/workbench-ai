---
name: develop
description: Entry point for building or changing code. Sizes the request first, then takes the right path - small changes done directly and proven, medium ones through plan mode, large features through the spec flow. Use when the user asks to build, add, change, fix or implement something and hasn't picked a flow. Not for questions about how code works (use trace) or for bugs with unknown cause (use debug first).
---

# Develop: right-sized process

## 1. Size the request
Read the request, `AGENTS.md`, and the code it touches. Then classify:

| Size | Signals | Path |
|---|---|---|
| Small | One area, clear behavior, roughly under 100 changed lines, no new contracts | Direct, section 2 |
| Medium | A few files or layers, clear goal, some design choices | Enter **plan mode**, get the plan approved, then section 2 |
| Large | New behavior across layers, new endpoints/messages/tables, unclear business rules | `/workbench:spec` → `plan` → `tasks` → `implement` |
| Bug | Something that worked or should work | `debug` first to find the cause, then fix as Small with a regression test |

Say which path you picked in one line. The user can override it.

## 2. Direct path
1. Find the existing pattern for this kind of change and follow it. For third-party library APIs, check current docs (Context7) instead of memory.
2. Make the change. Touch only what the task needs.
3. Add or update tests for the changed behavior (`unit-tests`).
4. Run the project's build and test commands from `AGENTS.md`. For user-facing changes, also `verify-e2e`.
5. Run `review` on your own diff and fix what it finds.
6. Summarize what changed and how it was verified, including what was **not** verified. Commit only if asked.
7. If you learned something non-obvious about the repo, offer `wrap-up`.

## Rules
- Match the surrounding code: naming, comments, error handling, folder structure.
- Don't refactor unrelated code in the same change. Note it as a follow-up.
- If a business rule is ambiguous, ask. Don't invent one.
- Never say it works until it was built, run or tested.
