// PostToolUse hook for `mcp__.*`: appends one line per MCP call to ~/.claude/workbench/mcp-usage.jsonl.
// Local only, nothing leaves the machine. /workbench:mcp-audit turns it into keep/move/remove decisions.
// Records which tool was called, never its arguments or results.

import { appendFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { projectDirOf, readEvent } from './lib/event.mjs';

const event = await readEvent();
const name = String(event?.tool_name ?? '');
if (!name.startsWith('mcp__')) process.exit(0);

// mcp__<server>__<tool>; server names may themselves contain "__" (e.g. mcp__claude_ai_Gmail__search)
const rest = name.slice('mcp__'.length);
const cut = rest.lastIndexOf('__');
const server = cut === -1 ? rest : rest.slice(0, cut);
const tool = cut === -1 ? '' : rest.slice(cut + 2);

try {
  const dir = process.env.WORKBENCH_HOME || join(homedir(), '.claude', 'workbench');
  mkdirSync(dir, { recursive: true });
  const line = { ts: new Date().toISOString(), server, tool, project: basename(projectDirOf(event)), session: event.session_id };
  appendFileSync(join(dir, 'mcp-usage.jsonl'), `${JSON.stringify(line)}\n`);
} catch {
  // telemetry must never get in the way
}
process.exit(0);
