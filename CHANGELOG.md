## v1.8.3 — phase 3 Windows PE (2027-01-01)
- `build` target windows emits standalone PE32+ x86-64 .exe from Blood (kernel32 GetStdHandle/WriteFile/ExitProcess, same codegen/heap/caps/traps as ELF, host `buildPe`/`buildNative`, `buildElf` forces linux). PE structure asserted every OS; emitted .exe executed on Windows CI leg vs interpreter. Refuter PASS BOUNDED (controls pass, ~150 targeted + sweep/boundary/near-cap, 0 REAL). Bounds: fixed image base 0x400000 no relocations, no proof/fuel compiled route; outside/production/world UNKNOWN; npm owner-last.
 Evidence: Blood 85/85, node 275 (273 pass + 2 win32-skip on Linux), embedded drift ok, wasm 2375808 bytes sha256 c86096613d85b6fd7cfe92aff6ae3149aee620c38ba866a34d1e219c94632819.
## v1.8.2 — phase 2 strings/arrays ELF (2027-01-01)
- ELF `build` route now runs strings/arrays: tagged heap objects mirroring Wasm codegen (array tag 1, string tag 2), 4MiB bump heap in RW BSS segment, exhaustion/OOB/capacity traps exit 3. Shared `cg_infer` kind inference: mixed/unknown refuses `type:<what>_on_<kind>`. Differential vs interpreter (array-of-strings, fn params/returns, stdlib array fns, traps, refusals). Bounds: Linux x86-64 ELF only, no proof/fuel compiled route; outside/production/world UNKNOWN; npm owner-last.
 Evidence: Blood 84/84, node 271/271, embedded drift ok, wasm 2315681 bytes sha256 f249c5a9f849ec7400b331701f2e99ef4598bb869a6aba3109869020fb755843.
## v1.8.1 — phase 1 massive cap ELF (2027-01-01)
- Build route accepts 4MiB source / 500k parser nodes (eval/compile/hunt keep oracle caps 262,144/100k); ELF code cap 16MiB; O(1) label mark/patch, capacity label/fix vectors, hash-indexed fn/local/defined tables. Massive 753,026-byte source builds (1134ms native), ELF 3,486,413 bytes runs ~2.3ms to 834807. Bounds: numeric subset, no proof/fuel compiled route; outside/production/world UNKNOWN; npm owner-last. Refuter R2 UNKNOWN blocked by execution-risk notice in refuter worker (controls not run, no PASS claimed). Refuter R1 FAIL kept (2 REAL: 5000-function call-chain Wasm engine trap from recursive reachability scan; nested-if 100x50k clone blowup OOM both routes) ledger-fixed: iterative worklist scan, deep clones removed from elf collect/block/expr and canon/bind, index-by-name canon; repros now callchain builds both routes, nested native 1.6s/node 5.1s answer 50000. Evidence: Blood 83/83 uncached, node 270/270.

## v1.8.0 — singularity speed / ELF native (2027-01-01)
- `build` command emits standalone Linux x86-64 ELF from Blood for numeric compute subset (checked i64 traps exit 3, recursion cap 500, reachable-only, bind token); host `buildElf`. Interpreter mode-none no longer builds discarded trace summaries. Measured fib(20) fresh process: ELF run 0.58ms vs Rust run 1.51ms, Python 28.54ms, eval none 9.42ms, eval proof summary 82.91ms; build 1.78ms. Blood 83/83, node 268/268. Bounds: numeric subset, no proof/fuel compiled route; outside/production/world UNKNOWN; npm owner-last.

## v1.7.3 — self-hunt (2027-01-01)
- Jerusalem hunted its own shipped code: 0 confirmed after fixing detector false-confirmed one by one — empty-catch spec context, const-prop scope/order/regex, setTimeout first-argument provenance, sink-in-literal skipping. Refuter R1 FAIL kept (10 REAL roots) ledger-fixed; Blood 81/81, node 265/265, controls pass. Bounds: bounded heuristics; outside/production/world UNKNOWN; npm owner-last.

