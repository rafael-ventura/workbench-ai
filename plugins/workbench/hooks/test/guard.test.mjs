// One case (or more) per gap found in the v1 review (G1 to G9), plus the v1 behavior that must keep working.
// Run: node --test plugins/workbench/hooks/test

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { bash, cleanup, git, makeDir, makeRepo, pwsh, runHook, writeFiles } from './helpers.mjs';

const guard = (event, dir) => runHook('guard.mjs', event, dir);
const BLOCK = 2;
const ALLOW = 0;

const dirs = [];
const repo = (...a) => { const d = makeRepo(...a); dirs.push(d); return d; };
const plain = (...a) => { const d = makeDir(...a); dirs.push(d); return d; };
after(() => dirs.forEach(cleanup));

describe('v1 behavior still holds', () => {
  test('blocks editing .env with Edit/Write', () => {
    const dir = plain();
    assert.equal(guard({ tool_name: 'Write', tool_input: { file_path: join(dir, '.env'), content: 'A=1' } }, dir).code, BLOCK);
    assert.equal(guard({ tool_name: 'Edit', tool_input: { file_path: join(dir, 'config', 'prod.pem'), new_string: 'x' } }, dir).code, BLOCK);
  });

  test('allows editing .env.example and ordinary files', () => {
    const dir = plain();
    assert.equal(guard({ tool_name: 'Write', tool_input: { file_path: join(dir, '.env.example'), content: 'A=' } }, dir).code, ALLOW);
    assert.equal(guard({ tool_name: 'Write', tool_input: { file_path: join(dir, 'src', 'env.ts'), content: 'x' } }, dir).code, ALLOW);
  });

  test('blocks commit with a staged secret', () => {
    const dir = repo({ '.env': 'A=1' });
    git(dir, 'add', '-f', '.env');
    assert.equal(guard(bash('git commit -m "wip"'), dir).code, BLOCK);
  });

  test('blocks force-push to main and force-push while on main', () => {
    const dir = repo();
    assert.equal(guard(bash('git push --force origin main'), dir).code, BLOCK);
    assert.equal(guard(bash('git push -f'), dir).code, BLOCK);
  });

  test('allows a normal push and a force-push of a feature branch', () => {
    const dir = repo({}, { branch: 'feat/x' });
    assert.equal(guard(bash('git push origin feat/x'), dir).code, ALLOW);
    assert.equal(guard(bash('git push --force-with-lease origin feat/x'), dir).code, ALLOW);
  });

  test('forbidden text from guardians.json', () => {
    const dir = plain({ '.claude/guardians.json': { forbidden: [{ text: 'console.log(', reason: 'Use the logger.', paths: ['src/'] }] } });
    const r = guard({ tool_name: 'Write', tool_input: { file_path: join(dir, 'src', 'a.ts'), content: 'console.log(1)' } }, dir);
    assert.equal(r.code, BLOCK);
    assert.match(r.stderr, /Use the logger/);
    assert.equal(guard({ tool_name: 'Write', tool_input: { file_path: join(dir, 'scripts', 'a.ts'), content: 'console.log(1)' } }, dir).code, ALLOW);
  });

  test('prePush failing blocks the push, passing lets it through', () => {
    const failing = repo({ '.claude/guardians.json': { prePush: 'node -e "process.exit(1)"' } }, { branch: 'feat/x' });
    assert.equal(guard(bash('git push origin feat/x'), failing).code, BLOCK);
    const passing = repo({ '.claude/guardians.json': { prePush: ['node', '-e', 'process.exit(0)'] } }, { branch: 'feat/x' });
    assert.equal(guard(bash('git push origin feat/x'), passing).code, ALLOW);
  });

  test('a broken guardians.json blocks with a clear message', () => {
    const dir = plain({ '.claude/guardians.json': '{ not json' });
    const r = guard({ tool_name: 'Write', tool_input: { file_path: join(dir, 'a.ts'), content: 'x' } }, dir);
    assert.equal(r.code, BLOCK);
    assert.match(r.stderr, /guardians\.json/);
  });

  test('malformed events never break Claude Code', () => {
    const dir = plain();
    assert.equal(guard({ tool_name: 'Read', tool_input: { file_path: 'x' } }, dir).code, ALLOW);
  });
});

