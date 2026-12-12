// Shared plumbing for hook scripts: read the event from stdin, find the project, load its rules.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export function readEvent() {
  return new Promise(resolve => {
    let raw = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', chunk => (raw += chunk));
    process.stdin.on('end', () => {
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve(null); // never break Claude Code over a malformed event
      }
    });
  });
}

export function projectDirOf(event) {
  return process.env.CLAUDE_PROJECT_DIR || event?.cwd || process.cwd();
}

/**
 * Loads `<project>/.claude/guardians.json`. Returns `{ rules }`, or `{ error }` when the file
 * exists but is not valid JSON, so the caller decides whether that should block.
 */
export function loadGuardians(projectDir) {
  const file = join(projectDir, '.claude', 'guardians.json');
  if (!existsSync(file)) return { rules: {} };
  try {
    return { rules: JSON.parse(readFileSync(file, 'utf8')) };
  } catch (err) {
    return { rules: {}, error: `Could not parse ${file}: ${err.message}` };
  }
}

/** Stops the tool call and shows the message to Claude (exit code 2). */
export function block(message) {
  process.stderr.write(`[workbench guardian] ${message}\n`);
  process.exit(2);
}

/** Adds text to Claude's context for UserPromptSubmit and SessionStart hooks. */
export function addContext(hookEventName, additionalContext) {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName, additionalContext } }));
  process.exit(0);
}
