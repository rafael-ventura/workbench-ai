// Stop hook, opt-in per project: if Claude edited files during this turn and
// <project>/.claude/guardians.json has "verify", run it before Claude may finish.
// On failure, exit 2 sends the output back so Claude fixes it instead of claiming it's done.
//   { "verify": "npm run lint && npm test" }   // or ["npm", "test"]

import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { block, loadGuardians, projectDirOf, readEvent } from './lib/event.mjs';
import { runArgv, tail } from './lib/run.mjs';

const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);

/** True if an edit tool ran since the last message the user typed. */
function editedThisTurn(transcriptPath) {
  if (!transcriptPath || !existsSync(transcriptPath)) return false;
  const lines = readFileSync(transcriptPath, 'utf8').trim().split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    let entry;
    try {
      entry = JSON.parse(lines[i]);
    } catch {
      continue;
    }
    const content = entry.message?.content;
    if (entry.type === 'user') {
      const typedByUser = typeof content === 'string' || (Array.isArray(content) && !content.some(c => c.type === 'tool_result'));
      if (typedByUser) return false;
    }
    if (entry.type === 'assistant' && Array.isArray(content) && content.some(c => c.type === 'tool_use' && EDIT_TOOLS.has(c.name))) {
      return true;
    }
  }
  return false;
}

const event = await readEvent();
if (!event || event.stop_hook_active) process.exit(0); // already continuing because of us: don't loop

const projectDir = projectDirOf(event);
const { rules } = loadGuardians(projectDir);
if (!rules.verify || !editedThisTurn(event.transcript_path)) process.exit(0);

if (Array.isArray(rules.verify)) {
  const r = runArgv(rules.verify, { cwd: projectDir, timeout: 600_000 });
  if (r.status !== 0) block(`verify failed ("${rules.verify.join(' ')}"). Fix it before finishing:\n${tail(r.error ?? r.output, 30)}`);
} else {
  try {
    execSync(rules.verify, { cwd: projectDir, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: 600_000 });
  } catch (err) {
    block(`verify failed ("${rules.verify}"). Fix it before finishing:\n${tail(`${err.stdout ?? ''}${err.stderr ?? ''}`, 30)}`);
  }
}
process.exit(0);
