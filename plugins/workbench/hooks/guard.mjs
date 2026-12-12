// Guardian hook for PreToolUse. Reads the tool call from stdin.
// Exit 0 lets the call through; exit 2 blocks it and shows stderr to Claude.
//
// Always on:
//   - No reading secret files with Read/Grep, no editing them with Edit/Write/MultiEdit/NotebookEdit.
//   - No reading or writing secret files through the shell (Bash and PowerShell).
//   - No `git add` of a secret, no `git commit` that would include one (`-a` included).
//   - No force-push to main/master, including `+ref` refspecs.
//
// Per project, opt-in through <project>/.claude/guardians.json:
//   { "forbidden": [{ "text": "console.log(", "reason": "Use the logger.", "paths": ["src/"] }],
//     "prePush": "npm test" }        // or an argument array: ["npm", "test"]

import { execSync } from 'node:child_process';
import { basename, relative } from 'node:path';
import { block, loadGuardians, projectDirOf, readEvent } from './lib/event.mjs';
import { runArgv, tail } from './lib/run.mjs';
import { isIgnoreFile, isSecretFile } from './lib/secrets.mjs';
import { commandName, hasShortFlag, parseGit, splitCommand, stripPrefix } from './lib/shell.mjs';

const FILE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const SHELL_TOOLS = new Set(['Bash', 'PowerShell']);
const READ_TOOLS = new Set(['Read', 'Grep']);
const PROTECTED_BRANCH = /^(refs\/heads\/)?(main|master)$/;

// Commands that may name a secret file without reading or changing it.
const METADATA_ONLY = new Set(['test', '[', '[[', 'test-path', 'ls', 'dir', 'get-childitem', 'gci', 'get-item', 'gi', 'stat']);

// ---------- file tools ----------

function newTextOf(tool, input) {
  if (tool === 'Write') return input.content ?? '';
  if (tool === 'Edit') return input.new_string ?? '';
  if (tool === 'MultiEdit') return (input.edits ?? []).map(e => e.new_string ?? '').join('\n');
  if (tool === 'NotebookEdit') return input.new_source ?? '';
  return '';
}

function checkFileEdit(tool, input, projectDir, rules) {
  const path = input.file_path ?? input.notebook_path ?? '';
  if (isSecretFile(path)) {
    block(`Editing ${basename(path)} is blocked: it looks like a secret file. Ask the user to change it by hand.`);
  }

  const rel = relative(projectDir, path).replaceAll('\\', '/');
  const text = newTextOf(tool, input);
  for (const rule of rules.forbidden ?? []) {
    const applies = !rule.paths || rule.paths.some(p => rel.startsWith(p));
    if (applies && rule.text && text.includes(rule.text)) {
      block(`"${rule.text}" is not allowed in ${rel}. ${rule.reason ?? ''}`.trim());
    }
  }
}

// ---------- git ----------

