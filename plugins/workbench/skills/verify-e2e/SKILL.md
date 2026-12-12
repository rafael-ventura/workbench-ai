---
name: verify-e2e
description: Verify that a change actually works by running the real app and exercising it end to end - in a browser (Playwright or Claude in Chrome), over HTTP, or through the CLI. Use when the user asks to test it for real, check, validate or "see it working", or after a user-facing change. Not for writing unit tests (use unit-tests).
---

# Verify end to end: see it working

Unit tests passing is not the same as the feature working. This skill runs the real thing.

## Steps
1. **Decide what "working" means.** Take the acceptance criteria from the spec if there is one; otherwise write 3 to 6 concrete checks with the user's request as the source.
2. **Start the app** with the project's own run command (`AGENTS.md`, README, package scripts, compose file). Run it in the background and wait until it answers.
3. **Pick the tool by what the project is:**
   - **Web UI:** Playwright MCP for repeatable checks on local or public pages (clicks, forms, navigation, console errors, screenshots at desktop and mobile widths). **Claude in Chrome** when the check needs the user's logged-in session.
   - **HTTP API:** real requests (`curl`, `Invoke-RestMethod`, the project's `.http` files), including error cases: invalid input, missing auth, duplicates.
   - **CLI or library:** run the command or a small script against real inputs and compare the output.
4. **Run each check** and record pass or fail with evidence: a screenshot, a response body, a console message, command output.
5. **Check what users don't see:** the browser console, server logs, and for async flows the queues and dead-letter queues.
6. **Stop what you started.**

## Output
A table of checks with result and evidence. For each failure, the steps to reproduce. Never report a check as passed if it was not actually run; say "not verified" and why.

## Safety
Never enter real credentials or payment data. Use the project's seed or test data, and only on local hosts unless the user says otherwise.
