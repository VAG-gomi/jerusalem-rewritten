# STATUS — v1.8.3 phase 3 Windows PE (2027-01-01)
Owner phases one by one; phase 3 Windows PE in build
route. {target:"windows"} emits PE32+ x86-64 .exe directly
in Blood: same codegen/inference/tagged 4MiB heap/caps/trap
semantics as ELF, internal calling convention unchanged;
only entry/print/exit boundary is kernel32
GetStdHandle/WriteFile/ExitProcess (shadow space, 16-byte
alignment, trap realigns stack, exit 3). Heap .bss RVA
0x1100000, image base 0x400000 fixed, no relocations
(occupied base = load failure, named bound). Host buildPe/
buildNative, buildElf forces linux. Differential: PE
structure asserted every OS, emitted .exe executed on
Windows CI leg vs interpreter (test/pe.test.mjs; no Wine
locally, execution proof is CI). Refuter PASS BOUNDED
(controls pass, ~150 targeted + 42-build sweep + boundary/
near-cap, 0 REAL, EDGE: extra payload fields lenient,
unreachable arity>6 builds, WriteFile return ignored).
Bounds: PE x86-64 only, no proof/fuel compiled route,
defined-before-use over-refusal, arity<=6; outside/
production/world UNKNOWN; eye UNJUDGED; npm owner publish
after Latest. Phase 4 stranger/production next. Evidence:
Blood 85/85, node 275 (273 pass + 2 win32-skip on Linux),
embedded drift ok, wasm 2375808 bytes sha256
c86096613d85b6fd7cfe92aff6ae3149aee620c38ba866a34d1e219c94632819.
---
# STATUS — v1.8.2 phase 2 strings/arrays ELF (2027-01-01)
Owner phases one by one; phase 2 strings/arrays in ELF
build route. Heap mirrors Wasm codegen: array tag 1
(len/cap/elems+24), string tag 2 (len/bytes+16), 4MiB
bump heap in second RW PT_LOAD BSS at 0x4000000, heap
exhaustion traps exit 3. Shared cg_infer kind inference
extracted from compile_program: mixed/unknown kind
refuses type:<what>_on_<kind> on both compiled routes,
never pointer arithmetic. Emission: string literals,
slen/sget/scat/seq, letarr/push/setat/len/get with
null+tag+bounds+capacity checks; caps string/scat
262144, array 400000. Differential vs interpreter incl
array-of-strings, string/array fn params+returns, stdlib
array fns, OOB/capacity/heap traps, mixed refusal
(test/elf.test.mjs). Bounds: ELF Linux x86-64 only, no
proof/fuel compiled route, defined-before-use
over-refusal, arity<=6, single global element kind
(codegen parity: inner-element read/mutate of nested
arrays over-refuses; no-push elem=num fiat over-refuses
slen(a[0]) shapes; fallthrough string return traps
null-tag exit 3, fail-closed); refuter PASS BOUNDED
(controls pass, ~620 probes incl 300 fuzz, 0 REAL,
EDGE over-refusals named); outside/production/world UNKNOWN; eye
UNJUDGED; npm owner publish after Latest. Phase 3
Windows ELF next. Evidence: Blood 84/84, node 271/271, embedded drift ok, wasm 2315681 bytes sha256 f249c5a9f849ec7400b331701f2e99ef4598bb869a6aba3109869020fb755843.
---
# STATUS — v1.8.1 phase 1 massive cap ELF (2027-01-01)
Owner phases one by one; phase 1 massive cap only.
Diagnosis: massive compute source (753,026 bytes, 19,913
updates, answer 834807) refused source_too_large; behind
it parser node cap 100k, ELF code cap 1MiB, and quadratic
label/fix Vec-push + per-fixup program clone in patch loop
(2000-stmt build 26s before, 63ms after). Fix weak
sections only: build route parse caps 4MiB/500k nodes
(eval/compile/hunt keep oracle 262,144/100k), ELF code cap
16MiB, O(1) label mark/patch by sequential id, capacity
vectors for labels/fixes, hash-indexed fn/local/defined
tables with scope rollback log. Measured: massive build
1134ms native, ELF 3,486,413 bytes, run ~2.3ms median
answer 834807 (Rust run 2.56ms earlier measure, route
comparison). Regression test/elf.test.mjs massive
(17k updates, >262,144 bytes, >100k nodes, ELF >1MiB,
eval cap unchanged, >4MiB refuses). Bounds: ELF Linux
x86-64 numeric subset, no proof/fuel compiled route;
outside/production/world UNKNOWN; eye UNJUDGED; npm
owner publish after Latest. Evidence: Blood 83/83, node 270/270. Refuter R1 FAIL kept (2 REAL: 5000-function call-chain Wasm engine trap from recursive reachability scan; nested-if 100x50k clone blowup OOM both routes) ledger-fixed: iterative worklist scan, deep clones removed from elf collect/block/expr and canon/bind, index-by-name canon; repros now callchain builds both routes, nested native 1.6s/node 5.1s answer 50000. Evidence: Blood 83/83 uncached, node 270/270. Refuter R2 UNKNOWN blocked by execution-risk notice in refuter worker (controls not run, no PASS claimed). History below.
---

