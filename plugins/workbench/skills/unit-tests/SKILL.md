---
name: unit-tests
description: Analyze a function, module or change and write unit tests that protect real behavior - business rules, edge cases and past bugs - instead of chasing coverage, proven by breaking the code once on purpose. Use when the user asks for tests, says code is untested, or after a bug fix that needs a regression test. Not for running the app end to end (use verify-e2e).
---

# Unit tests: tests that earn their place

A good test fails when the behavior breaks and only then. Tests that mirror the implementation line by line break on every refactor and catch nothing.

## Steps
1. **Learn the house style.** Find existing tests for similar code and copy their framework, naming, builders/fixtures and mocking library. Don't introduce a new one. The test command is in `AGENTS.md`.
2. **Map the behavior,** not the code paths:
   - What are the business rules? Write them down as sentences first.
   - What are the edge cases? Empty, null, zero, negative, boundaries, duplicates, time zones, rounding of money, unicode.
   - What has broken before? Check `git log -S` and bug-fix commits touching this code.
3. **Show the list of test cases** to the user before writing code when there are more than 8, so they can cut or add.
4. **Write the tests:**
   - One behavior per test, named after it: `withdraw_whenBalanceIsInsufficient_throwsAndKeepsBalance` (in the project's naming style).
   - Arrange, act, assert, visibly separated.
   - Mock only what crosses a boundary: database, network, clock, message bus, file system. Don't mock the unit under test or simple values.
   - Assert on outcomes the caller can see, not on private calls.
5. **Prove they work.** Run them. Then break the code on purpose for at least one important case and confirm the test fails. Revert the break.

## Output
The tests, the command to run them, and a short list of the behaviors now protected and anything deliberately left untested.
