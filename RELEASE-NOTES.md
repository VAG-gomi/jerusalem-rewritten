## v1.8.3 — phase 3 Windows PE
Phase 3 of owner phases: the `build` route now emits a standalone Windows PE32+ x86-64 executable with {target:"windows"} (host `buildPe`/`buildNative`), directly from Blood. Same codegen, kind inference, tagged 4MiB heap, caps, and trap semantics as the Linux ELF route; only the entry/print/exit boundary is kernel32 GetStdHandle/WriteFile/ExitProcess with shadow space and 16-byte stack alignment, trap writes "trap" to stderr and exits 3. PE structure (sections, imports/IAT, heap .bss) is asserted on every OS and the emitted .exe is executed on the Windows CI leg against the interpreter. Refuter PASS BOUNDED, 0 REAL. Bounds: fixed image base 0x400000 with no relocations (occupied base cannot load), PE x86-64 only, no proof chain/fuel on compiled route, defined-before-use over-refusal, arity<=6; outside user/production/world language UNKNOWN; eye UNJUDGED; npm publish owner-last.
 Evidence: Blood 85/85, node 275 (273 pass + 2 win32-skip on Linux), embedded drift ok, wasm 2375808 bytes sha256 c86096613d85b6fd7cfe92aff6ae3149aee620c38ba866a34d1e219c94632819.
## v1.8.2 — phase 2 strings/arrays ELF
Phase 2 of owner phases: the ELF `build` route now compiles strings and arrays to a standalone Linux x86-64 executable. Heap layout mirrors Wasm codegen (array tag 1 len/cap/elems, string tag 2 len/bytes) on a 4MiB bump heap in a second RW segment; heap exhaustion, out-of-bounds, and capacity overflow trap with exit 3. Kind safety is shared with Wasm compile via extracted `cg_infer`: mixed/unknown kinds refuse `type:<what>_on_<kind>`, never pointer arithmetic. Differential vs interpreter covers array-of-strings, string/array function params and returns, stdlib array functions, traps, and refusals. Bounds: ELF Linux x86-64 only, no proof chain/fuel on compiled route, defined-before-use over-refusal, arity<=6; outside user/production/world language UNKNOWN; eye UNJUDGED; npm publish owner-last.
 Evidence: Blood 84/84, node 271/271, embedded drift ok, wasm 2315681 bytes sha256 f249c5a9f849ec7400b331701f2e99ef4598bb869a6aba3109869020fb755843.
## v1.8.1 — phase 1 massive cap ELF
Phase 1 of owner phases (massive cap, then strings/arrays ELF, Windows ELF, stranger/production): the `build` route now accepts massive programs — 4MiB source / 500,000 parser nodes / 16MiB ELF code, fail-closed beyond; eval/compile/hunt keep oracle caps (262,144 bytes / 100,000 nodes). Label mark/patch is O(1), label/fix storage is capacity vectors, and fn/local/defined lookups are hash-indexed, removing the quadratic sections that made a 2,000-statement build take 26s (63ms after). Measured massive program (753,026-byte source, 19,913 updates): native build 1134ms, ELF 3,486,413 bytes, run ~2.3ms median, answer 834807 verified. Bounds: ELF Linux x86-64 numeric subset only, no proof chain/fuel on compiled route; outside user/production/world language UNKNOWN; eye UNJUDGED; npm publish owner-last. Refuter R2 UNKNOWN blocked by execution-risk notice in refuter worker (controls not run, no PASS claimed). Refuter R1 FAIL kept (2 REAL: 5000-function call-chain Wasm engine trap from recursive reachability scan; nested-if 100x50k clone blowup OOM both routes) ledger-fixed: iterative worklist scan, deep clones removed from elf collect/block/expr and canon/bind, index-by-name canon; repros now callchain builds both routes, nested native 1.6s/node 5.1s answer 50000. Evidence: Blood 83/83 uncached, node 270/270.