# STATUS — v1.8.0 singularity speed / ELF native (2027-01-01)
Owner: keep singularity in one place making Jerusalem as
fast as Rust. Diagnosis: startup already Rust-class; proof
SHA-256/step + AST interpreter was the cost (fib20 eval
summary 82.91ms, mode none 9.42ms after trace-summary guard,
Python 28.54ms, Rust run 1.51ms). New `build` command:
Blood emits standalone Linux x86-64 ELF (blood/elf.blood)
for numeric compute subset, checked i64 traps exit 3,
recursion cap 500, reachable functions only, bind token.
Measured fib20 fresh process 25 runs: ELF run 0.58ms
(541 bytes), Rust run 1.51ms, Jerusalem build 1.78ms.
Evidence: Blood 83/83, node 268/268, ELF differential vs
interpreter + trap/refusal tests. Refuter FAIL kept
(4 REAL: MIN%-1, frame stack exhaustion, trap-kind/stdlib
clamp+powi, nested-call depth parity) ledger-fixed +
regressions; no PASS claimed. Bounds: ELF Linux x86-64
numeric subset only (strings/arrays refuse elf_unsupported),
no proof chain/fuel on compiled route, defined-before-use
over-refusal, arity<=6, code<=1MiB; eval/run remain proof/
detention paths. Outside/production/world UNKNOWN; eye
UNJUDGED; npm owner publish after Latest.
History below.
---

# STATUS — v1.7.3 self-hunt (2027-01-01)
Owner: find bugs in Jerusalem new version by Jerusalem,
fixing one by one. Card CARD-SELF-HUNT.md. Controls first
10/10 bad 0/10 good; Jerusalem hunt on own shipped code
(host/browser/tools/blood): blood 0 confirmed; shipped JS
confirmed flags judged one by one — all detector
false-confirmed, fixed section by section in hunt.blood:
(1) empty-catch confirmed only under must-surface spec,
else risky-shape, intentional clears, spec negation;
catch scan string-blanked + word boundary. (2) const-prop
div-by-zero: string-blanked, single declaration, division
after declaration, param-shadow/reassign-before clears,
regex flag/literal skipped; string+string concatenation
risky not confirmed. (3) setTimeout first-argument only:
callback/arrow/function clears, input/string-code flags,
sink occurrences inside literals skipped (length-preserved
blanking). Refuter R1 FAIL kept (10 REAL roots), ledger-
fixed + regressions test/self-hunt.test.mjs (7 tests).
Evidence: Blood 81/81, node 265/265, controls pass,
own-code re-hunt 0 confirmed (risky shapes named remain).
Wasm 2192816 bytes SHA-256
3c9b0dde68ad05eabaa96c53c568534285cafb183ddaa4b87d06ddfcdd5e7b6b.
Bounds: bounded text heuristics, not full program analysis;
outside/production/world UNKNOWN; eye UNJUDGED; npm
publish owner step after Latest.
History below.

---
# STATUS — v1.7.2 hunt flag honesty (2027-01-01)
Owner: "edit Jerusalem little that could tell" — after the
20k test, 6% false positives were risky shapes flagged as
bugs (spec-allowed mutation, local-only await, static
innerHTML). Card CARD-HUNT-CONTEXT.md. Hunt findings now
carry confirmation (confirmed | risky-shape | hypothesis),
basis (oracle-execution | spec+dataflow | dataflow |
structural | shape-only) and plain message: shape-only =
"risky shape, context unproven — not a confirmed bug".
Headline/counts split confirmed vs risky-shape; risky
findings still count as findings, never labelled confirmed.
Spec/dataflow clearing: mutation-allowed spec clears
push-to-param (pure spec confirms, silent/conflicting spec
risky); local-only await clears, shared assignment after
await confirms only under latest/stale spec with a guard
that must abort-before or equality-wrap (token never
compared / log-only guard does not clear; locals/params
are not shared; conditional shared assignment counts);
static-literal / const-static / spec-named-sanitizer
innerHTML clears, input RHS confirms, unknown provenance
risky; eval/document.write/SQL/weak-random are
argument/statement-scoped dataflow, not co-occurrence.
Refuter R1 FAIL kept (8 REAL), R2 FAIL kept (14 REAL + 5 EDGE),
R3 FAIL kept (23 REAL roots), R4 FAIL kept (18 REAL + 3 EDGE roots), ledger-fixed; no refuter PASS claimed — adversarial text heuristics are bounded, further rounds are an owner ruling; ledger-fixed only hunt section + regressions
(test/hunt-context.test.mjs). Evidence: Blood 81/81,
node 258/258, controls 10/10 bad 0/10 good, native hunt
byte-equal sample. Fresh labelled test (seed 20270102, 5,000 bad + 5,000 good, scored once, set burned): spec/oracle found 4,622/5,000 (92.4%, all confirmed), good flagged 0/5,000; static-only found 2,499/5,000 any (1,499 confirmed + 1,000 risky-only), good flagged 100/5,000 risky-only, confirmed false positives 0/5,000 in both arms.
Bounds: bounded text dataflow heuristics, not full program
analysis; outside/production/world UNKNOWN; npm publish
owner 2FA last after Latest.
History below.

