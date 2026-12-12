// G8: the after-edit hook must never let a file name reach a shell.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { cleanup, makeDir, runHook } from './helpers.mjs';

const dirs = [];
after(() => dirs.forEach(cleanup));

// The "formatter" appends the argument it received to log.txt, so we can see exactly what arrived.
const recorder = ['node', '-e', "require('fs').appendFileSync('log.txt', process.argv[1] + '\\n')", '{file}'];

function project(afterEdit) {
  const dir = makeDir({ '.claude/guardians.json': { afterEdit } });
  dirs.push(dir);
  return dir;
}

const edit = file => ({ tool_name: 'Edit', tool_input: { file_path: file } });

describe('G8: after-edit runs without a shell', () => {
  test('a file name with shell syntax arrives as one literal argument', () => {
    const dir = project([{ ext: ['.txt'], run: recorder }]);
    const evil = join(dir, 'a;node -e "require(`fs`).writeFileSync(`pwned`,``)";$(touch pwned).txt');
    const r = runHook('after-edit.mjs', edit(evil), dir);
    assert.equal(r.code, 0, r.stderr);
    assert.equal(existsSync(join(dir, 'pwned')), false, 'injected command ran');
    assert.equal(readFileSync(join(dir, 'log.txt'), 'utf8').trim(), evil);
  });

  test('legacy string form is split into arguments, still without a shell', () => {
    const dir = project([{ ext: ['.txt'], run: 'node -e "require(\'fs\').appendFileSync(\'log.txt\', process.argv[1])" "{file}"' }]);
    const file = join(dir, 'b & echo pwned > pwned.txt.txt');
    const r = runHook('after-edit.mjs', edit(file), dir);
    assert.equal(r.code, 0, r.stderr);
    assert.equal(existsSync(join(dir, 'pwned.txt')), false);
    assert.equal(readFileSync(join(dir, 'log.txt'), 'utf8'), file);
  });

  test('a failing formatter exits 2 with its output', () => {
    const dir = project([{ ext: ['.ts'], run: ['node', '-e', 'console.error("lint: bad"); process.exit(1)', '{file}'] }]);
    const r = runHook('after-edit.mjs', edit(join(dir, 'a.ts')), dir);
    assert.equal(r.code, 2);
    assert.match(r.stderr, /lint: bad/);
  });

  test('other extensions and projects without config are left alone', () => {
    const dir = project([{ ext: ['.ts'], run: recorder }]);
    assert.equal(runHook('after-edit.mjs', edit(join(dir, 'a.md')), dir).code, 0);
    assert.equal(existsSync(join(dir, 'log.txt')), false);
    const bare = makeDir();
    dirs.push(bare);
    assert.equal(runHook('after-edit.mjs', edit(join(bare, 'a.ts')), bare).code, 0);
  });
});
