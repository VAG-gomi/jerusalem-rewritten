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
| Plus organs (council/hunt/packet) | Exact vs Plus 0.15.0 | equivalence suite |
| Host tools for ACT | Absent | pure engine registers none; ACT detains unregistered |
| JEPA verbs inside program runs | Absent | fail closed; `jepa` command instead |
| Call depth | Bounded | cap 400 vs original 50000 |
| Editor/LSP/browser | Absent | serial 4 |
| Native binary / C-file build | Absent | serial 5 |
| npm publish / hosting | Absent | serial 7, owner ruling |
| Outside user / production | UNKNOWN | never self-declared; first real host is the gate |

Serial list: 1 docs/tutorials ✓, 2 stdlib parity ✓,
3 examples/packages ✓, 4 editor/LSP/browser, 5 native,
6 outside/production, 7 npm/hosting ruling.
