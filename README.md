# Jerusalem Rewritten — pure Blood/Wasm v1.1.0

Owner explicit yes (2026-12-31, execution-risk explained): JEPA, MCP,
packages and ecosystem — the named absent bound of v1.0.0 — built
organ-by-organ in pure Blood/Wasm (CARD-NEXT.md), differential vs
Jerusalem 0.52.0 oracle, blind refuter, push + CI + Latest release.
**Outside user / production / world language: UNKNOWN, not claimed.**
No npm publish (`private: true` kept). Apache-2.0.

New organs (Blood decisions; JS host only IO primitives — stdio
framing, spawn, HTTP, filesystem syscalls, Ed25519 sign/verify
primitive Blood 0.0.28 std does not carry; every policy verdict is
Blood): agent core (grammar/parser/validator detention/narrator),
JEPA (features/encode/energy/rank/train, weights as data) + ML
(tree/forest/MLP/metrics/split/crossval), MCP server (JSON-RPC stdio,
8MiB line law) + client core (allowlist/coercion/id law), signed
packages (cannot-act detention, manifest/hash/trusted-key/continuity
policy, install plan) + registry routing/fetch policy, ecosystem
map + init scaffold plan. CLI adds agent-validate/parse/narrate/
format, jepa, ml, pkg, registry, ecosystem, mcp-server.

Evidence: Blood tests 62/62; node suite 180/180 incl. differential
vs 0.52.0 recorded oracle vectors (agent/JEPA/ML/MCP/packages/
ecosystem) and live host publish/install/registry/MCP-client tests;
blind refuter round 1 FAIL kept (446 attempts, 6 REAL / 2 roots:
payload cap + CLI flush), round 2 FAIL kept (1 REAL: >2^53 numbers
refused/masked), both ledger-fixed with regressions, fresh blind
round 3 PASS BOUNDED (93 attacks = 80 HELD + 13 EDGE + 0 REAL,
controls 6/6; see STATUS.md). Wasm 1449310 bytes,
SHA-256 `61fc7e60be0d5704dead237fa7d2b04523ec161416c0fb880896d0d5d2b512bf` (CI rebuilds from Blood source).

Bounds named: Ed25519 primitive + IO in host (818 host lines,
decisions in Blood); JEPA/ML synthetic/small-data bounds as oracle,
protocol caps fail-closed; native C-file build not carried;
first real host / outside user remains next gate.

---

# Jerusalem Rewritten — pure Blood/Wasm v1.0.0

Owner order 2026-12-31: complete version, pure Blood/Wasm, organ-by-organ
no skip (CARD-PURE.md). Every organ of the JS candidate below (0.4.0)
is rewritten in Blood 0.0.28 (`blood/*.blood`, ~5900 lines) and compiled
to one `dist/jerusalem.wasm`. JS remains only as thin host
(`host/host.mjs` + `host/cli.mjs`, 101 lines: load wasm, move bytes,
argv/files/print/exit — no Jerusalem semantics). Candidate JS in `src/`
is differential oracle + historical record only; it is not in the
shipped runtime path or package `files`.

**v1.0.0 Latest. Owner eye PASS (owner explicit yes, 2026-12-31, after
the execution/visibility risk was explained).** Apache-2.0. No npm
publish (`private: true` kept — npm is a separate owner ruling).
Bounds still named, not claimed away: no outside user / first real
host yet, production not established, not world language. 1.0.0 is
the owner-ruling release of the complete-vs-candidate-inventory pure
Blood/Wasm build; it does not prove outside/production use.

