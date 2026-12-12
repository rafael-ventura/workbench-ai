#!/usr/bin/env node
// Installs workbench on this machine (Windows, macOS, Linux). Safe to run again.
//
//   node install.mjs                       interactive
//   node install.mjs --yes --stacks=node,web --global-claude-md
//   node install.mjs --dry-run             show what would change
//
// What it does:
//   1. Merges secret-read denials into ~/.claude/settings.json (never removes what you have).
//   2. Optionally installs global/CLAUDE.md as ~/.claude/CLAUDE.md (backing up the old one).
//   3. Adds this marketplace and installs the core plugin plus the stack packs you pick,
//      with the official LSP plugin for each stack.
//   4. MCP at user scope: only Context7. Removes v1 servers that are now in stack packs or retired.

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runArgv } from './plugins/workbench/hooks/lib/run.mjs';
import { SECRET_READ_ALLOW, SECRET_READ_DENY } from './plugins/workbench/hooks/lib/secrets.mjs';

const REPO = dirname(fileURLToPath(import.meta.url));
const MARKETPLACE = 'workbench-ai';

export const STACKS = {
  node: { plugin: 'workbench-node', lsp: 'typescript-lsp', server: ['npm', 'install', '-g', 'typescript-language-server', 'typescript'] },
  python: { plugin: 'workbench-python', lsp: 'pyright-lsp', server: ['npm', 'install', '-g', 'pyright'] },
  dotnet: { plugin: 'workbench-dotnet', lsp: 'csharp-lsp', server: ['dotnet', 'tool', 'update', '--global', 'csharp-ls'] },
  web: { plugin: 'workbench-web' },
};

// v1 installed these at user scope. Serena and Roslyn had zero measured use; the others now ship in stack packs.
const RETIRED_USER_MCPS = ['serena', 'roslyn', 'microsoft-learn', 'nuget', 'playwright'];

/** Adds the secret-read rules to a settings object without dropping or duplicating anything. */
export function mergeSettings(settings = {}) {
  const out = structuredClone(settings);
  out.permissions ??= {};
  const add = (key, rules) => {
    const list = Array.isArray(out.permissions[key]) ? out.permissions[key] : [];
    out.permissions[key] = [...list, ...rules.filter(r => !list.includes(r))];
  };
  add('deny', SECRET_READ_DENY);
  add('allow', SECRET_READ_ALLOW);
  return out;
}

export function parseArgs(argv) {
  const opts = { yes: false, dryRun: false, globalClaudeMd: undefined, stacks: undefined };
  for (const arg of argv) {
    if (arg === '--yes' || arg === '-y') opts.yes = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--global-claude-md') opts.globalClaudeMd = true;
    else if (arg === '--no-global-claude-md') opts.globalClaudeMd = false;
    else if (arg.startsWith('--stacks=')) opts.stacks = arg.slice(9).split(',').map(s => s.trim()).filter(Boolean);
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else throw new Error(`Unknown option: ${arg}`);
  }
  for (const s of opts.stacks ?? []) if (!STACKS[s]) throw new Error(`Unknown stack "${s}". Options: ${Object.keys(STACKS).join(', ')}`);
  return opts;
}

