# Packages

A package is a MODULE that may define, never act. Example
packages ship in `packages/`:

- `packages/greet` — `greet.double(n)`, `greet.answer()`
- `packages/shopmath` — `shopmath.line_total(price, qty)`,
  `shopmath.with_tax(amount, percent)`

Each has `jerusalem.json` (`name`, `version`, `main`,
`dependencies`), `package.jerusalem`, and a README. Run them:

```sh
node host/cli.mjs program examples/packages.jerusalem
```

outputText `["42", "42", "600", "630"]`, status DONE.

## Signed packages and registry

Beyond in-tree examples, the engine carries the full package
organ from Jerusalem 0.52.0, rewritten in Blood: name/version/
range rules, cannot-act detention, canonical signing payload,
manifest hash policy, trusted-key resolution, key-continuity
pinning, install planning (dependency resolution, cycle/
conflict refusal, highest satisfying version), and registry
routing/fetch policy. Policy decisions are Blood; the host does
filesystem syscalls and the Ed25519 primitive (Blood 0.0.28 std
has no Ed25519 — named bound).

Entry points: `node host/cli.mjs pkg` and
`node host/cli.mjs registry` with JSON payloads (see
[CLI.md](CLI.md)), and the host library functions
`publishPackage` / `installPackage` / `listPackages` /
`fetchPackage` in `host/next.mjs`. Publish/install/registry
flows are live-tested in the suite, including tampered-manifest
and untrusted-key refusal. A package that tries to act is
detained at publish, install, and import time.