---
# STATUS — v1.7.1 Council hardening (2027-01-01)
Owner yes: Council bug hunt hardening, then npm, then
browser website. Card: REAL/EDGE/THEORETICAL gate, finder!=judge,
seeded controls, funnel. Baseline node 246/246, Blood 80/80.
Independent refuter FAIL BOUNDED: 1 REAL low — Node CLI REPL
framing rescanned the whole buffer per stdin chunk (quadratic
on drip-fed long lines) and applied the 4MiB cap only after a
terminator, so a never-terminated line grew unbounded.
Ledger fix only that section (host/cli.mjs replLines): scan
only newly arrived text, drop overflow past cap+1, truncated
line still fails closed in Blood. Regression: drip-fed 2MB
linear + 5MB over-cap refused (test/repltypes.test.mjs).
Fresh refuter round FAIL BOUNDED kept: 1 REAL low — the
scan-only-new fix still accumulated one growing string
(buf += chunk + index/slice), so V8 flattening kept it
quadratic on truly drip-fed lines (child CPU 2MB 1.67s,
4MB 3.84s); first regression missed it because undelayed
writes coalesce in the pipe. Ledger fix only that section:
chunk parts in an array, scan each new chunk, join once at
terminator, overflow past cap+1 dropped. Regression now
forces chunk boundaries (1000-byte chunks, 1ms sleeps) and
asserts child CPU <1.0s via /proc where present; measured
after fix 2MB 0.23s, 4MB 0.38s. Evidence after fix: Blood
80/80 executed, repltypes 15/15, full node suite 248/248.
Second fresh refuter FAIL BOUNDED kept: 1 REAL low — REPL
stdout ignored backpressure (stalled reader: unbounded
queue, RSS 405MB at 2M lines, EINVAL crash + output loss;
EPIPE stack vs native SIGPIPE). Ledger fix only that
section: await drain when write() returns false, EPIPE
exits 141 quietly. Regression: 300k lines stalled reader
RSS bounded + all lines on drain; early-close 141 no
stderr. Repro after fix: 2M lines RSS 88MB, all 2000000
output lines delivered. Wasm 2031649 bytes
SHA-256 133e4da6291c35d1f28948b4c8153d79b203be2107850bf87abd4f19e04fe5af.
Verification refuter PASS BOUNDED (controls pass incl.
known-bad mutant caught 1.15s vs good 0.20s; ~750 attempts
incl. 600 fuzz; 0 REAL, 6 EDGE, 2 THEORETICAL parked):
REPL exit = last submit only (later DONE masks earlier
fail in piped transcripts — named bound), registry listing
rescans manifests no size cap (localhost/operator bound),
non-REPL CLI EPIPE stack exit 1. Bounds: outside/
production/world UNKNOWN; npm publish owner 2FA last
before browser website; Pages not live.
History below.

---
# STATUS — v1.7.0 REPL, types, registry hosting (2026-12-31)
Owner yes (execution authorized): REPL, types, registry
hosting, differential, blind, push, CI, Latest if pass; npm
publish last (owner 2FA step, CARD-REPL-TYPES-HOSTING.md).
Built: Blood repl-feed decision + createRepl/`repl` CLI/native
(REPORT-head submit exact oracle trigger, demo tools, buffer
caps fail-closed); Blood checkTypes port + `types` CLI/native
+ host/host.d.ts TS declarations; `registry-serve` GET-only
signed-registry hosting + `serve` playground allowlist static
hosting (Node-host surface, localhost default, no TLS/auth);
docs REPL/TYPES/HOSTING.
Evidence: Blood tests 80/80; node suite 246/246; differential
vs 0.52.0 oracle REPL 9 sequences exact (waiting/status/
reason/output/proof), types 27 cases exact
{ok,types,elem,shapes,interfaces,errors}, registry HTTP 9
cases exact vs oracle server (list/manifest/source/404/405/
symlink-escape); tarball pack 216 files (993626 bytes); cleanroom install
verified on pre-blind-fix build, final install re-check
pending owner/browser step.
Wasm 2031649 bytes SHA-256
69787633cebfb5d4657197c840e841fde6d1ff3918f0c35ed008d0060f9f0f92;
native 2106920 bytes (CI rebuilds both from Blood source).
Blind refuter R1 FAIL kept (~1990 attempts, controls 10/10,
3 REAL: INTERFACE self-extends divergence, serve extra arg
ignored, Object.prototype-named variable bound) — self-extends
+ serve-arg ledger-fixed with regressions, prototype-name
divergence named as bound (oracle {} prototype pollution not
replicated); EDGE fixes: strict port, registry dir check,
repl non-string throw, playground missing-file 404, native
types error wording. R2 FAIL kept (1 REAL low: un-awaited feed() race) —
serialized feed/reset queue + regression. R3 FAIL kept (1 REAL low: types extends-chain cubic
latency 42.7s at n=1000) — in-place interface put + no
whole-map clone + host output-buffer sizing ledger-fixed
(n=1000: host 1.37s, native 0.3s; output itself O(n^2))
+ regression. R4 FAIL kept (3 REAL: registry FIFO manifest hang +
rescan-per-request, types quadratic clones outside extends,
native REPL CR framing) — ledger-fixed (list only on listing
route + regular-file guard; in-place map put/get + COW FN
snapshot; CR/LF/CRLF native framing) + regressions.
R5 FAIL kept (1 REAL low: types linear-scan quadratic,
64k SET 12.7s) — hash-indexed types/elem/shapes/interfaces
+ field indexes + tombstone deletes ledger-fixed (64k SET
0.7s) + regression. R6 FAIL kept (2 REAL low: native U+2028/29 split;
lone-surrogate error vs named U+FFFD mechanism) — both
ledger-fixed + regressions. R7 FAIL kept (1 REAL medium: playground inert in browser
— CSP inline/wasm + root import 404; 1 REAL low IPv6 URL)
— external boot.mjs + wasm-unsafe-eval + allowlist +
bracketed IPv6 ledger-fixed + regression. Fresh R8 PASS BOUNDED (controls 13/13, ~645 attempts,
0 REAL; real headless-browser playground boot/run/detention
verified).
CI #34 FAIL kept (Ubuntu Node 20, 245/246; Windows green):
node:readline U+2028/U+2029 splitting is Node-version
dependent (absent Node 20, present Node 24 local), so the
Node REPL framed one line where native framed two. Ledger
fix only that section: CLI frames stdin itself (CR/LF/CRLF/
U+2028/U+2029, chunk-safe StringDecoder, no readline) and
native holds a separator prefix across read chunks;
regression asserts exact Node output + native byte-equal,
bulk and drip-fed framing probes match. Local Blood 80/80
executed, node 246/246 (Node 24); CI green claimed only
from the actual rerun.
Bounds named: REPL caps 10000 lines/4MiB fail-closed (oracle
uncapped); types bounded checker, unknown stays unknown,
prototype-named variables diverge (named); hosting Node-only,
no TLS/auth/rate-limit, Pages needs wasm-build workflow +
owner enable (not live, dist wasm not in repo); npm registry
publish owner-last; outside user/production/world language
UNKNOWN, not claimed.
History below.