function timestamp() {
  return new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 13).map(l => l.replace(/^\/\/ ?/, '')).join('\n'));
    return;
  }

  const rl = process.stdin.isTTY && !opts.yes ? createInterface({ input: process.stdin, output: process.stdout }) : null;
  const ask = async (question, fallback) => {
    if (!rl) return fallback;
    const answer = (await rl.question(`${question} `)).trim();
    return answer === '' ? fallback : answer;
  };
  const confirm = async (question, fallback) => /^[yYsS]/.test(await ask(`${question} [${fallback ? 'Y/n' : 'y/N'}]`, fallback ? 'y' : 'n'));

  const step = title => console.log(`\n== ${title}`);
  const run = argv => {
    console.log(`$ ${argv.join(' ')}`);
    if (opts.dryRun) return { status: 0, output: '' };
    const r = runArgv(argv, { timeout: 600_000 });
    const out = (r.error ?? r.output ?? '').trim();
    if (out) console.log(out.split('\n').map(l => `  ${l}`).join('\n'));
    if (r.status !== 0) console.log('  (failed, continuing)');
    return r;
  };

  const [major] = process.versions.node.split('.').map(Number);
  if (major < 20) throw new Error(`Node ${process.versions.node} is too old: the hooks need Node 20 or newer (22 LTS recommended).`);
  if (major < 22) console.log(`Note: Node ${process.versions.node} works, but 22 LTS or newer is recommended.`);
  if (runArgv(['claude', '--version']).status !== 0) throw new Error('Claude Code CLI ("claude") not found on PATH. Install it first: https://code.claude.com');

  const claudeDir = join(homedir(), '.claude');
  mkdirSync(claudeDir, { recursive: true });

  // 1. settings.json
  step('Secret-read denials in ~/.claude/settings.json');
  const settingsPath = join(claudeDir, 'settings.json');
  const current = existsSync(settingsPath) ? JSON.parse(readFileSync(settingsPath, 'utf8')) : {};
  const merged = mergeSettings(current);
  if (JSON.stringify(merged) === JSON.stringify(current)) {
    console.log('Already in place.');
  } else if (!opts.dryRun) {
    if (existsSync(settingsPath)) copyFileSync(settingsPath, `${settingsPath}.${timestamp()}.bak`);
    writeFileSync(settingsPath, `${JSON.stringify(merged, null, 2)}\n`);
    console.log('Merged (backup saved next to it).');
  } else {
    console.log('Would merge the deny/allow rules.');
  }

  // 2. global CLAUDE.md
  step('Personal CLAUDE.md');
  const wantGlobal = opts.globalClaudeMd ?? (await confirm('Install global/CLAUDE.md as ~/.claude/CLAUDE.md? It holds personal preferences; edit it first if you are not its author.', false));
  if (wantGlobal) {
    const target = join(claudeDir, 'CLAUDE.md');
    const source = join(REPO, 'global', 'CLAUDE.md');
    if (!opts.dryRun) {
      if (existsSync(target) && readFileSync(target, 'utf8') !== readFileSync(source, 'utf8')) copyFileSync(target, `${target}.${timestamp()}.bak`);
      copyFileSync(source, target);
    }
    console.log(`Installed ${target}`);
  } else {
    console.log('Skipped.');
  }

  // 3. plugins
  step('Plugins');
  const stacks = opts.stacks ?? (await ask(`Stack packs to install (comma separated: ${Object.keys(STACKS).join(', ')}; empty for none):`, ''))
    .split(',').map(s => s.trim()).filter(s => STACKS[s]);
  run(['claude', 'plugin', 'marketplace', 'add', REPO]);
  run(['claude', 'plugin', 'marketplace', 'update', MARKETPLACE]);
  run(['claude', 'plugin', 'install', `workbench@${MARKETPLACE}`]);
  for (const name of stacks) {
    const stack = STACKS[name];
    run(['claude', 'plugin', 'install', `${stack.plugin}@${MARKETPLACE}`]);
    if (stack.server) run(stack.server);
    if (stack.lsp) run(['claude', 'plugin', 'install', `${stack.lsp}@claude-plugins-official`]);
  }

  // 4. MCP servers
  step('MCP servers (user scope)');
  const removeIfPresent = name => {
    if (runArgv(['claude', 'mcp', 'get', name]).status !== 0) return; // not configured anywhere
    run(['claude', 'mcp', 'remove', '-s', 'user', name]);
  };
  RETIRED_USER_MCPS.forEach(removeIfPresent);
  removeIfPresent('context7'); // re-add so a re-run picks up URL changes
  run(['claude', 'mcp', 'add', '-s', 'user', '--transport', 'http', 'context7', 'https://mcp.context7.com/mcp']);

  step('Done');
  console.log('Restart Claude Code. Check with /plugin (installed plugins) and /mcp (servers).');
  console.log('In each project: /workbench:init-project.');
  rl?.close();
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch(err => {
    console.error(`install failed: ${err.message}`);
    process.exit(1);
  });
}
