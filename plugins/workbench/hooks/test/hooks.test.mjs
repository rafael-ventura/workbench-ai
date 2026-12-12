// route, mcp-usage, verify and context hooks.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { HOOKS, cleanup, makeDir, makeRepo, runHook } from './helpers.mjs';

const dirs = [];
const track = d => (dirs.push(d), d);
after(() => dirs.forEach(cleanup));

describe('route.mjs', () => {
  const dir = track(makeDir());
  const ctx = prompt => runHook('route.mjs', { prompt }, dir).stdout;
  test('adds context to build/fix prompts in English and Portuguese', () => {
    assert.match(ctx('fix the login redirect bug please'), /develop skill/);
    assert.match(ctx('corrige o cálculo do frete no checkout'), /develop skill/);
    assert.match(ctx('implementa a tela de cadastro de vagas'), /develop skill/);
  });
  test('stays quiet for questions, slash commands and named flows', () => {
    assert.equal(ctx('como funciona o fluxo de pagamento?'), '');
    assert.equal(ctx('/workbench:review the current diff'), '');
    assert.equal(ctx('write a spec for adding dark mode'), '');
    assert.equal(ctx('fix it'), '');
  });
});

describe('mcp-usage.mjs', () => {
  test('logs server and tool, never arguments', () => {
    const home = track(makeDir());
    const project = track(makeDir());
    const run = name => spawnSync(process.execPath, [join(HOOKS, 'mcp-usage.mjs')], {
      input: JSON.stringify({ tool_name: name, tool_input: { secret: 'do-not-log' }, cwd: project, session_id: 's1' }),
      env: { ...process.env, WORKBENCH_HOME: home, CLAUDE_PROJECT_DIR: project },
      encoding: 'utf8',
    });
    run('mcp__playwright__browser_click');
    run('mcp__claude_ai_Gmail__search_threads');
    run('Bash');
    const lines = readFileSync(join(home, 'mcp-usage.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
    assert.equal(lines.length, 2);
    assert.deepEqual([lines[0].server, lines[0].tool], ['playwright', 'browser_click']);
    assert.deepEqual([lines[1].server, lines[1].tool], ['claude_ai_Gmail', 'search_threads']);
    assert.doesNotMatch(readFileSync(join(home, 'mcp-usage.jsonl'), 'utf8'), /do-not-log/);
  });
});

describe('verify.mjs', () => {
  const transcript = (dir, entries) => {
    const path = join(dir, 'transcript.jsonl');
    writeFileSync(path, entries.map(e => JSON.stringify(e)).join('\n'));
    return path;
  };
  const userSays = { type: 'user', message: { content: 'change it' } };
  const edits = { type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Edit', input: {} }] } };
  const toolResult = { type: 'user', message: { content: [{ type: 'tool_result', content: 'ok' }] } };

  test('runs verify after edits and blocks on failure', () => {
    const dir = track(makeDir({ '.claude/guardians.json': { verify: ['node', '-e', 'console.error("2 tests failed"); process.exit(1)'] } }));
    const r = runHook('verify.mjs', { transcript_path: transcript(dir, [userSays, edits, toolResult]) }, dir);
    assert.equal(r.code, 2);
    assert.match(r.stderr, /2 tests failed/);
  });
  test('skips when nothing was edited this turn, or when already continuing', () => {
    const dir = track(makeDir({ '.claude/guardians.json': { verify: 'node -e "process.exit(1)"' } }));
    assert.equal(runHook('verify.mjs', { transcript_path: transcript(dir, [edits, toolResult, userSays]) }, dir).code, 0);
    assert.equal(runHook('verify.mjs', { stop_hook_active: true, transcript_path: transcript(dir, [userSays, edits]) }, dir).code, 0);
  });
  test('passes when verify passes', () => {
    const dir = track(makeDir({ '.claude/guardians.json': { verify: 'node -e "process.exit(0)"' } }));
    assert.equal(runHook('verify.mjs', { transcript_path: transcript(dir, [userSays, edits]) }, dir).code, 0);
  });
});

describe('context.mjs', () => {
  test('reports branch and open specs', () => {
    const dir = track(makeRepo({ 'specs/001-login/spec.md': '# 001\n\nStatus: draft\n', 'specs/002-old/spec.md': 'Status: done\n' }, { branch: 'feat/login' }));
    const out = JSON.parse(runHook('context.mjs', {}, dir).stdout).hookSpecificOutput.additionalContext;
    assert.match(out, /branch feat\/login/);
    assert.match(out, /specs\/001-login \(draft\)/);
    assert.doesNotMatch(out, /002-old/);
  });
  test('silent outside git', () => {
    const dir = track(makeDir());
    assert.equal(runHook('context.mjs', {}, dir).stdout, '');
  });
});
