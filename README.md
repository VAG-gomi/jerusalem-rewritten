# Jerusalem Rewritten — pure Blood/Wasm

**JEPA foresees, Jerusalem reasons and detains, proof judges.**
A language where an agent program declares its source, goal and
detention list, computes under that detention, and carries a
hash-chained proof of every executed line. All semantics live in
`blood/*.blood`, compiled to one `dist/jerusalem.wasm`; the JS
host only moves bytes.

**Outside user / production / world language: UNKNOWN, not
claimed.** v1.8.3 phase 3 Windows PE: `build` with `{target:"windows"}` emits standalone PE32+ x86-64 .exe (kernel32 imports, same codegen/heap/traps; host `buildPe`). v1.8.2 phase 2 strings/arrays ELF: `build` compiles strings/arrays (tagged 4MiB heap, shared kind inference, traps exit 3). v1.8.1 phase 1 massive cap: `build` accepts 4MiB source / 500k nodes / 16MiB ELF (massive 753KB program builds, ELF runs ~2.3ms to 834807). v1.8.0 adds `build`: standalone Linux x86-64 ELF
native codegen from Blood (checked traps);
fib(20) ELF run 0.58ms vs Rust run 1.51ms measured. v1.7.0 adds REPL (`repl` command + `createRepl`,
REPORT-head submit decided in Blood), the bounded static
type checker (`types` command + `checkTypes`, oracle-exact,
plus TypeScript declarations), and hosting (`serve`
playground allowlist host, `registry-serve` GET-only signed
registry host) — see [docs/REPL.md](docs/REPL.md),
[docs/TYPES.md](docs/TYPES.md), [docs/HOSTING.md](docs/HOSTING.md).
v1.6.0 closed the remaining named surfaces: debugger
(`debug` command, walkable steps), host ACT/DELEGATE (detention
decided in Blood before any host tool runs; demo tools in Blood,
custom tools via NEED_TOOL replay), JEPA verbs inside program
runs (CONTEXT/TARGET/COST/PREDICT/ROLLOUT/ENERGY with injected
weights), and the browser playground (`browser/index.html`,
static, demo tools only) — see [docs/DEBUGGER.md](docs/DEBUGGER.md),
[docs/ACT.md](docs/ACT.md), [docs/JEPA.md](docs/JEPA.md).
v1.5.0 added the compiler: `compile` emits a real
per-program `.wasm` module directly from Blood (no imports,
checked i64, byte-identical to candidate codegen on the
differential suite; compiled run T1/T3/T4
0.838/0.122/0.082ms vs proof interpreter 1471/290/235ms —
see [docs/COMPILER.md](docs/COMPILER.md)). Package
`jerusalem-rewritten`, command `jerusalem-rewritten` (renamed
from `jerusalem` so it never shadows the original
`jerusalem-language` 0.52.0 command). The npm tarball is the
Node/Wasm route; registry publish is the owner's step. The
native standalone binary (no Node, Linux x86_64) is a GitHub
Release asset, not in the tarball. Apache-2.0, with
std/packages/examples adapted from Jerusalem 0.52.0 under
MIT (see NOTICE). Browser playground: `browser/index.html`
(serve repo root statically).

## Install and run

```sh
npm install -g jerusalem-rewritten
jerusalem-rewritten version
npx jerusalem-rewritten version
./jerusalem version   # native standalone binary, no Node (GitHub Release)
node host/cli.mjs version   # from a clone
node host/cli.mjs program examples/stdlib.jerusalem
node host/cli.mjs program examples/detention-refused.jerusalem
```

First program: status DONE, outputText `["100", "12", "55",
"2", "76.75", "JERUSALEM!", "60-70-85-92"]`, proof hash chain,
`traceValid: true`. Detention example: status REPAIR, exit 1 —
the language has no hands of its own.

## Learn