## v1.7.2 — hunt flag honesty (2027-01-01)
- Hunt findings tell confirmed vs risky-shape: confirmation/basis/message on every finding, headline split, spec/dataflow clearing for allowed mutation, local-only await, static innerHTML; argument/statement-scoped sinks. Refuter R1 FAIL kept (8 REAL), R2 FAIL kept (14 REAL + 5 EDGE), R3 FAIL kept (23 REAL roots), R4 FAIL kept (18 REAL + 3 EDGE roots), ledger-fixed; no refuter PASS claimed — adversarial text heuristics are bounded, further rounds are an owner ruling; Blood 81/81, node 258/258. Fresh labelled test (seed 20270102, 5,000 bad + 5,000 good, scored once, set burned): spec/oracle found 4,622/5,000 (92.4%, all confirmed), good flagged 0/5,000; static-only found 2,499/5,000 any (1,499 confirmed + 1,000 risky-only), good flagged 100/5,000 risky-only, confirmed false positives 0/5,000 in both arms. Bounds: bounded text dataflow; outside/production/world UNKNOWN; npm owner-last.

## v1.7.1 — Council hardening (2027-01-01)
- REPL framing: parts-array accumulation + per-chunk scan + cap overflow drop (3 REAL low across three refuter rounds fixed; forced-boundary CPU + stdout backpressure/EPIPE regressions). Verification refuter PASS BOUNDED (controls pass, ~750 attempts, 0 REAL; EDGE: REPL exit=last submit, registry listing rescan, non-REPL EPIPE stack).

# Changelog

## 1.7.0 — 2026-12-31 (REPL + types + registry/playground hosting; npm owner publish last; outside UNKNOWN)
Owner yes: REPL (`repl`/`createRepl`, REPORT-head submit in
Blood, demo tools, caps fail-closed), bounded type checker
(`types`/`checkTypes` oracle-exact + TS declarations),
registry hosting (`registry-serve` GET-only) + playground
hosting (`serve` allowlist static). Differential REPL 9 +
types 27 + registry HTTP 9 exact vs 0.52.0 oracle; Blood
80/80, node 246/246; tarball pack 216 files, cleanroom install verified pre-blind-fix build. Blind R1
FAIL kept (3 REAL), ledger-fixed/named-bound; R2 FAIL kept (feed race) ledger-fixed;
R3 FAIL kept (extends-chain cubic) ledger-fixed; R4 FAIL kept (registry FIFO, types quadratic, CR framing) ledger-fixed; R5 FAIL kept (types scan quadratic) ledger-fixed; R6 FAIL kept (U+2028 split, lone surrogates) ledger-fixed; R7 FAIL kept (playground browser-inert, IPv6 URL) ledger-fixed; fresh R8 PASS BOUNDED (controls 13/13, ~645 attempts, 0 REAL, browser-verified playground). Bounds: REPL caps, prototype-named variable
divergence named, hosting Node-only no TLS/auth, Pages not
live, npm publish owner step. Outside/production/world
UNKNOWN. CI #34 FAIL kept (Node 20 readline does not split
U+2028/U+2029, Node 24 does): CLI now frames REPL stdin
itself and native holds separator prefixes across chunks;
exact-output regression added.

## 1.6.0 — 2026-12-31 (debugger + host ACT + JEPA-in-program + browser; npm owner publish last; outside UNKNOWN)
Owner yes: remaining named surfaces closed in sequence —
debugger (`debug`/`debugProgram`), host ACT/DELEGATE
(detention in Blood before host code; demo tools in Blood;
custom tools NEED_TOOL replay, registry snapshot, file/clock
adapters), JEPA verbs in program with injected weights,
browser playground last (static, demo only). Differential
17 ACT/JEPA + 3 debugger exact vs 0.52.0 oracle incl. proof;
Blood 78/78, node 233/233. Blind R1 FAIL (6 REAL) + R2 FAIL
(2 REAL) kept, ledger-fixed with regressions; fresh R3 PASS BOUNDED (~366 checks, controls pass, 0 REAL, EDGE named bounds).
Bounds: host-call cap 128, manifest cap 256, JSON tool
results, ASCII/codepoint upper/count, browser demo-only,
npm registry publish owner step. Outside/production/world
UNKNOWN.

