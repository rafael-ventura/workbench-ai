// Minimal shell tokenizer for Bash and PowerShell command lines.
// It is not a full parser. It only has to be good enough to tell *which command runs*
// and *which files it touches*, so the guardian stops matching text inside quotes
// (`echo "git commit"`) and starts seeing commands hidden behind operators
// (`a && git commit -am x`), wrappers (`bash -c "..."`) and redirections (`> .env`).

import { basename, isAbsolute, resolve } from 'node:path';

const WRAPPERS = new Set(['sudo', 'command', 'env', 'time', 'nohup', 'exec', 'xargs']);
const SHELLS = {
  bash: ['-c'], sh: ['-c'], zsh: ['-c'], dash: ['-c'],
  pwsh: ['-c', '-command'], powershell: ['-c', '-command'],
  cmd: ['/c', '/k'],
};

/**
 * Splits a command line into segments. Each segment is one simple command:
 * `{ words: string[], redirects: string[] }`, where `redirects` holds the targets of
 * `>`, `>>`, `<` and friends. Separators: `&&`, `||`, `;`, `|`, `&` and new lines.
 * Commands passed to `bash -c`, `pwsh -Command`, `cmd /c` etc. are expanded in place.
 */
export function splitCommand(command, depth = 0) {
  const segments = [];
  let words = [];
  let redirects = [];
  let cur = '';
  let started = false;
  let quote = null;
  let expectTarget = false;

  const endWord = () => {
    if (started) {
      if (expectTarget) {
        redirects.push(cur);
        expectTarget = false;
      } else {
        words.push(cur);
      }
    }
    cur = '';
    started = false;
  };
  const endSegment = () => {
    endWord();
    if (words.length || redirects.length) segments.push({ words, redirects });
    words = [];
    redirects = [];
    expectTarget = false;
  };

  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    const next = command[i + 1];

    if (quote) {
      if (c === quote) quote = null;
      else if (c === '\\' && quote === '"' && next !== undefined && '"\\$`'.includes(next)) cur += command[++i];
      else cur += c;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      started = true;
      continue;
    }
    if (c === '\\' && (next === '\n' || (next === '\r' && command[i + 2] === '\n'))) {
      i += next === '\r' ? 2 : 1; // line continuation
      continue;
    }
    if (c === ' ' || c === '\t') {
      endWord();
      continue;
    }
    if (c === '\n' || c === '\r' || c === ';') {
      endSegment();
      continue;
    }
    if (c === '&' && next === '>') {
      // `&>file` and `&>>file` redirect both streams
      endWord();
      i += command[i + 2] === '>' ? 2 : 1;
      expectTarget = true;
      continue;
    }
    if ((c === '&' && next === '&') || (c === '|' && next === '|')) {
      endSegment();
      i++;
      continue;
    }
    if (c === '|' || c === '&') {
      endSegment();
      continue;
    }
    if (c === '>' || c === '<') {
      // A word made only of digits right before is a file descriptor (`2>`), not an argument.
      if (/^\d+$/.test(cur) && started) {
        cur = '';
        started = false;
      }
      endWord();
      if (next === '>' && c === '>') i++;
      if (command[i + 1] === '&' && /\d|-/.test(command[i + 2] ?? '')) {
        i += 2; // `2>&1`: duplicates a descriptor, no file involved
        continue;
      }
      expectTarget = true;
      continue;
    }
    cur += c;
    started = true;
  }
  endSegment();

  if (depth > 3) return segments;
  return segments.flatMap(seg => expandWrapped(seg, depth));
}

function expandWrapped(segment, depth) {
  const words = stripPrefix(segment.words);
  if (!words.length) return [segment];
  const exe = commandName(words[0]);
  const flags = SHELLS[exe];
  if (!flags) return [{ ...segment, words }];
  const idx = words.findIndex((w, i) => i > 0 && flags.includes(w.toLowerCase()));
  if (idx === -1 || idx + 1 >= words.length) return [{ ...segment, words }];
  const inner = words.slice(idx + 1).join(' ');
  return [...splitCommand(inner, depth + 1), ...(segment.redirects.length ? [{ words: [], redirects: segment.redirects }] : [])];
}

/** Drops leading `VAR=value` assignments and wrappers like `sudo` or `env`. */
export function stripPrefix(words) {
  let i = 0;
  while (i < words.length && (/^[A-Za-z_][A-Za-z0-9_]*=/.test(words[i]) || WRAPPERS.has(words[i]))) i++;
  return words.slice(i);
}

/** `C:\Program Files\Git\cmd\git.exe` -> `git`; `Set-Content` -> `set-content`. */
export function commandName(word) {
  return basename(word ?? '').replace(/\.(exe|cmd|bat|ps1)$/i, '').toLowerCase();
}

const GIT_OPTS_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--config-env']);

/**
 * Parses a segment that runs git. Returns `{ sub, args, cwd }` or null.
 * Understands global options before the subcommand, e.g. `git -C ../repo -c x=y commit -am msg`.
 */
export function parseGit(words, cwd) {
  if (commandName(words[0]) !== 'git') return null;
  let dir = cwd;
  let i = 1;
  while (i < words.length && words[i].startsWith('-')) {
    const w = words[i];
    if (w === '-C') {
      const target = words[i + 1] ?? '.';
      dir = isAbsolute(target) ? target : resolve(dir, target);
      i += 2;
    } else if (GIT_OPTS_WITH_VALUE.has(w)) {
      i += 2;
    } else {
      i += 1;
    }
  }
  if (i >= words.length) return null;
  return { sub: words[i], args: words.slice(i + 1), cwd: dir };
}

/** True when a short-option cluster like `-am` or `-uf` contains the given letter. */
export function hasShortFlag(args, letter) {
  return args.some(a => /^-[A-Za-z]+$/.test(a) && a.slice(1).includes(letter));
}