describe('G1: the PowerShell tool is guarded like Bash', () => {
  test('force-push through PowerShell', () => {
    const dir = repo();
    assert.equal(guard(pwsh('git push --force origin main'), dir).code, BLOCK);
  });
  test('commit with staged secret through PowerShell', () => {
    const dir = repo({ '.env': 'A=1' });
    git(dir, 'add', '-f', '.env');
    assert.equal(guard(pwsh('cd sub; git commit -m wip'), dir).code, BLOCK);
  });
});

describe('G2: NotebookEdit is guarded', () => {
  test('forbidden text in a notebook cell', () => {
    const dir = plain({ '.claude/guardians.json': { forbidden: [{ text: 'API_KEY=', reason: 'No keys in notebooks.' }] } });
    const event = { tool_name: 'NotebookEdit', tool_input: { notebook_path: join(dir, 'a.ipynb'), new_source: 'API_KEY="x"' } };
    assert.equal(guard(event, dir).code, BLOCK);
  });
});

describe('G3: writing secrets through the shell', () => {
  const dir = plain();
  for (const cmd of [
    'echo "TOKEN=1" >> .env',
    'echo TOKEN=1 > ./config/.env.local',
    "sed -i 's/a/b/' .env",
    'cat x | tee .env',
    'cp .env.example .env',
    'mv old.txt backend/.env.production',
  ]) {
    test(`bash: ${cmd}`, () => assert.equal(guard(bash(cmd), dir).code, BLOCK));
  }
  for (const cmd of [
    'Set-Content -Path .env -Value "A=1"',
    'Add-Content .env "A=1"',
    '"A=1" | Out-File -FilePath C:\\app\\.env',
    'Copy-Item .env.example .env',
  ]) {
    test(`powershell: ${cmd}`, () => assert.equal(guard(pwsh(cmd), dir).code, BLOCK));
  }
  test('reading a secret through the shell is blocked too', () => {
    assert.equal(guard(bash('cat .env'), dir).code, BLOCK);
    assert.equal(guard(pwsh('Get-Content backend\\.env'), dir).code, BLOCK);
  });
  test('legit commands that mention .env pass', () => {
    assert.equal(guard(bash('echo ".env" >> .gitignore'), dir).code, ALLOW);
    assert.equal(guard(bash('cat .env.example'), dir).code, ALLOW);
    assert.equal(guard(bash('test -f .env && echo yes'), dir).code, ALLOW);
    assert.equal(guard(pwsh('Test-Path .env'), dir).code, ALLOW);
    assert.equal(guard(bash('git commit -m "Load config from .env"'), dir).code, ALLOW);
  });
});

describe('G4: secret reads are blocked (permissions + guard)', () => {
  test('project template denies Read on common secret names', async () => {
    const { readFileSync } = await import('node:fs');
    const { HOOKS } = await import('./helpers.mjs');
    const { SECRET_READ_DENY } = await import('../lib/secrets.mjs');
    const settings = JSON.parse(readFileSync(join(HOOKS, '..', 'templates', 'project', '.claude', 'settings.json'), 'utf8'));
    assert.deepEqual(settings.permissions.deny, SECRET_READ_DENY);
    assert.ok(settings.permissions.deny.includes('Read(**/.env)'));
  });
  test('no deny rule matches .env.example (deny always wins over allow)', async () => {
    const { SECRET_READ_DENY } = await import('../lib/secrets.mjs');
    // Minimal gitignore-style glob: "**/" = any directories (or none), "*" = anything but "/".
    const toRegex = rule => {
      const glob = rule.slice('Read('.length, -1);
      let re = '';
      for (let i = 0; i < glob.length; i++) {
        if (glob.startsWith('**/', i)) { re += '(?:.*/)?'; i += 2; }
        else if (glob[i] === '*') re += '[^/]*';
        else re += /[A-Za-z0-9_\-/]/.test(glob[i]) ? glob[i] : `\\${glob[i]}`;
      }
      return new RegExp(`^${re}$`);
    };
    for (const safe of ['.env.example', 'app/.env.example', '.env.sample', 'web/.env.template']) {
      assert.ok(!SECRET_READ_DENY.some(r => toRegex(r).test(safe)), safe);
    }
    for (const secret of ['.env', 'app/.env.local', '.env.production.local', 'certs/a.pem']) {
      assert.ok(SECRET_READ_DENY.some(r => toRegex(r).test(secret)), secret);
    }
  });
  test('guard blocks Read/Grep of any secret variant and allows .env.example', () => {
    const dir = plain();
    const read = file => ({ tool_name: 'Read', tool_input: { file_path: join(dir, file) } });
    assert.equal(guard(read('.env'), dir).code, BLOCK);
    assert.equal(guard(read('.env.homolog'), dir).code, BLOCK);
    assert.equal(guard(read('certs/server.key'), dir).code, BLOCK);
    assert.equal(guard({ tool_name: 'Grep', tool_input: { pattern: 'TOKEN', path: join(dir, '.env.production') } }, dir).code, BLOCK);
    assert.equal(guard(read('.env.example'), dir).code, ALLOW);
    assert.equal(guard(read('src/index.ts'), dir).code, ALLOW);
    assert.equal(guard({ tool_name: 'Grep', tool_input: { pattern: 'TOKEN', path: dir } }, dir).code, ALLOW);
  });
});

