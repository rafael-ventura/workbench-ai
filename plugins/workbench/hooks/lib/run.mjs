// Runs a command given as an argument array, without a shell, on any OS.
// Used wherever a value we don't control (an edited file name) goes into a command line.
//
// Windows needs care: `npx`, `prettier` and most Node CLIs are `.cmd` shims, and Node refuses
// to spawn those without a shell. For them we go through `cmd.exe` ourselves and refuse any
// argument containing characters cmd would interpret, so a file named `a&calc.ts` can't run code.

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { delimiter, extname, isAbsolute, join } from 'node:path';

const IS_WINDOWS = process.platform === 'win32';
const CMD_UNSAFE = /[%!^&|<>"()\r\n]/;

function findOnPath(command) {
  if (isAbsolute(command) || command.includes('/') || command.includes('\\')) return command;
  const dirs = (process.env.PATH ?? process.env.Path ?? '').split(delimiter).filter(Boolean);
  const exts = IS_WINDOWS ? (process.env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD').split(';') : [''];
  for (const dir of dirs) {
    for (const ext of extname(command) ? [''] : exts) {
      const candidate = join(dir, command + ext.toLowerCase());
      if (existsSync(candidate)) return candidate;
    }
  }
  return command;
}

function quoteForCmd(arg) {
  if (CMD_UNSAFE.test(arg)) {
    throw new Error(`refusing to pass ${JSON.stringify(arg)} to cmd.exe: it contains shell metacharacters`);
  }
  return arg === '' || /\s/.test(arg) ? `"${arg}"` : arg;
}

/**
 * @param {string[]} argv  command and arguments, e.g. ['npx', 'prettier', '--write', file]
 * @returns {{ status: number|null, output: string, error?: string }}
 */
export function runArgv(argv, { cwd, timeout = 120_000 } = {}) {
  const [command, ...args] = argv;
  const resolved = findOnPath(command);
  const options = { cwd, timeout, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] };

  let result;
  if (IS_WINDOWS && /\.(cmd|bat)$/i.test(resolved)) {
    let line;
    try {
      line = [resolved, ...args].map(quoteForCmd).join(' ');
    } catch (err) {
      return { status: null, output: '', error: err.message };
    }
    result = spawnSync(process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', `"${line}"`], {
      ...options,
      windowsVerbatimArguments: true,
    });
  } else {
    result = spawnSync(resolved, args, options);
  }

  if (result.error) return { status: null, output: '', error: result.error.message };
  return { status: result.status, output: `${result.stdout ?? ''}${result.stderr ?? ''}` };
}

/** Last lines of a command's output, enough for Claude to act on without flooding the context. */
export function tail(text, lines = 20) {
  return String(text ?? '').trim().split('\n').slice(-lines).join('\n');
}
