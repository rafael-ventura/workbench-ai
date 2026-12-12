// What counts as a secret file. Shared by the guardian, its tests and the installer.

const SECRET_FILE = /(^|[\\/])(\.env(\.[\w.-]+)?|\.env\*|credentials\.json|secrets?\.(json|ya?ml)|id_rsa|id_ed25519|id_ecdsa|[\w.-]+\.(pem|pfx|p12|key))$/i;
const SECRET_ALLOWED = /(^|[\\/])\.env[.-](example|sample|template|dist)$/i;
const IGNORE_FILE = /(^|[\\/])\.(git|docker|npm|prettier|eslint)ignore$/i;

/** Removes wrapping quotes and takes the value of `--flag=value`. */
function clean(token) {
  let t = String(token ?? '').trim().replace(/^['"]|['"]$/g, '');
  const eq = t.lastIndexOf('=');
  if (eq !== -1 && t.startsWith('-')) t = t.slice(eq + 1);
  return t.replace(/[\\/]+$/, '');
}

export function isSecretFile(path) {
  const p = clean(path);
  return SECRET_FILE.test(p) && !SECRET_ALLOWED.test(p);
}

export function isIgnoreFile(path) {
  return IGNORE_FILE.test(clean(path));
}

// Read rules for permissions.deny. Explicit names only: in Claude Code a deny rule always wins
// over an allow rule, so a ".env.*" pattern would also hide .env.example. Variants not listed
// here (.env.homolog...) are caught by guard.mjs, which sees Read and Grep too.
export const SECRET_READ_DENY = [
  'Read(**/.env)',
  'Read(**/.env.local)',
  'Read(**/.env.*.local)',
  'Read(**/.env.development)',
  'Read(**/.env.production)',
  'Read(**/.env.staging)',
  'Read(**/.env.test)',
  'Read(**/*.pem)',
  'Read(**/*.key)',
  'Read(**/*.pfx)',
  'Read(**/*.p12)',
  'Read(**/id_rsa)',
  'Read(**/id_ed25519)',
  'Read(**/credentials.json)',
];

/** Kept so these stay readable without a prompt. No deny rule above matches them. */
export const SECRET_READ_ALLOW = [
  'Read(**/.env.example)',
  'Read(**/.env.sample)',
  'Read(**/.env.template)',
];