## 1.5.0 — 2026-12-31 (compiler codegen; npm owner publish later; browser last; outside UNKNOWN)
Owner yes: per-program Wasm compiler in pure Blood
(`blood/codegen.blood`, `compile` command Node+native,
host `compileRun`), closing the named non-carried candidate
`compileToWasm` surface. Differential 320 seeded programs
byte-identical to candidate + value-exact vs interpreter;
Blood 75/75, node 225/225; bench compiled run T1/T3/T4
0.838/0.122/0.082ms vs proof interpreter 1471/290/235ms.
Blind refuter R1-R4 FAIL kept (compile-time quadratics,
unary-chain crash, pure-elem refusal), ledger-fixed with
regressions; R5 PASS BOUNDED (0 REAL, 3 EDGE, two fixed
post-blind builder-verified, duplicate_fn error-text named).
Bounds: no proof chain/fuel in compiled modules, mixed-kind
over-refusal, pure-elem + unary-depth divergences, 4MiB heap,
native compiles without embedded Wasm runtime, browser last,
npm registry publish owner step. Outside/production/world
UNKNOWN.

## 1.4.1 — 2026-12-31 (npm release: bin renamed, private removed; outside UNKNOWN)
Owner yes: npm package `jerusalem-rewritten` v1.4.1, command
renamed `jerusalem` -> `jerusalem-rewritten` (no shadow of
original `jerusalem-language` 0.52.0), `private: true`
removed, description clarified (npm = Node/Wasm route;
native Linux x86_64 binary via GitHub Release, not in
tarball), keywords/publishConfig/SECURITY.md in files,
docs npm lines flipped. Evidence: Blood 72/72, node
213/213, wasm SHA-256
5331151f5dbdd39efdeca27eedcd7a98a33e66bfb72ca2110d0f9fc202cddc04.
Cleanroom tarball install PASS (200 files, 856.0 kB;
version/stdlib DONE traceValid/detention REPAIR exit 1/
eval 42/controls 10-0/library import from installed
layout). Registry publish = owner 2FA step, verified
separately; outside/production/world UNKNOWN.

## 1.4.0 — 2026-12-31 (Serial 5 native standalone, no Node; browser last; no npm; outside UNKNOWN)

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


## 1.3.0 — 2026-12-31 (Serial 4 editor/LSP; browser later; no npm; outside UNKNOWN)
Pure Blood/Wasm diagnostics/lint/completions/explain/format
differential-exact vs 0.52.0, LSP JSON-RPC stdio server (Blood
decisions, host framing), editor grammar/config/manifest,
docs/EDITOR.md. Evidence: Blood tests 69/69; node suite 208/208; editor differential 165/165 exact vs recorded 0.52.0 oracle vectors (diagnostics 56, lint 56, completions 25, explain 12, format 16). Blind refuter: rounds 1-7 FAIL kept (R1 413 attacks/3 REAL protocol form; R2 173+994 diff/3 REAL; R3 145+971/1 REAL header cap; R4 130+3300/3 REAL hang+caps-compose+form; R5 180+539/2 REAL signalling+initialize fields; R6 98/3 REAL queue-order+aggregate marker+id echo; R7 110+971/2 REAL hybrid form+silent refusal), each ledger-fixed with regressions; fresh round 8 PASS BOUNDED (>130 attacks + 535 differential, controls pass, 0 REAL, 4 EDGE). Differential core exact in every round. Wasm 1752932 bytes SHA-256 c2efa004ec3411a4e6b95ce51560d2ed34710c95eb6d9cc6a0448e8822684928 (CI rebuilds from Blood source). Bounds named: browser/playground later (Serial 4 editor/LSP only); VSCode manifest grammar-only, no bundled LSP client; full sync only; caps frame 8MiB/header 8192/doc 4MiB not retained/256 docs/32MiB total tracked text, rejected-marker table 1024; state round-trips per message so latency is quadratic at multi-MiB totals (caps logical, not latency guarantee; URI length uncapped EDGE); duplicate JSON keys last-wins; formatting canonical 2-space regardless of tabSize/insertSpaces; host 1066 lines framing/IO only, decisions in Blood. Serial 5 native, 6 outside/production, 7 npm/hosting — not in this build. Outside user/production/world language UNKNOWN. No npm (private:true).

