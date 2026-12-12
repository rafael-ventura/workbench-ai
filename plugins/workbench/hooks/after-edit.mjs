// PostToolUse hook: runs the project's formatter or linter on the file Claude just edited.
// Opt-in through <project>/.claude/guardians.json:
//   { "afterEdit": [{ "ext": [".ts", ".tsx"], "run": ["npx", "prettier", "--write", "{file}"] },
//                   { "ext": [".py"], "run": ["ruff", "format", "{file}"] }] }
// `run` is an argument array and runs without a shell, so a file name can never inject a command.
// The v1 string form is still accepted: it is split into arguments the same way, also without a shell.
// A failing command exits 2 so its output goes back to Claude to fix.

import { extname } from 'node:path';
import { loadGuardians, projectDirOf, readEvent } from './lib/event.mjs';
import { runArgv, tail } from './lib/run.mjs';
import { splitCommand } from './lib/shell.mjs';

const event = await readEvent();
const file = event?.tool_input?.file_path ?? event?.tool_input?.notebook_path;
if (!file) process.exit(0);

const projectDir = projectDirOf(event);
const { rules, error } = loadGuardians(projectDir);
if (error) process.exit(0); // guard.mjs already reports a broken config

const ext = extname(file).toLowerCase();
for (const rule of rules.afterEdit ?? []) {
  if (!rule.ext?.map(e => e.toLowerCase()).includes(ext)) continue;
  const template = Array.isArray(rule.run) ? rule.run : (splitCommand(String(rule.run))[0]?.words ?? []);
  if (!template.length) continue;
  const argv = template.map(arg => arg.replaceAll('{file}', file));
  const result = runArgv(argv, { cwd: projectDir });
  if (result.status !== 0) {
    process.stderr.write(`[workbench guardian] "${template.join(' ')}" failed after editing ${file}:\n${tail(result.error ?? result.output)}\n`);
    process.exit(2);
  }
}
process.exit(0);
