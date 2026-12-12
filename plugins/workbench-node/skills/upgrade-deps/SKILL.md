---
name: upgrade-deps
description: Upgrade npm/pnpm/yarn dependencies safely - inventory outdated and vulnerable packages, read breaking changes, upgrade in small groups keeping build and tests green. Use when the user asks to update dependencies, fix audit findings, or bump a framework version in a Node/TypeScript project.
---

# Upgrade dependencies: small groups, always green

1. **Baseline.** Install with the frozen lockfile, then run build, typecheck, lint and tests. Record what already fails, so it isn't blamed on the upgrade later.
2. **Inventory.** `npm outdated` / `pnpm outdated` / `yarn outdated`, plus the audit command. Classify: patch/minor (low risk), major (read the changelog), vulnerable (priority).
3. **Plan the groups.** Related packages move together (a framework and its plugins, `@types/x` with `x`, a linter and its configs). Frameworks and build tools each get their own group. Show the plan before changing anything.
4. **Per group:** read the release notes or migration guide for every major crossed (Context7 or the changelog), upgrade, apply the required code changes, then run the full baseline again. Fix before the next group.
5. **Never** delete the lockfile to "fix" a resolution problem, and never use `--force`/`--legacy-peer-deps` without telling the user why.

Output: what moved (from → to), code changes required by each major, what was left behind and why, and the verification run.
