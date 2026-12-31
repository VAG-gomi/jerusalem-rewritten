# Council card — compiler codegen organ (2026-12-31)

Owner yes (execution authorized): compiler codegen for Jerusalem
Rewritten, differential, blind refuter, push, CI, Latest if pass;
npm publish = owner later (not this run); browser/playground last
(not this run). Baseline: v1.4.1 main 4ae0593, Blood 72/72,
node 213/213, wasm SHA-256
5331151f5dbdd39efdeca27eedcd7a98a33e66bfb72ca2110d0f9fc202cddc04.
Named gap being closed (README): candidate `compileToWasm`
per-program Wasm byte emission was the one non-carried surface;
pure route was a proof-hashing interpreter inside Wasm
(T1/T3/T4 ~1478/301/242ms vs candidate codegen ~1.5/0.7/0.3ms).

## Build (one organ, ledger rule: candidate semantics preserved)
- `blood/codegen.blood`: same AST (syntax.blood) -> real .wasm
  bytes emitted directly in Blood. No JS semantics, no imports in
  the emitted module (memory + run()->i64 only), checked i64
  overflow traps, sound flow-insensitive kind inference with
  over-refusal (mixed/unknown kind = compile refusal, never
  pointer arithmetic), tagged arrays/strings, heap limit
  64 pages, defined-flag traps, reachable-functions-only,
  stdlib flag parity. Refusal error shapes mirror candidate
  (`type:X_on_Y`, `unbound:`, `arity:`, `unknown_fn:`,
  `reserved_*`, `array_cap_out_of_range:`, `str_capacity:`).
- Command `compile` {source, stdlib} on Node CLI + native binary
  (dispatch_cmd): {ok, bind, byteLength, sha256, magic, wasmBase64}
  or {ok:false, error}. Translation only: no detention/proof claim
  for compiled modules (proof path stays eval/run interpreter);
  emitted module has no host imports, so execution cannot reach
  host tools/files/network by construction.
- Host execution adapter (Node): `compileRun(source, opts)` in
  host/host.mjs — Blood compiles, host only instantiates the
  emitted bytes (runtime primitive, like Ed25519 in host) and
  returns value/valueStr or trapped. Native binary compiles
  (bytes out); it does not embed a Wasm runtime for compiled
  modules — named bound.
- Version 1.5.0 synced (package.json, blood/main.blood,
  blood/package.blood, editor/package.json); docs/COMPILER.md;
  README/STATUS/CHANGELOG/RELEASE-NOTES/COMPATIBILITY/CLI updated.
  npm tarball prepared only; registry publish owner later.

## Bars (frozen before code)
B1 Differential vs interpreter (eval) AND candidate
   compileToWasm/runWasm: >=300 seeded programs (arith, loops,
   functions/recursion, arrays, strings, stdlib) value-exact;
   trap programs trap on compiled route; refusal programs refuse
   with candidate-shaped errors. Byte-identical module vs
   candidate where candidate compiles the same program is the
   target; any byte divergence must be named + value/trap
   differential still exact (never silently weaker).
B2 Controls: known-bad (overflow, div0, OOB, capacity, mixed
   kind, unbound, arity, reserved, heap exhaustion) caught;
   known-good (boundary i64, empty, multibyte UTF-8, stdlib)
   clear. Control failure => verdict UNKNOWN.
B3 Bench exact first: T1/T3/T4 compiled execution medians
   reported beside interpreter medians, same day; no speed claim
   beyond measured tasks. Compile time reported separately.
B4 Blind refuter (finder != judge, fresh child, snapshot copy):
   attacks codegen only + differential fuzz; REAL survivors
   ledger-fixed + regressions, fresh round until PASS BOUNDED
   or cap; FAIL rounds kept in STATUS.
B5 Full suite: Blood tests + node suite green locally; push
   snapshot (sealed/blind excluded, staged list shown), CI green
   claimed only from the actual run; Latest release only if CI
   pass (browser/owner step last if App cannot). npm publish
   NOT done here. Browser/playground NOT built here.
Bounds named, not hidden: compiled module carries no proof hash
chain; recursion depth in compiled module is host-stack bound
(interpreter cap 500 named separately); over-refusal of
mixed-kind programs (interpreter still runs them); heap 4MiB
fixed, bump alloc no GC; outside user/production/world UNKNOWN.
Stop: compiled route returns a wrong value, lets a held/host
effect run, or kind inference admits pointer arithmetic => STOP,
FAIL kept. Owner stop final.
