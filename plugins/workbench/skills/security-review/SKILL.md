---
name: security-review
description: Security review of a diff, branch or whole module - injection, authentication and authorization, secrets, sensitive data exposure, unsafe deserialization, SSRF, dependency vulnerabilities - with an exploit scenario for every finding. Run it when the user types /workbench:security-review or explicitly asks for a security audit. Not for a normal code review (use review).
disable-model-invocation: true
---

# Security review: prove the attack or drop the finding

## Scope
Same as `review`: the current diff by default, a PR number, or a path. For a whole module, start by mapping its entry points (`trace`).

## 1. Map the attack surface
Every place untrusted input enters: HTTP params, headers, cookies, bodies, file uploads, messages from queues, webhooks, CLI args, environment, data read back from the database that a user wrote earlier.

## 2. Check, in order
1. **Injection:** SQL/NoSQL built from strings, shell commands with interpolated input, template injection, path traversal (`../`) in file operations, LDAP/XPath.
2. **AuthN/AuthZ:** endpoints without an auth check, object access without an ownership check (IDOR), role checks done only in the UI, JWT not verified or with `none` alg, session fixation.
3. **Secrets:** keys, tokens or passwords in code, config, tests, logs or error messages. Run `git log -p -S` for suspicious strings if the history is in scope.
4. **Data exposure:** personal or sensitive data in logs, API responses returning more fields than the UI uses, verbose errors in production.
5. **Unsafe processing:** deserializing untrusted data into arbitrary types, XML external entities, SSRF (server fetching a URL the user controls), open redirects, regex that can backtrack catastrophically.
6. **Web specifics:** XSS (unescaped output, `innerHTML`/`dangerouslySetInnerHTML`/`v-html`), CSRF on state-changing requests, CORS with credentials and wildcard origins, missing security headers.
7. **Dependencies:** run the ecosystem's audit tool (for example `npm audit`, `pip-audit`, `cargo audit`, `govulncheck`; the stack plugin names the right one) and report only vulnerabilities reachable from this code.

## 3. Prove each finding
For each one, write the attack: who the attacker is, the exact input, and what they get. If you can't build that scenario, it's a hardening suggestion, not a finding.

## Output
Findings by severity (critical, high, medium, low), each with `file:line`, the exploit scenario, the impact and the smallest fix. Then hardening suggestions, separately. Never test exploits against systems other than local ones.