## 1.2.0 — 2026-12-31 (Serial 1-3; no npm; outside UNKNOWN)
Stranger docs/tutorials, stdlib parity (110 modules/172 fns,
33 builtins), bracket program executor with proof trace,
examples/cookbook/packages greet+shopmath, pure Blood/Wasm.
Differential 260/260 vs 0.52.0 oracle; Blood 65/65; node
190/190. Blind refuter: rounds 1-7 FAIL kept (R1 ~165 attacks/2 REAL
import-FN PRINT + upper deletion; R2 477/1 root container
non-ASCII; R3 ~240/1 family index units; R4 ~260/2 doc claims;
R5 ~388/1 root agent heads in imported FN; R6 ~532/1 package
publish/install detention; R7 ~78/2 roots MODULE-body WHEN/LOOP
acting + stale scaffold commands), each ledger-fixed with
regressions; fresh round 8 PASS BOUNDED (~150 probes, controls
9/9, 0 REAL, 6 EDGE). Wasm 1615661 bytes SHA-256
9dbe47c3bbc2a710a2a0f155cc673449fbc3813e6c15e222ab34ea761ce681d8
(CI rebuilds from Blood source).
Outside user/production/world UNKNOWN. No npm publish.

## 1.1.0 — 2026-12-31 (Latest; no npm; outside UNKNOWN)
JEPA/ML, MCP server/client, signed packages/registry, ecosystem
organs in pure Blood/Wasm (CARD-NEXT.md), differential vs 0.52.0,
blind refuter FAIL,FAIL-then-fix-then-PASS BOUNDED (93 attacks, 0 REAL). Blood 62/62, node
180/180, wasm 1449310 bytes SHA-256 61fc7e60be0d5704dead237fa7d2b04523ec161416c0fb880896d0d5d2b512bf.
CI #10 failed on test-discovery executing the oracle generator
(oracle absent in CI; local sibling masked it, 181 counted vs 180
real tests) — generator now inert under the test runner, tests run as
test/*.test.mjs, count corrected above.
Outside user/production/world language UNKNOWN. No npm publish.

## 1.0.0 — 2026-12-31 (Latest; owner eye PASS; no npm)
Owner explicit yes after execution/visibility risk explanation:
pure Blood/Wasm build bumped 0.5.0-candidate -> 1.0.0, pushed,
CI, Latest release. Owner eye PASS. Outside bounds named, not
claimed: no outside user / first real host yet, production not
established, not world language. No npm publish (`private: true`).
Evidence re-run: Blood 27/27, node suite 169/169, controls 10/0,
wasm 922,220 bytes SHA-256
3d5adb853692db8bd7619f67e57ef0da64b8fdfea50ef31cf6c9563a498931b2.

## 0.5.0-candidate — 2026-12-31 (prerelease, WARN bounded)
Pure Blood/Wasm rewrite complete against the 0.4.0-candidate organ
inventory: `blood/*.blood` (Blood 0.0.28) compiled to
`dist/jerusalem.wasm`; JS thin host only (`host/`, 101 lines); CLI
(version/laws/bind/eval/run/adjudicate/headline/ownership/effects/
property/json-parse/json-stringify/proof-verify/hunt/controls/plus/sha).
Differential vs candidate 760 cases, suite 166/166, hunt controls
10/10 bad found 0 good flagged. Refuter REAL sections ledger-fixed with
regressions; fix rounds builder-verified (WARN, not PASS).
Not production, not world language, owner eye UNJUDGED, no npm publish.
Bounds and gates: see RELEASE-NOTES.md / STATUS.md.

## 0.4.0-candidate — 2026-12-30/31 (prerelease, WARN bounded)
Wasm+Blood bridge: Jerusalem laws/proof as judge, direct Wasm backend,
Blood lessons as ownership/effects/property organs, Jerusalem Plus
0.15.0 organs carried in organ-by-organ. Apache-2.0 (owner ruling
2026-12-31). Public repository snapshot on owner explicit yes.
Not production, not world language, owner eye UNJUDGED.

## Baseline
Jerusalem 0.52.0 (original repository, MIT, npm `jerusalem-language`)
is the paused baseline/judge, unchanged by this rewrite.