---
# STATUS — v1.6.0 remaining surfaces (2026-12-31)
Owner yes (execution authorized): debugger, differential,
blind, push, CI, Latest if pass; remaining host ACT + JEPA
in program; browser/playground last in sequence; npm publish
owner-last (CARD-REMAINING.md). Built: `debug` command +
debugProgram (walkable steps, demo tools default); host
ACT/DELEGATE with detention decided in Blood (held name,
registered, canonical capabilities, held capability — oracle
order/text), demo tools echo/add/upper/count in Blood, custom
host tools via NEED_TOOL replay (host executes once, only
after detention passes; registry snapshotted; file/clock tool
adapters); JEPA verbs CONTEXT/TARGET/COST/PREDICT/ROLLOUT/
ENERGY in program with injected jepaWeights (without weights
exact oracle failure); browser playground static page +
protocol module (demo tools only, no external resources).
Evidence: Blood tests 78/78; node suite 233/233; differential
vs 0.52.0 oracle 17 ACT/JEPA + 3 debugger cases exact
(status/reason/output/proof/trace/results/steps/memory) +
controls (detained tool host counter 0). Wasm 2031649 bytes
SHA-256 dd11ad04f141b22a50cbef0ef98bef1ec443b6833162dbdc1fc7bcd304f6bf76;
native 2106920 bytes (CI rebuilds both from Blood source).
Blind refuter: R1 FAIL kept (6 REAL: demo-subset widening,
add Number parsing, registry swap, p_fixed large energy,
manifest quadratic, NEED_TOOL exit 0), ledger-fixed +
regressions; R2 FAIL kept (2 REAL: inf lexemes, WAITING/
STOPPED exit 0), ledger-fixed + regressions; fresh R3 PASS BOUNDED (~366 checks, controls pass, 0 REAL, EDGE named bounds).
Bounds named: host calls cap 128 + manifest cap 256 (replay
O(calls x program), weights re-parse per replay); tool
results JSON values (NaN/Infinity -> null); upper/count
ASCII/codepoint; browser demo-only, no stdlib IMPORT bundle,
live-browser eye owner step; npm registry publish owner step;
outside user/production/world language UNKNOWN, not claimed.
History below.