## v1.8.0 — singularity speed / ELF native
Jerusalem compiled route is now Rust-class as a process: `build` emits a standalone Linux x86-64 ELF executable directly from Blood for the numeric compute subset (checked i64 traps exit 3, recursion cap 500, reachable functions only, bind token ties executable to exact program). Measured fib(20)=6765 fresh process, 25 runs: ELF run 0.58ms (541 bytes), Rust run 1.51ms, Python 28.54ms, Jerusalem eval mode-none 9.42ms, proof-summary eval 82.91ms; Jerusalem build 1.78ms. Evidence: Blood 83/83, node 268/268, ELF differential vs interpreter; refuter FAIL kept (4 REAL) ledger-fixed, no PASS claimed. Bounds: ELF Linux x86-64 numeric subset only (strings/arrays refuse elf_unsupported; wasm compile/interpreter remain), no proof chain/fuel on compiled route, defined-before-use over-refusal, arity<=6; outside/production/world UNKNOWN; npm publish owner-last.

## v1.7.3 — self-hunt
Jerusalem hunted its own v1.7.2 code and fixed what it found, one by one: empty catches confirm only under a must-surface spec (else risky-shape), division-by-let-zero respects scope/order/reassignment/regex, setTimeout judges only its first argument (callback clears, string/input code flags), and sink names inside string literals no longer flag. Own-code re-hunt: 0 confirmed. Evidence: Blood 81/81, node 265/265, controls 10/10 bad 0/10 good, refuter R1 FAIL kept (10 REAL roots) + ledger-fixed. Bounds: bounded text heuristics, not full program analysis; outside/production/world UNKNOWN; npm publish owner-last.

## v1.7.2 — hunt flag honesty
Jerusalem now tells flag strength plainly: confirmed bug only with oracle/spec+dataflow/structural proof in supplied text; otherwise "risky shape, context unproven — not a confirmed bug". Spec-allowed mutation, local-only await, and static innerHTML clear by context (the 20k test's 6% false positives). Evidence: Blood 81/81, node 258/258, controls 10/10 bad 0/10 good, refuter R1/R2/R3/R4 FAIL kept + ledger-fixed (no PASS claimed; bounded heuristics). Fresh labelled test (seed 20270102, 5,000 bad + 5,000 good, scored once, set burned): spec/oracle found 4,622/5,000 (92.4%, all confirmed), good flagged 0/5,000; static-only found 2,499/5,000 any (1,499 confirmed + 1,000 risky-only), good flagged 100/5,000 risky-only, confirmed false positives 0/5,000 in both arms. Bounds: bounded text dataflow heuristics; outside/production/world UNKNOWN; npm publish owner-last.

## v1.7.1 — Council hardening
Council hunt (finder!=judge, controls, funnel): 3 REAL low across three refuter rounds fixed — REPL drip-fed long-line quadratic (rescan, then string flattening), unbounded unterminated line, stdout backpressure/EPIPE; parts-array framing, forced-boundary CPU + backpressure regressions, node 248/248, Blood 80/80. Verification refuter PASS BOUNDED (controls pass, ~750 attempts incl. 600 fuzz, 0 REAL; EDGE named: REPL exit = last submit only, registry listing rescans manifests, non-REPL EPIPE stack exit 1). Bounds: outside/production/world UNKNOWN; npm owner-last; Pages not live.

# Jerusalem Rewritten — pure Blood/Wasm v1.7.0 (REPL, types, registry hosting)

Owner yes (2026-12-31): REPL, types, registry hosting,
differential, blind, push, CI, Latest if pass; npm publish
last (owner 2FA step). REPL accumulates lines until a real
REPORT head submits (trigger decided in Blood, demo tools,
detention law unchanged); the bounded type checker flags
arithmetic on non-numbers, type-changing reassignment,
list<elem>, fixed record shapes and interface conformance
(oracle-exact, unknown stays unknown) with TypeScript
declarations for the library; `registry-serve` hosts the
GET-only signed-package registry and `serve` hosts the
browser playground from an allowlist (page + protocol +
wasm only).
Evidence: Blood 80/80, node 246/246, differential REPL 9 +
types 27 + registry HTTP 9 exact vs 0.52.0 oracle, tarball pack 216 files, cleanroom install verified pre-blind-fix build, blind R1 FAIL kept + ledger-fixed/named,
R2 FAIL kept, R3 FAIL kept (extends-chain cubic) ledger-fixed; R4 FAIL kept (registry FIFO, types quadratic, CR framing) ledger-fixed; R5 FAIL kept (types scan quadratic) ledger-fixed; R6 FAIL kept (U+2028 split, lone surrogates) ledger-fixed; R7 FAIL kept (playground browser-inert, IPv6 URL) ledger-fixed; fresh R8 PASS BOUNDED (controls 13/13, ~645 attempts, 0 REAL, browser-verified playground). Wasm 2031649 bytes SHA-256
69787633cebfb5d4657197c840e841fde6d1ff3918f0c35ed008d0060f9f0f92
(CI rebuilds from Blood; native Linux x86_64 is a Release
asset). Bounds: REPL buffer caps fail-closed,
Object.prototype-named variable divergence named, hosting
Node-only with no TLS/auth, GitHub Pages not live (needs
wasm-build workflow + owner enable), npm registry publish
owner-last. Outside user / production / world language
UNKNOWN, not claimed. CI #34 FAIL kept (Node 20 readline
U+2028/U+2029 framing divergence) ledger-fixed: CLI frames
REPL stdin itself, native holds separator prefixes across
chunks, exact-output regression. History below.

