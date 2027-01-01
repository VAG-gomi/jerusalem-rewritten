# Compatibility matrix — vs Jerusalem 0.52.0

Exact = differential-tested equal to recorded 0.52.0 oracle
vectors. Bounded = works with a named limit. Absent = not
carried, named, never implied.

| Surface | State | Evidence / bound |
|---|---|---|
| Agent gate (ASL/HOLD/detention/JEPA order) | Exact | next-differential suite |
| Bracket program execution + proof trace | Exact | serial differential: status/reason/output/memory/proof/steps |
| Builtins (33) | Exact, bounded | ASCII upper/lower; codepoint text indexes (original UTF-16 astral); bounded fromjson |
| std modules 110 / 172 fns | Exact | every fn vs oracle vectors; quirks preserved |
| Examples/tutorials/cookbook | Exact | shipped files vs oracle vectors |
| Example packages greet/shopmath | Exact | import + run proof |
| Signed packages/registry/ecosystem | Exact policy | live publish/install/fetch tests; Ed25519 primitive in host |
| JEPA + ML | Exact within tol | floats rel. 1e-9, rank exact; synthetic/small-data bound |
| MCP server/client core | Exact decisions | differential + live client; 8MiB line law |
| Compute surface (i64 interpreter, bind, proof) | Exact vs candidate | 760-case differential; proof-hashing speed bound |
| Compiler codegen (per-program .wasm) | Exact vs candidate, three named divergences | byte-identical modules where candidate compiles, 320 seeded differential; pure string/array element programs compile here, candidate refuses (strictly less refusal); parser depth cap 200 refuses deep unary chains candidate accepts; duplicate_fn error names alphabetically-first duplicate at EOF (candidate: first-encountered at second definition) — error text only; no proof chain/fuel in compiled run (named) |
| Plus organs (council/hunt/packet) | Exact vs Plus 0.15.0 | equivalence suite |
| Host tools for ACT/DELEGATE | Exact | demo tools in Blood; custom host tools detention-checked in Blood, then NEED_TOOL replay (cap 128 calls, JSON results); differential exact |
| JEPA verbs inside program runs | Exact | CONTEXT/TARGET/COST/PREDICT/ROLLOUT/ENERGY with injected jepaWeights; without weights exact oracle failure; differential exact incl. proof |
| Call depth | Bounded | cap 400 vs original 50000 |
| Editor/LSP | Exact | serial 4 (v1.3.0) |
| Debugger | Exact | v1.6.0 debug command + debugProgram, steps/status/output/proof differential exact |
| Browser/playground | Bounded | v1.6.0 static page, demo tools only, no stdlib IMPORT bundle; protocol node-tested, live-browser eye owner step |
| Native binary | Exact | serial 5 (v1.4.0); compile byte-equal to Node route, no embedded Wasm runtime for compiled modules |
| REPL | Exact, bounded | v1.7.0 createRepl + repl CLI/native; buffer caps fail-closed (oracle uncapped) |
| Type checker | Exact | v1.7.0 checkTypes differential exact incl. FN scope, interfaces (self-extends oracle parity), fixed shapes; Object.prototype-named variables named divergence (oracle {} prototype pollution not replicated); TS declarations shipped |
| Registry hosting | Exact | v1.7.0 registry-serve CLI; HTTP differential vs oracle server (list/manifest/source/404/405/symlink) |
| Playground hosting | Bounded | v1.7.0 serve CLI allowlist static host; Pages needs wasm-build workflow + enable = owner step, not live |
| npm publish | Prepared v1.7.0 | registry publish = owner step, verified separately |
| Outside user / production | UNKNOWN | never self-declared; first real host is the gate |

Serial list: 1 docs/tutorials ✓, 2 stdlib parity ✓,
3 examples/packages ✓, 4 editor/LSP ✓, 5 native ✓,
6 outside/production UNKNOWN, 7 npm prepared (owner publish).
Compiler codegen ✓ v1.5.0. Debugger + host ACT + JEPA-in-program
+ browser playground ✓ v1.6.0 (CARD-REMAINING.md).
REPL + types + registry/playground hosting ✓ v1.7.0
(CARD-REPL-TYPES-HOSTING.md).