## Run (pure route)
```sh
node host/cli.mjs version
echo '{"source":"return 6*7;"}' | node host/cli.mjs eval
node host/cli.mjs laws law.txt
node host/cli.mjs controls
# rebuild from Blood source (Blood 0.0.28):
cd blood && blood test . && blood build jerusalem.main \
  --target wasm32-unknown-unknown --emit cdylib --release \
  --wasm-stack-size 33554432 -o ../dist/jerusalem.wasm
node --test --test-concurrency=1 test/*.test.mjs   # suite + differential
node bench/bench-pure.mjs
```
Commands: version laws bind eval run adjudicate headline ownership
effects property json-parse json-stringify proof-verify hunt controls
plus sha. Guarded `run` payload: `{law, source, stdlib, claim, action,
heldActions}` — detention, law PERMIT, claim gate, exact bind, then
execute in Wasm; proof hash/steps identical to candidate interpreter.

## Evidence (builder-side; refuter verdict in STATUS.md)
- Blood organ tests 27/27. Differential vs candidate: 760 counted cases
  (120 seeded programs value+proof-hash+steps+bind exact, laws,
  adjudicate, ownership/effects, JSON, proof-verify, Plus
  proofGate/council/packet/ledger/hash53, hunt) — all pass.
- Hunt controls 10/10 bad kinds found, 0/10 good flagged.
- Bench exact T1/T3/T4; pure medians ~1478/301/242ms vs candidate
  per-program Wasm codegen ~1.5/0.7/0.3ms same-day. Bound named: pure
  route is a proof-hashing interpreter inside Wasm (SHA-256 per trace
  step, candidate-identical proof), not per-program codegen; the
  candidate `compileToWasm` byte-emission API is the one named
  non-carried surface. Speed claim: none beyond tasks run.

## Bounds (named, not hidden)
Complete = complete against candidate organ inventory (CARD-PURE.md),
not all of Jerusalem 0.52.0 (JEPA/MCP/ecosystem/packages absent).
Oracle-as-data for hunt (candidate executed JS closures via node:vm —
host-only surface). Stateful Plus objects are plain-data state in/out.
Normalize = NFKC compatibility fold for letter/digit forms
(math alphanumeric, circled, parenthesized, fullwidth, ligatures,
long-s, super/subscripts, roman numerals) + zero-width strip + case
fold; full NFKC composition/confusable/diacritic fold not carried.
Result `value` is a JSON number only inside ±(2^53-1); larger i64
results travel as exact strings in both `value` and `valueStr`. Blood is pre-alpha. Recursion cap 500, fuel cap named
in interpreter. Outside-user/production proof remains the next gate.

---
# History — Wasm+Blood v0.4.0 candidate (Plus organs bridged in)
(Historical section; superseded for version/eye/release by v1.0.0 above.)

Owner lifted the Jerusalem pause (2026-12-30), ordered the rewrite
Wasm+Blood way organ by organ, then ordered Jerusalem Plus rewritten
into this bridge (CARD-PLUS.md). Plus 0.15.0 organs carried forward
organ-by-organ into src/plus/ (ledger rule — hardened code preserved,
bridge seams rewritten); Plus standalone untouched.
**Not production. Not world language. Owner eye UNJUDGED.**
Public repository snapshot (owner explicit yes 2026-12-31, after the
execution/visibility risk was explained). Licence: **Apache-2.0**
(owner ruling 2026-12-31) — see [LICENSE](LICENSE),
Copyright 2026 Shariya Kabir. The original Jerusalem repository is
MIT; this rewrite is Apache-2.0, a separate grant for this code.
No npm publish yet (`private: true` in package.json is the npm
guard, not repository visibility; removing it is a separate owner
ruling). Candidate prerelease only: not production, not world
language, owner eye UNJUDGED, verdict WARN (see STATUS.md).

## Repository family chain (two repositories)

