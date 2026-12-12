---
name: node-stack
description: Node.js and TypeScript specifics for the workbench core skills - which package manager to use, scripts, type checking, lint/format, test runners. Use when working in a repository with package.json and a core skill (develop, unit-tests, debug, review) needs Node/TS detail.
---

# Node / TypeScript notes for the core skills

## Package manager: follow the lockfile
`package-lock.json` → npm, `pnpm-lock.yaml` → pnpm, `yarn.lock` → yarn, `bun.lock`/`bun.lockb` → bun. Use only that one; never create a second lockfile. If there are several, ask which is current (check CI and the README) and offer to remove the stale ones.
Honor `engines` and `.nvmrc`/`.node-version`. For CI-like checks install with the frozen form (`npm ci`, `pnpm install --frozen-lockfile`, `yarn install --frozen-lockfile`).

## Commands
Read `scripts` in `package.json` and prefer them over calling tools directly. Common: `dev`, `build`, `test`, `lint`, `typecheck`. Without a typecheck script, `npx tsc --noEmit -p .` is the check after edits.

## Code knowledge
The official `typescript-lsp` plugin (needs `npm i -g typescript-language-server typescript`) reports type errors right after each edit. Library APIs change fast: check Context7 before writing code against a version you don't know.

## Traps
- ESM vs CommonJS (`"type": "module"`, `.mjs`/`.cjs`, `import` vs `require`), and path aliases that work in the bundler but not in the test runner.
- `forEach` doesn't await: use `for...of` or `Promise.all`.
- Client env vars: Vite exposes only `VITE_*`, Next.js only `NEXT_PUBLIC_*`.
- Formatter: use what the repo has (Prettier, Biome, ESLint --fix) and wire it in `guardians.json > afterEdit`, e.g. `["npx", "prettier", "--write", "{file}"]` or `["npx", "biome", "format", "--write", "{file}"]`.
- Vulnerabilities: `npm audit --omit=dev` / `pnpm audit --prod`.
