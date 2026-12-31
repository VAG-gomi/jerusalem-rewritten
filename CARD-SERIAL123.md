# Council card — Serial 1–3 (2026-12-31)

Owner explicit yes after execution-risk explanation: run/edit/push/CI/
release-if-pass for serial 1–3. Council Runtime live during build.
Baseline OBSERVED before code: v1.1.0 Latest, Blood 62/62, node
180/180, outside user/production/world language UNKNOWN, no npm.
Original Jerusalem 0.52.0 paused/unmodified = oracle + judge.

## Plain meaning
Organs are done; the around-the-language surface is missing.
1. Stranger docs/tutorials — a new person can start unaided.
2. Stdlib parity — original `std/` 110 modules / 172 functions vs
   rewritten 11 core `std_*` functions, and bracket programs
   (ASL/GOAL/HOLD/FN/PRINT/IMPORT…) validate but do not execute.
3. Examples/packages proof — only fib + run.json examples, no
   runnable example packages in-tree.

Root fix, one section: a pure Blood/Wasm bracket-program executor
organ (`blood/program.blood`, command `program`) so std modules,
tutorials, examples and packages actually run in the rewritten
engine — not copied docs claiming they run. JS host only reads
files into a modules map (bytes); every decision (validate gate,
import declaration-only/cannot-act, detention, execution, proof
trace) is Blood.

## Bars (fixed before code; FAIL kept, no bar-moving)
B1 Serial 1: `docs/` stranger set (START_HERE, INSTALL, TUTORIAL,
   LANGUAGE, STDLIB+STD_INDEX, PACKAGES, ECOSYSTEM, JEPA, MCP,
   CLI/API reference, MIGRATION 0.52→rewritten, COMPATIBILITY,
   CONTRIBUTING, FIRST_USER) + `tutorials/` 01–06 (.md + runnable
   .jerusalem each). Every command/output shown in docs/tutorials
   is executed by the test suite; a doc claim that does not run
   fails the suite. README front door clean (history below).
B2 Serial 2: `std/` carries all 110 original modules (172 fns,
   same names); differential vs 0.52.0 oracle: every std function
   called with recorded oracle vectors (>=172 cases, floats rel.
   tol 1e-9, strings/bools exact), plus builtins differential
   (>=30 cases) and executor differential (programs: PRINT output,
   status, memory, proof trace hash exact vs oracle where the
   trace format is carried). Oracle quirks preserved, named
   (e.g. max2.bigger returns b — parity, not silent fix).
B3 Serial 3: `examples/` runnable set (program, stdlib, data,
   detention, packages, jepa/mcp pointers as runnable where the
   engine supports them) + `packages/greet` + `packages/shopmath`
   (manifest + module + README), each example executed in tests
   with exact expected output; package example imports both
   packages and runs; signed publish/install proof already in
   suite stays green. `package.json` files includes docs/
   tutorials/std/examples/packages.
B4 Controls (known-bad must detain/fail, known-good must pass):
   held ACT detained, import that acts/prints detained, import
   cycle refused, unknown import refused, VERIFY false = FAIL,
   division by zero = FAIL with reason, step cap fails closed,
   call-depth cap fails closed. Control failure => UNKNOWN, stop.
B5 Purity: executor + decisions in blood/*.blood; host JS only
   file/argv/stdin bytes. Host line count reported plainly.
B6 Existing suite stays green: Blood tests + full node suite +
   CLI smoke; no v1.1.0 organ regression.
B7 Blind refuter: independent child, snapshot only, >=30 attacks
   across executor/imports/docs-claims/packages with seeded
   controls; REAL survivor => ledger fix + regression + fresh
   re-refute, else verdict capped WARN and NO release.
B8 Push/CI/release ONLY if B1–B7 pass: bump next version (1.2.0),
   push main, CI green on pushed head (Blood rebuild from
   source), Latest release; README/STATUS/CHANGELOG plain:
   outside user/production/world-language UNKNOWN, no npm.
   Serial 4–7 (editor/LSP/browser, native, outside, npm) NOT in
   this card.

## Stop rules
Held action executes, acting import runs, differential mismatch
unexplained, doc example does not run, controls fail => STOP,
FAIL kept. Owner stop final. Push/release only inside this card.
