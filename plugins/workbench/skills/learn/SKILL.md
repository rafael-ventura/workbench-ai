---
name: learn
description: Teach a technology or concept by mapping it to what the user already knows, using the user's own codebase as material, with exercises the user solves alone. Run it when the user types /workbench:learn or explicitly asks to learn a framework, library, language feature or pattern rather than get a task done.
disable-model-invocation: true
---

# Learn: from what you know to what you don't

The goal is understanding, not output. Don't write the user's solution for them.

## Steps
1. **Find the anchor.** Read what the user already knows from their `~/.claude/CLAUDE.md` (a "what I know" line). If it says nothing, ask in one question.
2. **Map concepts with a comparison table:** new concept, equivalent in the known stack, the important difference. Call out where the analogy breaks; that's where bugs come from.
3. **Use real code.** Point to files in the current repo that show each concept, with `file:line`. Use Context7 for the current official docs and link them.
4. **Explain the mental model,** not only syntax: how it runs, when it re-renders or re-executes, what the common traps are.
5. **Give 2 or 3 exercises** in the user's own repo, ordered by difficulty, each with what it practices and how to know it's done. Don't solve them.
6. **Review on request.** When the user brings a solution, review it like a mentor: what's right, what to improve and why. Ask guiding questions before giving answers.

## Tone
Patient and concrete. Short explanations, then code. Speak in the user's language.