[docs/START_HERE.md](docs/START_HERE.md) →
[docs/INSTALL.md](docs/INSTALL.md) →
[tutorials 01-06](tutorials/README.md) →
[docs/LANGUAGE.md](docs/LANGUAGE.md) ·
[docs/STDLIB.md](docs/STDLIB.md) ·
[docs/STD_INDEX.md](docs/STD_INDEX.md) ·
[docs/PACKAGES.md](docs/PACKAGES.md) ·
[docs/JEPA.md](docs/JEPA.md) · [docs/MCP.md](docs/MCP.md) ·
[docs/EDITOR.md](docs/EDITOR.md) ·
[docs/NATIVE.md](docs/NATIVE.md) ·
[docs/CLI.md](docs/CLI.md) ·
[docs/COMPILER.md](docs/COMPILER.md) ·
[docs/DEBUGGER.md](docs/DEBUGGER.md) · [docs/ACT.md](docs/ACT.md) ·
[docs/REPL.md](docs/REPL.md) · [docs/TYPES.md](docs/TYPES.md) ·
[docs/HOSTING.md](docs/HOSTING.md) ·
[docs/MIGRATION.md](docs/MIGRATION.md) ·
[docs/COMPATIBILITY.md](docs/COMPATIBILITY.md) ·
[examples](examples/README.md) ·
[docs/FIRST_USER.md](docs/FIRST_USER.md)

## Serial 5 build — native standalone, no Node (owner order, 2026-12-31)

One executable, no Node, no wasm file, no repo checkout:
`blood/native.blood` carries the full CLI (all 36 commands,
pretty JSON, honest exit codes), LSP stdio framing and MCP
stdio framing in Blood; the 110-module stdlib + greet/shopmath
packages are embedded in the binary (`blood/embedded.blood`,
generated, CI drift-checked), so `jerusalem program
file.jerusalem` with `IMPORT [math]` works in an empty
directory. Release asset `jerusalem-linux-x86_64` + SHA-256;
see [docs/NATIVE.md](docs/NATIVE.md).

Evidence: Blood tests 72/72; node suite 213/213; native
differential byte-equal vs Node/Wasm CLI (stdout/stderr/exit)
on 68 CLI cases + LSP/MCP transcripts + standalone empty-dir
test (`test/native.test.mjs`). Blind refuter round 1 FAIL kept
(~350 differential cases, controls 6/6, 2 REAL: LSP UTF-8 BOM
body refused, empty-string command help stream; builder fuzz
also found -0 float pretty-print), each ledger-fixed with
regressions; fresh blind round 2 PASS BOUNDED (~319 differential cases, controls pass, 0 REAL; its LSP 8MiB-frame quadratic latency EDGE ledger-fixed, 37.5s -> 0.2s, re-verified). Native binary 1845224 bytes, dynamically
linked glibc (libc only); wasm 1753066 bytes SHA-256
9896a88862686264999c63f8872bddeca4b2231165f19b7cbb585aad0f04eb93
(CI rebuilds both from Blood source).

Bounds named: Linux x86_64 binary only in this serial (other
platforms build from Blood source or use Node/Wasm); not
static/musl; embedded std/packages are the release snapshot
(JSON program payload can supply own modules); library-only
Node adapters (registry HTTP/fetch, Ed25519 identity, MCP
client spawn) stay Node-host surface, not in the binary;
huge unknown-command stderr truncation and broken-pipe
(SIGPIPE vs Node EPIPE trace) differ from Node (oracle-side
artifacts); program trace output at the 1M step cap is
unbounded on both routes (shared engine bound); browser/
playground last/later; Serial 6 outside/production, 7
npm/hosting — not in this build. Outside user/production/
world language UNKNOWN. No npm (private:true).

## Serial 4 build — editor/LSP (owner explicit yes, 2026-12-31)

Editor surface of 0.52.0 carried into pure Blood/Wasm
(`blood/lsp.blood`): diagnostics, lint, completions, explain,
formatter differential-exact vs the oracle, plus the LSP
JSON-RPC server the original never shipped (`node host/cli.mjs
lsp`: full sync publishDiagnostics, completion, hover,
documentSymbol, formatting; Blood decisions, host framing
only), `editor/` grammar + language configuration +
grammar-only VSCode manifest, [docs/EDITOR.md](docs/EDITOR.md)
with Neovim/Helix/Emacs configs. Browser/playground later.

Evidence: Blood tests 69/69; node suite 208/208; editor differential 165/165 exact vs recorded 0.52.0 oracle vectors (diagnostics 56, lint 56, completions 25, explain 12, format 16). Blind refuter: rounds 1-7 FAIL kept (R1 413 attacks/3 REAL protocol form; R2 173+994 diff/3 REAL; R3 145+971/1 REAL header cap; R4 130+3300/3 REAL hang+caps-compose+form; R5 180+539/2 REAL signalling+initialize fields; R6 98/3 REAL queue-order+aggregate marker+id echo; R7 110+971/2 REAL hybrid form+silent refusal), each ledger-fixed with regressions; fresh round 8 PASS BOUNDED (>130 attacks + 535 differential, controls pass, 0 REAL, 4 EDGE). Differential core exact in every round. Wasm 1752932 bytes SHA-256 c2efa004ec3411a4e6b95ce51560d2ed34710c95eb6d9cc6a0448e8822684928 (CI rebuilds from Blood source).