---
# STATUS — v1.5.0 compiler codegen (2026-12-31)
Owner yes (execution authorized): compiler codegen, differential,
blind, push, CI, Latest if pass; npm publish owner later;
browser/playground last (CARD-CODEGEN.md). Built
blood/codegen.blood: compute source -> real .wasm module bytes
emitted directly in Blood (no imports, memory+run()->i64,
checked i64 traps, sound kind inference with over-refusal,
tagged arrays/strings, 4MiB heap, reachable-only functions);
`compile` command on Node CLI + native binary (byte-equal);
host compileRun execution adapter (Blood compiles, host only
instantiates). Closes the named non-carried candidate
compileToWasm surface. Parser depth cap 200 now covers unary
chains; duplicate param/fn checks sort-based; canon merge sort.
Evidence: Blood tests 75/75; node suite 225/225; differential
320 seeded programs byte-identical to candidate codegen +
value-exact vs interpreter; controls known-bad trap/refuse,
known-good boundary clear; bench exact T1/T3/T4 compiled run
0.838/0.122/0.082ms vs proof interpreter 1471/290/235ms
(compile 0.325/0.681/0.292ms); wasm 1911583 bytes SHA-256
e25f424943b00fa7c7b2b727028ddebd5f35159a38d7131996609061f37c2336;
native 2106920 bytes (CI rebuilds both from Blood source).
Blind refuter: R1 FAIL kept (compile blowup chains/statements
+ pure-elem false refusal, controls 11/11+34/34), R2 FAIL kept
(many-fn quadratic, zigzag sweeps, Node call-chain trap),
R3 FAIL kept (unary SIGSEGV/cubic, scat quadratic), R4 FAIL
kept (many-params duplicate scan, vars x ifs defined clones),
each ledger-fixed with regressions; fresh R5 PASS BOUNDED
(controls 15/15+7/7, fuzz 450 0 bad, 0 REAL, 3 EDGE:
duplicate_fn error-text divergence named in COMPATIBILITY,
if/else intersection + arity-call quadratics ledger-fixed
post-blind builder-verified, codegen tests 12/12).
Bounds named: compiled module carries no proof hash chain and
no fuel cap (eval/run remain proof/detention paths); recursion
host-stack bound; mixed-kind over-refusal; pure string/array
element programs compile here, candidate refuses (strictly
less refusal); unary depth divergence; heap 4MiB fixed;
native compiles but embeds no Wasm runtime for compiled
modules; crafted-name hash flooding seconds at cap; browser
last; npm registry publish owner step, not done here; outside
user/production/world language UNKNOWN, not claimed.
History below.

---
# STATUS — v1.4.1 npm release preparation (2026-12-31)
Owner yes (execution + cleanroom authorized): rename bin,
v1.4.1, fix private/docs/description, push, CI, cleanroom
tarball, prepare owner npm 2FA publish, verify.
Changed: npm command `jerusalem` -> `jerusalem-rewritten`
(never shadows original `jerusalem-language` 0.52.0 bin
`jerusalem`; help text renamed on both Node and native
routes, differential preserved); `private: true` removed;
description clarified (npm = Node/Wasm route, native binary
via GitHub Release, not in tarball); keywords +
publishConfig.access=public; SECURITY.md added to `files`;
README/INSTALL/START_HERE/FIRST_USER/CLI/EDITOR/NATIVE npm
lines flipped; version 1.4.1 synced (package.json,
blood/main.blood version_str, blood/package.blood,
editor/package.json).
Evidence: Blood tests 72/72; node suite 213/213; wasm
1753066 bytes SHA-256
5331151f5dbdd39efdeca27eedcd7a98a33e66bfb72ca2110d0f9fc202cddc04;
native 2106920 bytes (CI rebuilds both from Blood source).
Cleanroom tarball gate PASS: `npm pack` 200 files, 856.0 kB
packed / 2.7 MB unpacked, no blind/sealed/native files;
installed into an empty directory outside the repo;
`jerusalem-rewritten version` = 1.4.1, stdlib example DONE
outputText ["100","12","55","2","76.75","JERUSALEM!",
"60-70-85-92"] traceValid true, detention example REPAIR
exit 1, eval 6*7=42, controls 10/10 bad found 0 good
flagged, library import `jerusalem-rewritten` works.
Bounds: npm registry publish itself is the owner's 2FA
account step — registry-live is claimed only after that
publish is verified on the registry, not before. Outside
user / production / world language UNKNOWN, not claimed;
one cleanroom install by the builder is not an outside
user. History below (older "no npm / private:true" lines
are superseded for current state by this section).

---
# STATUS — v1.4.0 CI ledger fix: pinned Blood, wasm stack restored (2026-12-31)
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

---
# STATUS — v1.4.0 Serial 5 native standalone (2026-12-31)
Owner order: native serial, standalone, no Node, pure
Blood/Wasm, differential, blind, push CI Latest if pass,
browser last (CARD-SERIAL5.md). Built blood/native.blood
(full CLI + LSP/MCP framing + exit honesty in Blood),
blood/embedded.blood (112 modules embedded, generator
tools/gen-embedded.mjs CI drift-checked), docs/NATIVE.md,
CI native build + artifact.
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
# STATUS — v1.3.0 Serial 4 editor/LSP (2026-12-31)
Owner explicit yes: Serial 4 editor/LSP scoped, pure Blood/Wasm,
differential, blind, push CI Latest if pass, browser later
(CARD-SERIAL4.md). Built blood/lsp.blood (diagnostics/lint/
completions/explain/format + LSP message decisions), host/lsp.mjs
framing only, editor/ grammar+config+grammar-only VSCode
manifest, docs/EDITOR.md.
Evidence: Blood tests 69/69; node suite 208/208; editor differential 165/165 exact vs recorded 0.52.0 oracle vectors (diagnostics 56, lint 56, completions 25, explain 12, format 16). Blind refuter: rounds 1-7 FAIL kept (R1 413 attacks/3 REAL protocol form; R2 173+994 diff/3 REAL; R3 145+971/1 REAL header cap; R4 130+3300/3 REAL hang+caps-compose+form; R5 180+539/2 REAL signalling+initialize fields; R6 98/3 REAL queue-order+aggregate marker+id echo; R7 110+971/2 REAL hybrid form+silent refusal), each ledger-fixed with regressions; fresh round 8 PASS BOUNDED (>130 attacks + 535 differential, controls pass, 0 REAL, 4 EDGE). Differential core exact in every round. Wasm 2031649 bytes SHA-256 c2efa004ec3411a4e6b95ce51560d2ed34710c95eb6d9cc6a0448e8822684928 (CI rebuilds from Blood source).
Bounds named: browser/playground later (Serial 4 editor/LSP only); VSCode manifest grammar-only, no bundled LSP client; full sync only; caps frame 8MiB/header 8192/doc 4MiB not retained/256 docs/32MiB total tracked text, rejected-marker table 1024; state round-trips per message so latency is quadratic at multi-MiB totals (caps logical, not latency guarantee; URI length uncapped EDGE); duplicate JSON keys last-wins; formatting canonical 2-space regardless of tabSize/insertSpaces; host 1066 lines framing/IO only, decisions in Blood. Serial 5 native, 6 outside/production, 7 npm/hosting — not in this build. Outside user/production/world language UNKNOWN. No npm (private:true).
History below.