---
# Jerusalem Rewritten — pure Blood/Wasm v1.6.0 (remaining surfaces)

Owner yes (2026-12-31): debugger, differential, blind, push,
CI, Latest if pass; remaining host ACT + JEPA-in-program;
browser/playground last; npm publish owner-last. Debugger
walks executed lines with proof; ACT/DELEGATE detention is
decided in Blood before any host tool runs (demo tools in
Blood, custom tools via NEED_TOOL replay); JEPA verbs run
inside programs with injected weights; browser playground is
a static page (demo tools only, no external resources).
Evidence: Blood 78/78, node 233/233, differential 17+3 exact
vs 0.52.0 oracle incl. proof, blind R1/R2 FAIL kept +
ledger-fixed, fresh R3 PASS BOUNDED (~366 checks, controls pass, 0 REAL, EDGE named bounds). Wasm 2031649 bytes SHA-256
dd11ad04f141b22a50cbef0ef98bef1ec443b6833162dbdc1fc7bcd304f6bf76
(CI rebuilds from Blood; native Linux x86_64 is a Release
asset). Bounds: host-call cap 128, manifest cap 256, JSON
tool results, browser demo-only/no stdlib bundle, npm
registry publish owner step. Outside user / production /
world language UNKNOWN, not claimed. History below.

---
# Jerusalem Rewritten — pure Blood/Wasm v1.5.0 (compiler codegen)

Owner yes (2026-12-31): compiler codegen execution,
differential, blind, push, CI, Latest if pass; npm publish
owner later; browser/playground last. `compile` emits a real
per-program `.wasm` module directly from Blood (no imports,
memory + run()->i64, checked i64, sound kind inference,
byte-identical to candidate codegen on the differential
suite); `compileRun` host adapter executes it. Compiled run
T1/T3/T4 0.838/0.122/0.082ms vs proof interpreter
1471/290/235ms. Evidence: Blood 75/75, node 225/225,
differential 320 seeded, blind R1-R4 FAIL kept +
ledger-fixed, R5 PASS BOUNDED. Wasm 2031649 bytes SHA-256
e25f424943b00fa7c7b2b727028ddebd5f35159a38d7131996609061f37c2336
(CI rebuilds from Blood source; native Linux x86_64 binary
is a GitHub Release asset). Bounds: no proof chain/fuel in
compiled modules (eval/run are the proof paths), mixed-kind
over-refusal, pure-elem + unary-depth divergences named,
4MiB heap, native compiles without embedded Wasm runtime.
npm registry publish is the owner's step; registry-live only
after that publish is verified. Outside user / production /
world language UNKNOWN, not claimed. History below.

---
# Jerusalem Rewritten — pure Blood/Wasm v1.4.1 (npm release)

