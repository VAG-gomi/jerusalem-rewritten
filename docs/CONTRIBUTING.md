# Contributing

Rules that keep this repository honest:

1. **Semantics live in Blood.** `blood/*.blood` is the engine;
   `host/*.mjs` moves bytes only (argv, files, stdin, sockets,
   Ed25519 primitive). A policy decision in JS is a defect.
2. **Differential or it didn't happen.** Behaviour changes need
   oracle vectors from Jerusalem 0.52.0 (`test/gen-oracle-*.mjs`)
   or a named bound in [COMPATIBILITY.md](COMPATIBILITY.md) and
   STATUS. Presence of a feature is never PASS.
3. **Controls with every hunt.** Known-bad must be caught,
   known-good must clear; controls fail => verdict UNKNOWN.
   Bug counts are funnel + REAL/EDGE/THEORETICAL split, never a
   bare number. Finder is not judge: blind refuter rounds use a
   snapshot, seeded controls, and fresh re-refute after fixes.
4. **Ledger fix, never restart.** Trace the wrong section, fix
   only it, add a regression, keep FAIL rounds recorded.
5. **Docs must run.** Every command/output in docs, tutorials
   and examples is executed by the suite. If your doc claim
   cannot be executed, label it UNKNOWN or remove it.
6. **Bounds named, claims capped.** Outside user / production /
   world language stay UNKNOWN until outside evidence exists.
   No npm publish, licence change, or release without owner
   ruling.

Build and test: see [INSTALL.md](INSTALL.md). Blood tests,
node suite, and CI (Blood rebuild from source) must all be
green on the pushed head.
