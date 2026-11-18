# Security audit policy

## CI gate

The `Security Audit` workflow gates on **production dependencies only**:

```bash
npm audit --omit=dev --audit-level=high
```

This is the dependency graph that Vercel installs and ships to users. It currently reports **0 vulnerabilities**.

Development tooling is audited separately in CI as a **non-blocking report** so advisories stay visible without blocking every push.

## Accepted dev-only advisory

### GHSA-fc5q-39xc-vjpf — `picomatch` ReDoS

Affected chain:

```text
vitest / vite / tinyglobby / typescript-eslint / eslint-config-next
  -> picomatch (all published versions through 4.0.7)
```

Why it is accepted for now:

- `picomatch` is only present in `devDependencies`; it is not part of the production dependency graph or the deployed server bundle.
- The advisory affects **all published versions** of `picomatch` (latest checked: `4.0.7`). There is no patched release to upgrade to.
- `npm audit fix --force` proposes a breaking downgrade to `vitest@3.1.4`. That would change the test runner and still does not remove the upstream root cause.
- Production installs and builds use `npm ci` with the committed lockfile and remain clean.

Compensating controls:

- CI blocks on `npm audit --omit=dev --audit-level=high`.
- CI prints a non-blocking summary of dev-only advisories on every push.
- The weekly scheduled audit still runs.
- Upgrade paths are rechecked when `picomatch`, `vite`, `vitest`, or `typescript-eslint` publish a patched release.

To verify locally:

```bash
npm run audit:prod   # blocking, mirrors CI
npm run audit:dev    # reports dev-only advisories
```

Remove this exception once an upstream patched version is available.
