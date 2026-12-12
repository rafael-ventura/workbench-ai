import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseGit, splitCommand } from '../lib/shell.mjs';

const words = cmd => splitCommand(cmd).map(s => s.words);

test('splits on && || ; | & and new lines, respecting quotes', () => {
  assert.deepEqual(words('a && b || c; d | e & f\ng'), [['a'], ['b'], ['c'], ['d'], ['e'], ['f'], ['g']]);
  assert.deepEqual(words('echo "a && b; c"'), [['echo', 'a && b; c']]);
  assert.deepEqual(words("echo 'x | y'"), [['echo', 'x | y']]);
});

test('collects redirection targets, ignoring descriptor duplication', () => {
  assert.deepEqual(splitCommand('echo a >> .env 2>&1'), [{ words: ['echo', 'a'], redirects: ['.env'] }]);
  assert.deepEqual(splitCommand('cmd 2>$null'), [{ words: ['cmd'], redirects: ['$null'] }]);
  assert.deepEqual(splitCommand('x &> out.log'), [{ words: ['x'], redirects: ['out.log'] }]);
});

test('expands bash -c and pwsh -Command', () => {
  assert.deepEqual(words('bash -c "git status && git push"'), [['git', 'status'], ['git', 'push']]);
  assert.deepEqual(words('pwsh -Command "Set-Content .env x"'), [['Set-Content', '.env', 'x']]);
});

test('drops env assignments and wrappers', () => {
  assert.deepEqual(words('FOO=1 sudo git push'), [['git', 'push']]);
});

test('keeps Windows paths intact', () => {
  assert.deepEqual(words('Get-Content C:\\app\\.env'), [['Get-Content', 'C:\\app\\.env']]);
});

test('parses git global options', () => {
  assert.deepEqual(parseGit(['git', '-C', '/r', '-c', 'a=b', '--no-pager', 'commit', '-am', 'x'], '/'), {
    sub: 'commit', args: ['-am', 'x'], cwd: parseGit(['git', '-C', '/r', 'x'], '/').cwd,
  });
  assert.equal(parseGit(['echo', 'git'], '/'), null);
});
