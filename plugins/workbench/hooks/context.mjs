// SessionStart hook: tells Claude the current branch and any spec still in progress,
// so "continue where we stopped" works without re-reading the repo. Silent outside git repos.

import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { addContext, projectDirOf, readEvent } from './lib/event.mjs';

const event = await readEvent();
const projectDir = projectDirOf(event);

let branch;
try {
  branch = execSync('git rev-parse --abbrev-ref HEAD', { cwd: projectDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
} catch {
  process.exit(0);
}

const open = [];
for (const root of ['specs', join('docs', 'specs')]) {
  const dir = join(projectDir, root);
  if (!existsSync(dir)) continue;
  for (const name of readdirSync(dir)) {
    const spec = join(dir, name, 'spec.md');
    if (!existsSync(spec)) continue;
    const status = /^Status:\s*(\w+)/im.exec(readFileSync(spec, 'utf8'))?.[1]?.toLowerCase();
    if (status && status !== 'done') open.push(`${root.replaceAll('\\', '/')}/${name} (${status})`);
  }
}

addContext('SessionStart', `workbench: branch ${branch}.${open.length ? ` Specs in progress: ${open.join(', ')}.` : ''}`);
