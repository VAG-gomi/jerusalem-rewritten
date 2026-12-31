# Council card — NEXT organs pure Blood/Wasm (2026-12-31)

Owner explicit yes after execution/visibility risk explanation:
build + test JEPA, MCP, packages, ecosystem in pure Blood/Wasm;
differential vs Jerusalem 0.52.0 oracle; blind refuter; push + CI +
release next version ONLY if pass; outside user remains UNKNOWN
(never self-declared). No npm publish (separate ruling). Apache-2.0.
Original Jerusalem 0.52.0 paused/unmodified = oracle + judge.

## Plain meaning
v1.0.0 was complete vs the JS-candidate organ inventory; its named
bound was JEPA/MCP/packages/ecosystem absent (present in 0.52.0).
This card closes exactly that bound, organ by organ, no skip:
semantics/decisions in Blood compiled to the one dist/jerusalem.wasm;
JS host only moves bytes and does unavoidable IO primitives
(stdio framing, spawn, HTTP socket, filesystem syscalls, Ed25519
sign/verify primitive — Blood 0.0.28 std has no Ed25519; the
primitive is host, every policy decision around it is Blood).
State crosses as plain JSON data (JEPA weights, package plans),
same transformation pattern as Plus organs in v1.0.0.

## Organs (each separately testable, no skip)
N1 agent core: grammar heads/operators/depths, line parser,
   validator (ASL/GOAL/HOLD detention with synonym+stem classes,
   JEPA order CONTEXT/TARGET/PREDICT/ENERGY/COST, external source,
   VERIFY-after-ACT, REPORT ledger+proof, programming-core static
   gate: FN/MODULE/WHEN/LOOP/SET/LIST/RECORD/IMPORT/INTERFACE...,
   expression parser + builtin arity), narrator, formatter.
N2 JEPA: lineFeatures, createJepa (dim/seed/ema), encode, energy,
   rankCandidates, train (EMA target, variance hinge), weights
   load/export as data, generatePrograms, toPairs.
N3 ML: decision tree, random forest (bootstrap+OOB), MLP
   (tanh/softmax/standardise), evaluateClassifier, trainTestSplit,
   crossValidate (tree/forest/mlp factories as named kinds).
N4 MCP server: JSON-RPC 2.0 stdio decisions (initialize, tools/list,
   tools/call validate/narrate/add/echo, ping, strict arg schema,
   notification/id/params/malformed rules, 8MiB line cap) in Blood;
   host only frames lines.
N5 MCP client core: tool-list validation, allowlist + capability
   classification decision, positional-arg coercion map, response
   classification (id-steal/malformed/result-vs-error), result text
   extraction; host only spawns/framing/timeout/kill.
N6 packages: name/version/range/satisfies/compare, cannot-act
   detention, dependency validation, canonical signing payload,
   manifest field/hash policy, trustedKeys resolution, key
   continuity pin decision, install plan (resolve deps, cycle/
   conflict, highest satisfying, diamond-shared shape), list filter.
   Host: fs syscalls + Ed25519 primitive + transactional write of
   the Blood-approved plan (snapshot/rollback mechanics).
N7 registry: route decision (GET-only, /packages, package file,
   404/405, version validity), fetch verification policy reuses N6;
   host: HTTP socket + capped download + fs.
N8 ecosystem: ECOSYSTEM map + bound text, init project plan
   (name law, refusal decisions from fs-state data, exact scaffold
   file contents), packages/ dir. Native-file build is NOT carried
   (C-subset compiler organ absent; named bound, not hidden).

## Bars (fixed before code; FAIL kept, no bar-moving)
B1 Differential vs 0.52.0 oracle (recorded vectors in repo +
   live-oracle script when present): >=400 cases total —
   agent validate/narrate/parse >=120, JEPA features/energy/rank/
   train/generate >=60, ML tree/forest/mlp/metrics/split/cv >=60,
   MCP server lines + client core >=80, packages ranges/manifest/
   cannot-act/install-plan >=60, ecosystem/registry >=30.
   Verdicts/reasons/values exact; floats rel. tol 1e-9, rank exact.
B2 Controls: known-bad detained/refused (held ACT synonyms, acting
   package, tampered manifest, untrusted key, MCP unknown tool/
   bad args/notification tool-call, JEPA collapse check), known-
   good clear. Control failure => UNKNOWN, stop organ.
B3 Purity: decisions in blood/*.blood; host JS has no Jerusalem
   policy words beyond pass-through/IO (grep audit); host line
   count reported plainly (IO adapters named, not hidden).
B4 Existing suite stays green: Blood tests + full node suite +
   CLI smoke; no v1.0.0 organ regression.
B5 Blind refuter: independent child, snapshot only, >=30 attacks
   across N1-N8 with seeded controls; REAL survivor => ledger
   fix + regression + re-refute, else verdict capped WARN and
   NO release (candidate only).
B6 Push/CI/release ONLY if B1-B5 pass: bump next version (1.1.0),
   push main, CI green on pushed head (Blood rebuild from source),
   Latest release with wasm asset; README/STATUS/CHANGELOG plain:
   outside user/production/world-language UNKNOWN, no npm.
B7 Honesty bounds named: Ed25519 primitive + IO in host; JEPA/ML
   synthetic/small-data bounds as oracle; native C build absent;
   first real host / outside user still next gate.

## Stop rules
Held ACT runs, acting package installs, tampered/untrusted package
accepted, MCP notification executes tool, differential mismatch
unexplained, controls fail => STOP organ, FAIL kept.
Owner stop final. Push/release only inside this card.