describe('G5: git commit -a picks up modified secrets', () => {
  const setup = () => {
    const dir = repo({ '.env': 'A=1' });
    git(dir, 'add', '-f', '.env');
    git(dir, 'commit', '-q', '-m', 'legacy secret');
    writeFiles(dir, { '.env': 'A=2' });
    return dir;
  };
  test('git commit -am', () => assert.equal(guard(bash('git commit -am "x"'), setup()).code, BLOCK));
  test('git commit -a -m', () => assert.equal(guard(bash('git commit -a -m x'), setup()).code, BLOCK));
  test('git commit --all', () => assert.equal(guard(bash('git commit --all -m x'), setup()).code, BLOCK));
  test('plain commit with nothing secret staged passes', () => assert.equal(guard(bash('git commit -m x'), setup()).code, ALLOW));
});

describe('G6: git add of secrets', () => {
  test('explicit add of .env, even chained with commit', () => {
    const dir = repo({ '.env': 'A=1' });
    assert.equal(guard(bash('git add .env && git commit -m x'), dir).code, BLOCK);
  });
  test('git add -A / . / --all with an unignored secret in the tree', () => {
    const dir = repo({ '.env': 'A=1', 'src/a.ts': 'x' });
    for (const cmd of ['git add -A', 'git add .', 'git add --all', 'git add -A && git commit -m x']) {
      assert.equal(guard(bash(cmd), dir).code, BLOCK, cmd);
    }
  });
  test('git add . is fine when the secret is ignored', () => {
    const dir = repo({ '.env': 'A=1', '.gitignore': '.env\n', 'src/a.ts': 'x' });
    assert.equal(guard(bash('git add .'), dir).code, ALLOW);
  });
  test('git rm --cached .env is allowed (it removes the secret)', () => {
    const dir = repo({ '.env': 'A=1' });
    assert.equal(guard(bash('git rm --cached .env'), dir).code, ALLOW);
  });
});

describe('G7: force-push through a +refspec', () => {
  test('git push origin +main', () => {
    const dir = repo({}, { branch: 'feat/x' });
    assert.equal(guard(bash('git push origin +main'), dir).code, BLOCK);
    assert.equal(guard(bash('git push origin +HEAD:master'), dir).code, BLOCK);
  });
  test('+refspec to a feature branch is allowed', () => {
    const dir = repo({}, { branch: 'feat/x' });
    assert.equal(guard(bash('git push origin +feat/x'), dir).code, ALLOW);
  });
});

describe('G9: commands are tokenized, not regex-matched', () => {
  test('"git commit" inside an echo is not a commit', () => {
    const dir = repo({ '.env': 'A=1' });
    git(dir, 'add', '-f', '.env');
    assert.equal(guard(bash('echo "remember to git commit"'), dir).code, ALLOW);
  });
  test('git -C <dir> commit checks the right repo', () => {
    const outer = plain();
    const inner = repo({ '.env': 'A=1' });
    git(inner, 'add', '-f', '.env');
    assert.equal(guard(bash(`git -C "${inner}" commit -m x`), outer).code, BLOCK);
  });
  test('commands wrapped in bash -c are inspected', () => {
    const dir = repo();
    assert.equal(guard(bash('bash -c "git push --force origin main"'), dir).code, BLOCK);
  });
  test('git push main in a commit message is not a push', () => {
    const dir = repo();
    assert.equal(guard(bash('git commit -m "push --force to main later"'), dir).code, ALLOW);
  });
});