1. **Original Jerusalem** — [VAG-gomi/Jerusalem-language-](https://github.com/VAG-gomi/Jerusalem-language-)
   — v0.52.0, MIT, npm `jerusalem-language`. The complete-inside
   language: grammar, runtime, proof, JEPA-family organs, Council
   modes. Paused at v0.52.0; it is the baseline and judge, unchanged
   by this rewrite.
2. **Jerusalem Rewritten (this repository)** —
   [VAG-gomi/jerusalem-rewritten](https://github.com/VAG-gomi/jerusalem-rewritten)
   — v1.0.0 Latest, public, Apache-2.0 (LICENSE in this repo),
   owner eye PASS; no npm publish.

### What happened (the rewrite, plain)
The owner lifted the Jerusalem pause on 2026-12-30 only for a rewrite:
Jerusalem's laws/proof were kept as judge, compute was rewritten onto
a direct WebAssembly backend (real .wasm bytes, no C detour), Blood
0.0.28 lessons (ownership, effects, property-shrinking) became safety
organs, and then Jerusalem Plus v0.15.0 organs were carried in
organ-by-organ (hardened code preserved, bridge seams rewritten)
instead of a wholesale merge — the owner ruled a wholesale shift
would be a compatibility war / drifting. Independent refuter rounds
found and ledger-fixed REAL defects each round; the last fix round is
builder-verified, so the verdict stays **WARN**, not PASS. This repo
starts with fresh history; blind/sealed test labels are excluded and
never shipped.

## Plain meaning
Jerusalem 0.52.0 laws/proof stay the judge. Blood 0.0.28 lessons
(ownership, effects, property-shrinking) are safety organs. Compute
runs on a real Wasm backend emitted directly as .wasm bytes (no
clang/C detour) — translation is fast, benchmark preserved below.
Interpreter is the proof-carrying path (hash-chained trace, bounded
summaries; the old O(n²) PUSH defect fixed by design).

## Organs (each file = one organ, bridge in src/index.mjs)
- `src/laws.mjs` — ASL/GOAL/HOLD/ACT/VERIFY/REPORT, held-word
  identifier tokens (secret_key/secretKey/SECRET-KEY/SECRETkey
  refused, secretary permitted; ALL holds detain regardless of
  order), STOP/DELEGATE/VERIFY-failure rules; adjudication: veto
  beats majority, load-bearing UNKNOWN blocks PASS, finder≠judge,
  THEORETICAL never counted, prose evidence = UNJUDGED.
- `src/binding.mjs` — ACT must carry `bind:<token of canonical AST>`;
  law authorizes that exact program only (type-tagged canonical
  encoding, plain-data clone in bridge closes getter TOCTOU).
- `src/proof.mjs` + `src/verify.mjs` — incremental hash chain;
  independent verifier: VERIFIED only with anchored expected head,
  unanchored = CONSISTENT (internal consistency only), summary
  mode = UNVERIFIABLE. Tamper/reorder/truncate refused vs anchor.
- `src/ownership.mjs` — move/view/mut/linear, transitive views,
  consume/move/mutate refused while view live, no name reuse.
- `src/effects.mjs` — needs/fails declared, swallowed error refused.
- `src/strings.mjs` — UTF-8 byte strings (str/slen/sget/scat/seq)
  same AST interp+wasm, tagged headers, capacity/OOB/type traps.
- `src/json.mjs` — bounded JSON parse/stringify: duplicate keys,
  unsafe integers (any notation), trailing garbage, lone
  surrogates (keys too), sparse arrays refused; canonical summary.
- `src/stdlib.mjs` — 11 pure AST funcs (min/max/abs/sign/clamp/
  gcd/powi/sum/countpos/maxarr/contains), cloned per program.
- `src/interpreter.mjs` / `src/wasm.mjs` — same AST, checked i64
  overflow traps BOTH routes, exact BigInt literals/returns,
  definite-assignment + kind inference (string via param/array
  into arithmetic refused), push re-entrancy cap-safe.
- `src/property.mjs` — seeded trials + shrinking.
- Bridge `runGuarded(lawText, program)`: law PERMIT + every ACT
  bound to this exact program (+ claim PASS if given) before compute.
- `src/plus/` — Plus organs: core (Ledger/HOLD detention/proofGate/
  UNKNOWN register), council, bughunt (REAL/EDGE/THEORETICAL,
  finder!=judge, controls), packet (meaning/time/memory/abstain),
  detect (property+safety, claims adjudication, HOLD guard),
  hunt-all + allbugs layer3 (10 kinds; UNKNOWN prompt architecture:
  malformed/unprobed => UNKNOWN abstain/HOLD, no findings =>
  NO_FINDINGS_BOUNDED never clean, unknowns[]+nextPrompt always).
- `createBridge({name})` = {plus, runGuarded, runSyntax, huntAll
  (UNKNOWNs register into leash), guard, allBugsControls, nextPrompt};
  `plus` namespace exported (adjudicate/VERSION collisions resolved
  by namespace, semantics unchanged). Note: `plus.huntAll` is the
  unbound organ (UNKNOWNs not registered in any leash) — use
  `createBridge().huntAll` for leash registration. Claim gate is the
  intersection of laws + Plus judges; named-action detention
  (`{action}`) blocks bridge compute while held.
- `src/syntax.mjs` — source text -> same AST (fn/let/array/while/
  if/return, strings, builtins len/slen/sget/scat/seq/trap);
  `runSyntax(law, source)` same gate; bind over parsed AST, so
  whitespace/comments never change authorization. Caps 256KiB /
  depth 200 / nodes 100k; errors carry line:col.

## Run
```sh
node --test        # 146 tests: wasm organs + Plus equivalence + bridge
node bench/bench.mjs
```

## Use (library; no CLI yet)
Entry point is `src/index.mjs` (`main`/`exports` in package.json;
`./plus` subpath = `src/plus/index.mjs`). There is **no CLI/`bin`
in this candidate** — that is a named gap, not a hidden feature.
```js
import { createBridge, VERSION, PLUS_VERSION } from "./src/index.mjs";
const bridge = createBridge({ name: "demo" });
console.log(VERSION, PLUS_VERSION, bridge.version, bridge.plusVersion);
// runGuarded(lawText, program) / runSyntax(lawText, source) /
// huntAll(input) / guard(action, fn, proof) — see Organs above.
```
Node >= 18, ESM only, no dependencies.

## Benchmark (shared VM, medians, correctness exact first)
T1 arith200k wasm 0.79ms · T3 array20k wasm 0.12ms · T4 fib21
wasm 0.09ms. Syntax parse T1/T3/T4 0.04/0.04/0.02ms, exact. Recorded 0.52.0 codegen 2.08/6.14/0.167ms, interp
332.8/FAIL-OOM/398.9ms (recorded baseline, not same-day re-run —
bound in CARD.md). Checked-i64 cost vs v0.1 wasm (0.135/0.045/
0.061) named honestly; still beats recorded codegen on all three.
Interpreter slower (BigInt + proof sha per set) — proof path.

## Versions, plain
Jerusalem 0.52.0 baseline · Blood 0.0.28 lessons only (no code
copied) · Plus organ 0.15.0 preserved inside · this = 0.4.0 candidate.
Bounds: fixed-capacity arrays, bump alloc/no GC, recursion depth
differential (interp cap 500 named), eager &&/|| both routes,
ownership/effects not called by bridge (no AST nodes yet),
wasm over-refuses unprovable/mixed kinds (never pointer maths),
JEPA/MCP/packages not in this slice.
Next gate: owner eye / first real host. Licence ruling done
2026-12-31: Apache-2.0 (below). npm publish, production, and
world-language claims remain not authorized.

## Licence
Apache License 2.0 — see [LICENSE](LICENSE).
Copyright 2026 Shariya Kabir.
Licensed under the Apache License, Version 2.0; you may not use
this file except in compliance with the License. Unless required
by applicable law or agreed to in writing, software distributed
under the License is distributed on an "AS IS" BASIS, WITHOUT
WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
