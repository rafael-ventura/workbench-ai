---
name: wrap-up
description: Close a task by capturing what the agent learned about the repo - traps, commands, conventions, decisions - into docs/known-issues.md, AGENTS.md or an ADR, and marking the spec done. Run it at the end of implement, before merging, or when the user says the task is finished.
disable-model-invocation: true
---

# Wrap-up: make the next task faster

The agent forgets everything between sessions. What isn't written down gets rediscovered, at full cost, next time.

## Steps
1. **Collect candidates** from this task: things that surprised you, commands that turned out different than expected, failures that took more than one try, conventions you had to infer, decisions with real alternatives.
2. **Sort each one into its layer:**

   | It is... | Goes to |
   |---|---|
   | A trap or non-obvious behavior ("tests need Docker running", "X must be imported before Y") | `docs/known-issues.md` |
   | A command, convention or rule every task needs | `AGENTS.md` (keep it short; link to docs for detail) |
   | A decision with alternatives and a why | an ADR (`adr` skill) |
   | Something only this task needed | nowhere, it dies with the PR |
   | A personal preference of the user | their `~/.claude/CLAUDE.md`, only if they ask |

3. **Show the proposed additions** as a short list with the target file. Write them only after the user agrees.
4. **Prune while you're there.** If something you read in `AGENTS.md` or `known-issues.md` turned out wrong or stale, propose removing it. Stale docs are worse than none.
5. If the task has a spec, set `Status: done` and tick the acceptance criteria that were verified.

## Rule
Don't record what the code or git history already says. Record what someone (or some agent) would get wrong without being told.