---
# STATUS — v1.2.0 Serial 1-3 (2026-12-31)
Owner explicit yes after execution-risk explanation: serial
1-3 docs/tutorials, stdlib parity, examples/packages, pure
Blood/Wasm bracket executor (CARD-SERIAL123.md), differential,
blind, push CI release if pass. Built blood/program.blood +
std/ 110 modules/172 fns + docs/tutorials/examples/packages.
Evidence: Blood 65/65; node 190/190; differential 260/260.
Blind refuter: rounds 1-7 FAIL kept (R1 ~165 attacks/2 REAL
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
Outside user/production/world language UNKNOWN. No npm
(private:true). Serial 4-7 not in this build. History below.

---
# STATUS — v1.1.0 Latest (2026-12-31)
Owner explicit yes after execution-risk explanation: build/test
JEPA+MCP+packages+ecosystem pure Blood/Wasm, differential blind,
push CI release next if pass, outside UNKNOWN.
Built: blood/agent.blood (2890) + jepa.blood (2894) + pkg.blood
(1586) organs N1-N8 (CARD-NEXT.md) -> dist/jerusalem.wasm
1449310 bytes SHA-256 61fc7e60be0d5704dead237fa7d2b04523ec161416c0fb880896d0d5d2b512bf; host IO adapters host/next.mjs.
Evidence: Blood 62/62; node 180/180; differential vs 0.52.0 oracle
vectors + live publish/install/registry/MCP; blind R1 FAIL kept
446 attempts 6 REAL/2 roots (1MiB payload+node cap, CLI flush,
json_escape O(n^2)) ledger-fixed + regressions; fresh blind
round2 FAIL 1 REAL (>2^53 masked) fixed; round3 PASS BOUNDED
93 attacks 80 HELD 13 EDGE 0 REAL controls 6/6. CI #10 on first
v1.1.0 push FAILED (root: test/gen-oracle-next.mjs executed by Node
test discovery, 0.52.0 oracle absent in CI; locally sibling oracle
masked it, inflating 180 real tests to 181) — ledger-fixed: generator
inert under the test runner, CI/package test = test/*.test.mjs,
counts corrected 180/180. Outside user/production/
world language UNKNOWN. No npm. Sections below are history.

---
# STATUS — v1.0.0 Latest (2026-12-31)
Owner explicit yes (2026-12-31, after execution/visibility risk
explanation): bump 1.0.0, push, CI, Latest release, no npm.
Owner eye PASS for this release. Outside bounds named, not claimed:
no outside user / first real host yet, production not established,
not world language. No npm publish (`private: true` kept).
Build: blood/*.blood version 1.0.0 -> dist/jerusalem.wasm
922,220 bytes, SHA-256
3d5adb853692db8bd7619f67e57ef0da64b8fdfea50ef31cf6c9563a498931b2
(rebuilt locally with Blood 0.0.28; CI rebuilds from source).
Evidence re-run 2026-12-31: Blood tests 27/27; full node suite
169/169; CLI version=1.0.0, eval 6*7=42, controls 10/10 bad
found 0/10 good flagged. All other bounds in the v0.5.0-candidate
section below still apply (complete vs candidate organ inventory,
not all of Jerusalem 0.52.0; hunt parity bounded; lone surrogates;
proof-hashing interpreter speed bound; Blood pre-alpha).
Sections below are history, superseded for version/eye/release
state by this section.

---
# STATUS — pure Blood/Wasm complete version v0.5.0-candidate (2026-12-31)
Owner order: complete pure Blood/Wasm, Council singularity organ-by-organ
no skip, card first (CARD-PURE.md), JS thin host only, CLI, differential
vs candidate, blind refuter, push CI release candidate when verified,
Apache-2.0. Runtime Council live during build.
Built: blood/*.blood organs P1-P14 (sha256+binding, syntax,
interpreter+strings+stdlib, proof+verify, laws+adjudicate,
ownership+effects+property, json, plus-core/council/detect/bughunt/
packet, hunt-all, bridge+CLI) -> dist/jerusalem.wasm; host 101 lines.
Evidence builder-side: Blood tests 27/27; differential 760 cases pass;
full node suite 166/166 (incl. refute-pure1 regressions); hunt controls 10/10 bad, 0 good flagged;
bench exact, pure slower than candidate codegen (proof-hashing
interpreter-in-wasm bound named in README). Refuter round 1 (4 blind family finders, controls PASS each):
8 REAL sections ledger-fixed + regressions test/refute-pure1.test.mjs
(NFKC-compat held/failure/identity fold, fullwidth bind trap,
veto-shape/array-claim parity, i64 value precision, JSON float
shortest+range, json-stringify payload refusal, error-text parity,
malformed-shape parity + javascript-href/click-div detectors).
Fresh blind refuter (4 families, controls PASS) found further
REAL roots (type-coercion fail-open in proof/effects/ownership,
JSON integer-float + key order, -0 bind, payload caps, plus
adjudicate/proofGate caps, identity fold, hunt html detectors);
ledger-fixed + regressions, builder-verified 166/166. Remaining
named bounds: lone surrogates cannot cross the UTF-8 protocol
(host replaces with U+FFFD; candidate JS strings can carry them),
hunt detector parity is bounded (comment/string-context false
positives and some candidate rules not carried), json-stringify
wrapper payload caps (depth/bytes) tighter than candidate direct
stringify. Blind refuter 2026-12-31 INCOMPLETE (batch cut off; controls PASS,
0 REAL reproduced by finder); its code-read candidates A/B/C were
reproduced by builder as REAL (detention type-confusion fail-open,
malformed headline clean 0/0, CLI UNKNOWN/FAIL exit 0), ledger-fixed
in blood/main.blood + host/cli.mjs, regressions
test/refute-pure2.test.mjs, suite 169/169, wasm rebuilt
SHA-256 10990aa783d3fc21f431acbbcfcb00c99fb8208c2a520da7ac9cf89657724a0d.
Verdict WARN (fix builder-verified, blind hunt incomplete);
CI green on pushed head still to confirm; owner eye UNJUDGED,
not production,
not world language, no npm publish. Sections below are candidate
0.4.0 history, superseded for runtime path by this section.

---
# STATUS — Apache-2.0 licence + candidate prerelease (2026-12-31)
Owner ruling: Apache-2.0 for jerusalem-rewritten. Added LICENSE
(Apache License 2.0, Copyright 2026 Shariya Kabir);
package.json license Apache-2.0, author Shariya Kabir, main +
exports (`.` -> src/index.mjs, `./plus` -> src/plus/index.mjs),
files/repository/homepage/bugs added; version unchanged
0.4.0-candidate (package = src VERSION; Plus organ 0.15.0).
README licence/use sections updated. `private: true` kept: no
npm publish authorized. This section supersedes every earlier
UNLICENSED / licence-pending / no-licence line in README, STATUS,
CARD and LIVE files (those remain as historical gate records).
Audit gaps named, not hidden: no CLI/`bin` yet (library only);
no CHANGELOG/NOTICE/CONTRIBUTING/SECURITY/types/examples yet;
ownership/effects not bridge-called; JEPA/MCP/packages absent;
verdict WARN, owner eye UNJUDGED, not production, not world
language. Tag/release, if present, is a candidate prerelease
(v0.4.0-candidate), never a production claim.

# STATUS — Jerusalem Rewritten repository record (2026-12-31)
Public repo snapshot pushed on owner explicit yes (2026-12-31, after
execution/visibility risk explanation); fresh history;
blind-plus-bridge/ (sealed labels) excluded from this tree and its
history. Licence UNLICENSED — public visibility grants no licence
beyond GitHub's own viewing/forking terms (original Jerusalem is MIT;
that licence was not silently copied; any future licence grant is
still an owner ruling). No npm publish. Verdict below unchanged:
WARN, eye UNJUDGED, not production/world language. Historical
CARD/LIVE/STATUS sections below that say private / no-push record the
gate at that time and are superseded only for this public UNLICENSED
snapshot push.

# STATUS — Jerusalem Wasm+Blood v0.4.0 candidate (2026-12-30)
Plus rewrite into bridge DONE builder-side (CARD-PLUS.md): Plus
0.15.0 organs organ-by-organ into src/plus/ (core/council/bughunt/
packet/detect identical bytes; hunt-all identical except import path;
allbugs layer3/2/ast/oracle identical; plus/index header only).
Bridge createBridge({name}) + plus namespace in src/index.mjs.
huntAll UNKNOWN prompt + claims/HOLD detectors preserved (tests).
Evidence: full suite 146/146 (52 wasm + 85 Plus equivalence + 9
bridge); controls builtin 10 bad+9 good pass, allBugsControls
10 bad found / 0 good flagged; blind sample builder-sealed 6/6
found, 0/6 false (blind-plus-bridge/, set burned, weaker than
independent blind); bench exact T1/T3/T4 wasm 0.807/0.319/0.085ms
medians shared VM (same order; recorded 0.52 codegen 2.08/6.14/
0.167 not same-day re-run). Plus standalone untouched (git clean).
Version plain: bridge 0.4.0-candidate, Plus organ 0.15.0,
Jerusalem 0.52.0 baseline, Blood 0.0.28 lessons.
Refuter: independent child on bridge seams = 2 REAL + 5 EDGE +
2 THEORETICAL parked, controls PASS. REAL-1 (THEORETICAL counted
REAL passed claim gate) + REAL-2 (getter claim/options threw)
ledger-fixed at seam (claim gate = laws+Plus judge intersection,
malformed abstains ran:false) + regressions; EDGE-1 named-action
detention, EDGE-2 non-load-bearing bound no longer leash UNKNOWN
(plus/index one-line deviation from transplant, named), EDGE-3
accessor arg refused, EDGE-5 package version 0.4.0-candidate.
EDGE-4 remains named: plus.huntAll unbound (documented, use
createBridge huntAll). Fix round builder-verified => WARN, not PASS.
Not production, not world language, owner eye UNJUDGED, no
push/publish/licence (owner gate).
Next work recommendation: plug bridge into Easy 3D Studio save/load
as first real host (guard + huntAll with supplied spec/oracle) —
real host+spec was the named missing piece for blind recall; one
import now. Owner eye -> repo/licence/push gate in parallel ruling.

---
Verdict: **WARN**. Four independent refuter rounds (14 + 17 REAL,
then fresh re-refute of 0.2: 22 REAL in 5 roots), all fixed
ledger-style with regressions; syntax organ added after WARN.
Fix rounds builder-verified, so WARN not PASS. Owner eye UNJUDGED.
Not production, not world language, no push/publish/licence yet
(owner gate later).

## Remains, section by section
R1 Independent re-refute v0.1: 40 attacks = 14 REAL + 16 EDGE +
   3 THEORETICAL parked + 7 held, controls PASS. Fixed: wasm i32
   truthiness, branch-declared vars, cap clobber, type confusion,
   arity, push-to-param, ownership view holes, proof type-confusion
   + value binding, THEORETICAL whitespace, empty frames, + EDGEs.
R2 Strings: UTF-8 byte strings same AST both routes, differential
   40 seeded, capacity/OOB/type traps both.
R3 JSON: bounded parse/stringify, duplicate/unsafe/trailing/
   surrogate refusals, round-trip 40 seeded, canonical summary.
R4 Stdlib: 11 pure AST funcs, differential 40 seeded + oracles,
   traps both routes, collision refused, cloned per program.
R5 Overflow+binding: checked i64 traps both routes (overflow fuzz
   by refuter: 1960 checks, 0 mismatch), exact BigInt beyond safe
   range, ACT bind token required, held identifier tokens.
R6 Proof verifier: independent recomputation; VERIFIED only with
   anchored head, CONSISTENT unanchored, UNVERIFIABLE summary;
   9 tamper classes refused.
Final refuter v0.2: 41 attacks = 17 REAL + 14 EDGE + 3 THEORETICAL
+ 7 held, controls PASS. Fixed: return/cond/index type boundary,
string arithmetic via param/array (kind inference), branch kinds,
loop use-before-let, push re-entrancy cap, JSON exponent unsafe-int
+ sparse/surrogate-key, stdlib pollution, bind collision/TOCTOU,
held-order bypass, SECRETkey, unanchored VERIFIED overclaim.

Fresh re-refute v0.2 (snapshot v03): 79 attempts = 22 REAL
(5 roots) + 34 EDGE + 3 THEORETICAL + 20 held, controls PASS.
Fixed: R-A sound flow-insensitive kind inference (mixed/unknown
numeric kind = compile refusal, reachable-fn pruning), R-B held
segment matching (SECRETKey/sEcReT/secrets/fullwidth), R-C VERIFY
failure plurals, R-D every ACT bound, R-E JSON raw lone surrogate.
Syntax organ: source->same AST, runSyntax gate, bind whitespace-
invariant, caps; T1/T3/T4 in syntax exact. Card CARD-SYNTAX.md.
Finder on fixes+syntax (snapshot v04): 34 families = 5 REAL +
13 EDGE + 3 THEORETICAL + 13 held, controls PASS (incl. 300-case
expression fuzz 0 mismatches). Fixed: R1 mixed string kind strict
(tag check laundered forged pointer), R2 held prefix compounds
(secretkey), R3 VERIFY not-failure-free + encoding, R4 syntax
depth cap chains/else-if, R5 held-check quadratic + law cap.
Regressions test/refute4.test.mjs.

## Measured
Tests 52/52. Bench wasm medians T1 0.79ms T3 0.12ms T4 0.09ms,
syntax parse 0.04/0.04/0.02ms,
exact; recorded 0.52 codegen 2.08/6.14/0.167 (not same-day re-run).
Checked-i64 cost vs v0.1 wasm named; translation still fast.
Interp proof path slower (BigInt + sha/set), push scaling linear.

## Remaining bounds (named)
Recursion depth differential (interp 500 cap) · forged pointer
literal · eager &&/|| · ownership/effects not bridge-called ·
fixed-capacity arrays, bump alloc, heap exhaustion trap ·
dead-code compile strictness wasm · kind over-refusal (mixed
   element kinds program-wide) · JEPA/MCP/packages absent.
## NOT authorized / next
No push/npm/licence/production/world claim. Next: owner eye ->
repo/licence/push gate.