Bounds named: browser/playground later (Serial 4 editor/LSP only); VSCode manifest grammar-only, no bundled LSP client; full sync only; caps frame 8MiB/header 8192/doc 4MiB not retained/256 docs/32MiB total tracked text, rejected-marker table 1024; state round-trips per message so latency is quadratic at multi-MiB totals (caps logical, not latency guarantee; URI length uncapped EDGE); duplicate JSON keys last-wins; formatting canonical 2-space regardless of tabSize/insertSpaces; host 1066 lines framing/IO only, decisions in Blood. Serial 5 native, 6 outside/production, 7 npm/hosting — not in this build. Outside user/production/world language UNKNOWN. No npm (private:true).

## Serial 1-3 build (owner explicit yes, 2026-12-31)

1. Stranger docs/tutorials — docs set above, tutorials 01-06,
   every shown command/output executed by the suite.
2. Stdlib parity — 110 modules / 172 functions in `std/`, 33
   builtins, bracket program executor (`blood/program.blood`)
   with proof trace matching Jerusalem 0.52.0.
3. Examples/packages proof — runnable examples/cookbook,
   packages greet + shopmath, signed publish/install/registry.

Evidence: Blood tests 65/65; node suite 190/190; serial
differential 260/260 exact vs recorded 0.52.0 oracle vectors
(172 std functions + 35 builtin cases + 38 programs + 15
shipped files: status, reason, output, memory, proof hash,
steps). Blind refuter: rounds 1-7 FAIL kept (R1 ~165 attacks/2 REAL
import-FN PRINT + upper deletion; R2 477/1 root container
non-ASCII; R3 ~240/1 family index units; R4 ~260/2 doc claims;
R5 ~388/1 root agent heads in imported FN; R6 ~532/1 package
publish/install detention; R7 ~78/2 roots MODULE-body WHEN/LOOP
acting + stale scaffold commands), each ledger-fixed with
regressions; fresh round 8 PASS BOUNDED (~150 probes, controls
9/9, 0 REAL, 6 EDGE). Wasm 1615661 bytes SHA-256
9dbe47c3bbc2a710a2a0f155cc673449fbc3813e6c15e222ab34ea761ce681d8
(CI rebuilds from Blood source).

Bounds named (host ACT + JEPA-in-program closed in v1.6.0,
see top; rest still applies): no host tools registered (ACT detains
unregistered, as oracle with no tools); JEPA verbs fail closed
inside program runs (`jepa` command instead); call-depth cap
400 vs oracle 50000; ASCII upper/lower; codepoint text indexes
(original UTF-16 astral); bounded fromjson; imports/packages
declaration-only (compute only inside FN); publish does not
enforce dependency-declaration completeness (import detention
still holds); transitive imports use IMPORT-before-MODULE;
CLI missing-file stack trace exit 1; step/value-size DoS cost
(proof hashing, PUSH quadratic) — caps fail closed, slowly;
Ed25519 primitive + IO in host (855 host lines, decisions in
Blood). Serial 4 editor/LSP done above (browser later), 5 native,
6 outside/production, 7 npm/hosting ruling — not in this build.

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
  non-carried surface (closed in v1.5.0 — docs/COMPILER.md).
Speed claim: none beyond tasks run.

## Bounds (named, not hidden)
Complete = complete against candidate organ inventory (CARD-PURE.md),
not all of Jerusalem 0.52.0 (JEPA/MCP/ecosystem/packages absent).
Oracle-as-data for hunt (candidate executed JS closures via node:vm —
host-only surface). Hunt flag honesty (v1.7.2): every finding carries
`confirmation` (confirmed | risky-shape | hypothesis), `basis`, and a
plain `message` — shape-only findings say "risky shape, context
unproven — not a confirmed bug"; confirmed requires oracle execution
or spec+dataflow/structural proof in the supplied text, and
spec-allowed mutation, local-only await, and static-literal innerHTML
clear by context (CARD-HUNT-CONTEXT.md). Stateful Plus objects are plain-data state in/out.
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
