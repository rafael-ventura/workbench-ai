import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { mergeSettings, parseArgs, STACKS } from '../install.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

test('G4: installer merges secret-read denials without losing existing rules', () => {
  const merged = mergeSettings({ theme: 'auto', permissions: { deny: ['Bash(rm -rf:*)', 'Read(**/.env)'], allow: ['Bash(npm test:*)'] } });
  assert.equal(merged.theme, 'auto');
  assert.ok(merged.permissions.deny.includes('Bash(rm -rf:*)'));
  assert.ok(merged.permissions.deny.includes('Read(**/.env.local)'));
  assert.equal(merged.permissions.deny.filter(r => r === 'Read(**/.env)').length, 1);
  assert.ok(merged.permissions.allow.includes('Bash(npm test:*)'));
  assert.ok(merged.permissions.allow.includes('Read(**/.env.example)'));
  assert.deepEqual(mergeSettings(merged), merged, 'idempotent');
});

test('parses options and rejects unknown stacks', () => {
  assert.deepEqual(parseArgs(['--yes', '--stacks=node,web']).stacks, ['node', 'web']);
  assert.throws(() => parseArgs(['--stacks=cobol']), /Unknown stack/);
});

test('every stack pack and the core are in the marketplace and have a manifest', () => {
  const market = JSON.parse(readFileSync(join(ROOT, '.claude-plugin', 'marketplace.json'), 'utf8'));
  const names = market.plugins.map(p => p.name);
  for (const plugin of ['workbench', ...Object.values(STACKS).map(s => s.plugin)]) {
    assert.ok(names.includes(plugin), `${plugin} missing from marketplace.json`);
    const manifest = JSON.parse(readFileSync(join(ROOT, 'plugins', plugin, '.claude-plugin', 'plugin.json'), 'utf8'));
    assert.equal(manifest.name, plugin);
  }
});

test('every skill has name and description frontmatter matching its folder', () => {
  for (const plugin of readdirSync(join(ROOT, 'plugins'))) {
    const dir = join(ROOT, 'plugins', plugin, 'skills');
    if (!existsSync(dir)) continue;
    for (const skill of readdirSync(dir)) {
      const text = readFileSync(join(dir, skill, 'SKILL.md'), 'utf8');
      const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? '';
      assert.match(front, new RegExp(`^name: ${skill}$`, 'm'), `${plugin}/${skill}: name`);
      assert.match(front, /^description: .{40,}/m, `${plugin}/${skill}: description`);
    }
  }
});

test('the core plugin stays stack-agnostic', () => {
  const offenders = [];
  const walk = dir => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) { if (entry.name !== 'test') walk(path); continue; }
      if (/dotnet|c#|nuget|dracma|vue|angular|serena|roslyn/i.test(readFileSync(path, 'utf8'))) offenders.push(path);
    }
  };
  walk(join(ROOT, 'plugins', 'workbench'));
  assert.deepEqual(offenders, []);
});
