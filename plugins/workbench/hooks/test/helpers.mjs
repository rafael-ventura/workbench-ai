import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HOOKS = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Runs a hook script with an event on stdin. Returns `{ code, stderr, stdout }`. */
export function runHook(script, event, projectDir) {
  const result = spawnSync(process.execPath, [join(HOOKS, script)], {
    input: JSON.stringify({ cwd: projectDir, ...event }),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir },
    timeout: 60_000,
  });
  return { code: result.status, stderr: result.stderr, stdout: result.stdout };
}

export function git(cwd, ...args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr}`);
  return r.stdout;
}

/** A throwaway git repo with one commit on `main`. Files: `{ 'path': 'content' }`. */
export function makeRepo(files = {}, { branch = 'main' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'wb-guard-'));
  git(dir, 'init', '-q', '-b', branch);
  git(dir, 'config', 'user.email', 'test@example.com');
  git(dir, 'config', 'user.name', 'test');
  git(dir, 'config', 'commit.gpgsign', 'false');
  writeFileSync(join(dir, 'README.md'), 'test\n');
  git(dir, 'add', 'README.md');
  git(dir, 'commit', '-q', '-m', 'init');
  writeFiles(dir, files);
  return dir;
}

export function makeDir(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'wb-hook-'));
  writeFiles(dir, files);
  return dir;
}

export function writeFiles(dir, files) {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), typeof content === 'string' ? content : JSON.stringify(content));
  }
}

export function cleanup(dir) {
  rmSync(dir, { recursive: true, force: true });
}

export const bash = command => ({ tool_name: 'Bash', tool_input: { command } });
export const pwsh = command => ({ tool_name: 'PowerShell', tool_input: { command } });