Owner yes (2026-12-31): publish preparation for npm package
`jerusalem-rewritten` v1.4.1. Command renamed
`jerusalem-rewritten` (never shadows original
`jerusalem-language` 0.52.0 command `jerusalem`);
`private: true` removed; description/docs clarified: npm
tarball = Node/Wasm route (Node >= 18), native standalone
binary (Linux x86_64, no Node) = GitHub Release asset only.
Install: `npm install -g jerusalem-rewritten`, then
`jerusalem-rewritten version`. Evidence: Blood 72/72, node
213/213, cleanroom tarball install PASS (200 files,
856.0 kB; stdlib DONE traceValid, detention REPAIR exit 1,
eval 42, controls 10/0, library import). Wasm 2031649 bytes
SHA-256 5331151f5dbdd39efdeca27eedcd7a98a33e66bfb72ca2110d0f9fc202cddc04
(CI rebuilds from Blood source). Registry-live only after
owner 2FA publish + registry verification. Outside user /
production / world language UNKNOWN, not claimed.
History below.

---
# Jerusalem Rewritten — pure Blood/Wasm v1.4.0

CI ledger fix (2026-12-31, after v1.4.0 Latest): the red CI
runs 19-23 were NOT an upstream Blood wasm-abi change. Blood
0.0.28 has no --wasm-abi flag; its default wasm ABI is the
scalar ABI host/host.mjs expects (blood_alloc/jerusalem_run/
memory). The wrong section was the CI wasm build line: the web
edit that added native artifact upload also dropped
--wasm-stack-size 33554432 and added the nonexistent
--wasm-abi scalar. Reproduced locally with pinned Blood
0.0.28 (#de7e0ab5): wasm built without the stack flag =
211/213 (differential trapped programs + serial caps trap
instead of FAIL, exactly the 2 CI failures); with
--wasm-stack-size 33554432 = Blood 72/72, node 213/213, wasm
SHA-256 unchanged 9896a88862686264999c63f8872bddeca4b2231165f19b7cbb585aad0f04eb93.
Fix: Blood pinned, never floating -- blood/package.blood
toolchain: "0.0.28" + CI uses
anomalyco/blood/.github/actions/setup-blood@v0.0.28 (no
curl|sh install.sh, no reinstall-retry loop); wasm stack flag
restored; embedded drift check + native smoke restored;
artifact packaged/uploaded if: always(). The GitHub App
cannot write .github/workflows (403 both routes), so the
corrected ci.yml lands by browser/owner paste; CI green is
claimed only from that run, not before. Version stays 1.4.0;
outside/production/world UNKNOWN; no npm.


Owner order (2026-12-31): Serial 5 native standalone, no Node, pure Blood/Wasm, differential, blind, push CI Latest if pass, browser last. One Linux x86_64 executable (`jerusalem-linux-x86_64` + SHA-256) with full CLI, LSP and MCP stdio servers, stdlib+packages embedded. **Outside user / production / world language: UNKNOWN, not claimed.** No npm publish (`private: true`). Apache-2.0.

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


---
# Jerusalem Rewritten — pure Blood/Wasm v1.3.0

Owner explicit yes (2026-12-31): Serial 4 editor/LSP scoped,
pure Blood/Wasm, differential, blind, push CI Latest if pass,
browser later. Diagnostics/lint/completions/explain/format
exact vs Jerusalem 0.52.0; LSP server over stdio with Blood
decisions and host framing only; editor grammar/config and
grammar-only VSCode manifest. **Outside user / production /
world language: UNKNOWN, not claimed.** No npm publish
(`private: true`). Apache-2.0.

Evidence: Blood tests 69/69; node suite 208/208; editor differential 165/165 exact vs recorded 0.52.0 oracle vectors (diagnostics 56, lint 56, completions 25, explain 12, format 16). Blind refuter: rounds 1-7 FAIL kept (R1 413 attacks/3 REAL protocol form; R2 173+994 diff/3 REAL; R3 145+971/1 REAL header cap; R4 130+3300/3 REAL hang+caps-compose+form; R5 180+539/2 REAL signalling+initialize fields; R6 98/3 REAL queue-order+aggregate marker+id echo; R7 110+971/2 REAL hybrid form+silent refusal), each ledger-fixed with regressions; fresh round 8 PASS BOUNDED (>130 attacks + 535 differential, controls pass, 0 REAL, 4 EDGE). Differential core exact in every round. Wasm 2031649 bytes SHA-256 c2efa004ec3411a4e6b95ce51560d2ed34710c95eb6d9cc6a0448e8822684928 (CI rebuilds from Blood source).

Bounds named: browser/playground later (Serial 4 editor/LSP only); VSCode manifest grammar-only, no bundled LSP client; full sync only; caps frame 8MiB/header 8192/doc 4MiB not retained/256 docs/32MiB total tracked text, rejected-marker table 1024; state round-trips per message so latency is quadratic at multi-MiB totals (caps logical, not latency guarantee; URI length uncapped EDGE); duplicate JSON keys last-wins; formatting canonical 2-space regardless of tabSize/insertSpaces; host 1066 lines framing/IO only, decisions in Blood. Serial 5 native, 6 outside/production, 7 npm/hosting — not in this build. Outside user/production/world language UNKNOWN. No npm (private:true).

---
# Jerusalem Rewritten — pure Blood/Wasm v1.2.0

Owner explicit yes (2026-12-31, execution-risk explained):
Serial 1-3 — stranger docs/tutorials, stdlib parity
(110 modules / 172 functions / 33 builtins), bracket program
executor (`blood/program.blood`, proof trace matching
Jerusalem 0.52.0), examples/cookbook, packages greet +
shopmath. **Outside user / production / world language:
UNKNOWN, not claimed.** No npm publish (`private: true`).
Apache-2.0 (std/packages/examples adapted from 0.52.0 MIT,
see NOTICE).

Evidence: Blood 65/65; node 190/190; differential 260/260
exact (172 std + 35 builtin cases + 38 programs + 15 shipped
files). Blind refuter: rounds 1-7 FAIL kept (R1 ~165 attacks/2 REAL
import-FN PRINT + upper deletion; R2 477/1 root container
non-ASCII; R3 ~240/1 family index units; R4 ~260/2 doc claims;
R5 ~388/1 root agent heads in imported FN; R6 ~532/1 package
publish/install detention; R7 ~78/2 roots MODULE-body WHEN/LOOP
acting + stale scaffold commands), each ledger-fixed with
regressions; fresh round 8 PASS BOUNDED (~150 probes, controls
9/9, 0 REAL, 6 EDGE). Wasm 2031649 bytes SHA-256
9dbe47c3bbc2a710a2a0f155cc673449fbc3813e6c15e222ab34ea761ce681d8
(CI rebuilds from Blood source).

Bounds named: no host tools registered (ACT detains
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
Blood). Serial 4 editor/LSP/browser, 5 native binary,
6 outside/production, 7 npm/hosting ruling — not in this build.

---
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
controls 6/6; see STATUS.md). CI #10 on the first v1.1.0 push
failed: Node test discovery executed test/gen-oracle-next.mjs and
the 0.52.0 oracle is not in this repo (locally a sibling oracle
masked it, inflating 180 real tests to 181); fixed by making the
generator inert under the test runner and running test/*.test.mjs
explicitly in CI/package.json. Wasm 2031649 bytes,
SHA-256 `61fc7e60be0d5704dead237fa7d2b04523ec161416c0fb880896d0d5d2b512bf` (CI rebuilds from Blood source).

Bounds named: Ed25519 primitive + IO in host (818 host lines,
decisions in Blood); JEPA/ML synthetic/small-data bounds as oracle,
protocol caps fail-closed; native C-file build not carried;
first real host / outside user remains next gate.

---

# Jerusalem Rewritten — pure Blood/Wasm v1.0.0 (Latest)

**v1.0.0 Latest. Owner eye PASS (owner explicit yes 2026-12-31, after
execution/visibility risk explanation).** Apache-2.0, Copyright 2026
Shariya Kabir. No npm publish (`private: true` kept).
Outside bounds named, not claimed: no outside user / first real host
yet, production not established, not world language.

## What this is
Every organ of the v0.4.0-candidate JS bridge rewritten in Blood 0.0.28
(`blood/*.blood`, ~5,900 lines) and compiled to one
`dist/jerusalem.wasm` (922,220 bytes,
SHA-256 `3d5adb853692db8bd7619f67e57ef0da64b8fdfea50ef31cf6c9563a498931b2`).
JS remains only as thin host (`host/host.mjs` + `host/cli.mjs`, 101 lines:
load wasm, move bytes, argv/files/print/exit — no Jerusalem semantics).
Candidate JS in `src/` is differential oracle + historical record only;
not in the shipped runtime path or package `files`.

Organs: sha256+binding, syntax, interpreter+strings+stdlib (checked i64),
proof+verify, laws+adjudicate, ownership+effects+property, bounded JSON,
Plus core/council/detect/bughunt/packet, hunt-all (10 kinds,
UNKNOWN abstain/HOLD, NO_FINDINGS_BOUNDED never clean), bridge+CLI.
CLI commands: version laws bind eval run adjudicate headline ownership
effects property json-parse json-stringify proof-verify hunt controls
plus sha. Guarded `run`: detention, law PERMIT, claim gate, exact bind,
then execute in Wasm; proof hash/steps identical to candidate interpreter.

## Run
```sh
node host/cli.mjs version
echo '{"source":"return 6*7;"}' | node host/cli.mjs eval
node host/cli.mjs controls
# rebuild from Blood source (Blood 0.0.28):
cd blood && blood test . && blood build jerusalem.main \
  --target wasm32-unknown-unknown --emit cdylib --release \
  --wasm-stack-size 33554432 -o ../dist/jerusalem.wasm
node --test --test-concurrency=1
```

## Evidence (builder-side, re-verified 2026-12-31)
- Full suite 169/169 (candidate + differential 760 counted cases:
  120 seeded programs value+proof-hash+steps+bind exact, laws,
  adjudicate, ownership/effects, JSON, proof-verify, Plus
  proofGate/council/packet/ledger/hash53, hunt).
- Blood organ tests 27/27 (builder record; CI rebuilds from source).
- Hunt controls 10/10 bad kinds found, 0/10 good flagged.
- Bench exact T1/T3/T4; pure medians ~1495/304/237 ms vs candidate
  per-program Wasm codegen ~1.8/0.7/0.3 ms same-day. Bound: pure route
  is a proof-hashing interpreter inside Wasm (SHA-256 per trace step),
  not per-program codegen; candidate `compileToWasm` byte-emission API
  is the one named non-carried surface. No speed claim beyond tasks run.
- Refuter rounds: 8 REAL sections + fresh-refuter REAL roots
  ledger-fixed with regressions (`test/refute-pure1.test.mjs`);
  blind-refuter candidates reproduced 2026-12-31 and ledger-fixed:
  detention type-confusion fail-open, malformed headline printing
  clean 0/0, CLI UNKNOWN/FAIL exiting 0
  (`test/refute-pure2.test.mjs`, controls pass). That blind run was
  incomplete (attack batch cut off, ~14 shapes parked unexecuted),
  so hunt validity beyond seeded controls is UNKNOWN.
  Fix rounds builder-verified, hence WARN not PASS.

## Bounds (named, not hidden)
Complete = complete against candidate organ inventory (CARD-PURE.md),
not all of Jerusalem 0.52.0 (JEPA/MCP/ecosystem/packages absent).
Oracle-as-data for hunt (candidate executed JS closures via node:vm —
host-only surface). Stateful Plus objects are plain-data state in/out.
Normalize = NFKC compatibility fold for letter/digit forms + zero-width
strip + case fold; full NFKC composition/confusable/diacritic fold not
carried. Lone surrogates cannot cross the UTF-8 protocol (host replaces
with U+FFFD). Hunt detector parity bounded (comment/string-context
false positives; some candidate rules not carried). Result `value` is a
JSON number only inside ±(2^53-1); larger i64 results travel as exact
strings. Blood is pre-alpha. Recursion cap 500.

## Release gates (owner ruling 2026-12-31)
- Owner eye: PASS — owner explicit yes to 1.0.0 / push / CI / Latest
  after the execution/visibility risk was explained.
- npm publish: NOT authorized (`private: true` kept); separate ruling.
- Outside user / first real host: none yet — named bound, not claimed.
- Production / world language: not established — named bounds.
1.0.0 Latest is the owner-ruling release of this build; it does not
prove outside, production, or world-language use.