function gitLines(cwd, args) {
  try {
    return execSync(`git ${args}`, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .split('\n').map(s => s.trim()).filter(Boolean);
  } catch {
    return null; // not a git repo, or git missing
  }
}

function checkGitAdd({ args, cwd }) {
  const paths = args.filter(a => !a.startsWith('-'));
  const explicit = paths.filter(isSecretFile);
  if (explicit.length) {
    block(`"git add ${explicit.join(' ')}" is blocked: secret files must not be staged. Add them to .gitignore instead.`);
  }

  const broad = args.some(a => ['-A', '--all', '-u', '--update', '--no-ignore-removal'].includes(a))
    || hasShortFlag(args, 'A') || paths.some(p => p === '.' || p === '*' || p === ':/' || p === './');
  if (!broad) return;
  const candidates = [
    ...(gitLines(cwd, 'ls-files --others --exclude-standard') ?? []),
    ...(gitLines(cwd, 'diff --name-only') ?? []),
  ];
  const secrets = [...new Set(candidates.filter(isSecretFile))];
  if (secrets.length) {
    block(`"git add" would stage secret files (${secrets.join(', ')}). Add them to .gitignore first, then stage files explicitly.`);
  }
}

function checkGitCommit({ args, cwd }) {
  const staged = gitLines(cwd, 'diff --cached --name-only');
  if (staged === null) return;
  const all = args.includes('--all') || hasShortFlag(args, 'a');
  const included = all ? [...staged, ...(gitLines(cwd, 'diff --name-only') ?? [])] : staged;
  const secrets = [...new Set(included.filter(isSecretFile))];
  if (secrets.length) {
    block(`Commit blocked: it would include secret files (${secrets.join(', ')}). Unstage them with "git restore --staged <file>"${all ? ' and commit without -a' : ''}.`);
  }
}

function checkGitPush({ args, cwd }, rules) {
  const refspecs = args.filter(a => !a.startsWith('-')).slice(1); // first positional is the remote
  const forceFlag = args.some(a => ['--force', '--force-with-lease', '--force-if-includes', '--mirror'].includes(a) || a.startsWith('--force-with-lease='))
    || hasShortFlag(args, 'f');
  const forcedRefs = refspecs.filter(r => r.startsWith('+')).map(r => r.slice(1));
  const destination = ref => (ref.includes(':') ? ref.split(':').pop() : ref);

  if (forcedRefs.some(r => PROTECTED_BRANCH.test(destination(r)))) {
    block('Force-push to main/master (via "+refspec") is blocked. Ask the user to do it by hand if it is really intended.');
  }
  if (forceFlag) {
    if (refspecs.some(r => PROTECTED_BRANCH.test(destination(r.replace(/^\+/, ''))))) {
      block('Force-push to main/master is blocked. Ask the user to do it by hand if it is really intended.');
    }
    const branch = gitLines(cwd, 'rev-parse --abbrev-ref HEAD')?.[0];
    if (!refspecs.length && branch && PROTECTED_BRANCH.test(branch)) {
      block(`Force-push while on ${branch} is blocked. Ask the user to do it by hand if it is really intended.`);
    }
  }

  if (rules.prePush) runCheck(rules.prePush, cwd, 'Push blocked');
}

function runCheck(check, cwd, label) {
  if (Array.isArray(check)) {
    const r = runArgv(check, { cwd, timeout: 600_000 });
    if (r.status !== 0) block(`${label}: "${check.join(' ')}" failed. Fix it first.\n${tail(r.error ?? r.output)}`);
    return;
  }
  try {
    // A string check comes from the project's own config, so it may use shell syntax.
    execSync(check, { cwd, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: 600_000 });
  } catch (err) {
    block(`${label}: "${check}" failed. Fix it first.\n${tail(`${err.stdout ?? ''}${err.stderr ?? ''}`)}`);
  }
}

// ---------- shell ----------

function checkShell(command, cwd, rules) {
  for (const segment of splitCommand(command)) {
    const words = stripPrefix(segment.words);
    const name = commandName(words[0]);
    const gitCall = parseGit(words, cwd);

    if (gitCall) {
      const sub = gitCall.sub;
      if (sub === 'add' || sub === 'stage') checkGitAdd(gitCall);
      if (sub === 'commit') checkGitCommit(gitCall);
      if (sub === 'push') checkGitPush(gitCall, rules);
      // git only ever reads or writes secrets through add/commit (handled above); naming them in
      // check-ignore, ls-files, status, rm --cached and log is harmless.
      if (sub !== 'show' && sub !== 'cat-file') {
        checkRedirects(segment.redirects);
        continue;
      }
    }

    checkRedirects(segment.redirects);
    if (METADATA_ONLY.has(name)) continue;
    if ([...words, ...segment.redirects].some(isIgnoreFile)) continue; // e.g. echo ".env" >> .gitignore
    const secret = words.slice(1).find(isSecretFile);
    if (secret) {
      block(`"${words[0]}" on ${secret} is blocked: secret files must not be read or changed by the agent. Ask the user to do it by hand.`);
    }
  }
}

function checkRedirects(redirects) {
  const secret = redirects.find(t => isSecretFile(t) && !isIgnoreFile(t));
  if (secret) block(`Writing to ${secret} through the shell is blocked: it looks like a secret file. Ask the user to change it by hand.`);
}

// ---------- read tools ----------

function checkRead(input) {
  const path = input.file_path ?? input.path ?? '';
  if (isSecretFile(path)) {
    block(`Reading ${basename(path)} is blocked: it looks like a secret file and its content would enter the context. Ask the user for the specific value you need, or read .env.example.`);
  }
}

// ---------- main ----------

const event = await readEvent();
if (!event) process.exit(0);

const tool = event.tool_name;
const input = event.tool_input ?? {};
const projectDir = projectDirOf(event);

if (READ_TOOLS.has(tool)) checkRead(input);
if (FILE_TOOLS.has(tool) || SHELL_TOOLS.has(tool)) {
  const { rules, error } = loadGuardians(projectDir);
  if (error) block(`${error}. Fix the JSON or remove the file.`);
  if (FILE_TOOLS.has(tool)) checkFileEdit(tool, input, projectDir, rules);
  if (SHELL_TOOLS.has(tool)) checkShell(String(input.command ?? ''), event.cwd || projectDir, rules);
}
process.exit(0);
