# LIVE — remains one by one (2026-12-30)
Baseline preserved: tests 14/14; bench wasm T1 0.135ms T3 0.045ms
T4 0.061ms medians (shared VM), exact values. Card: CARD-REMAINS.md.
R1 independent re-refute: RUNNING on frozen v0.1 snapshot (finder child).
Owner eye/repo/licence/push: LATER gate, not this run.
R2 strings: DONE builder-side. UTF-8 byte strings same AST interp+wasm
(str/slen/sget/scat/seq), capacity+OOB+type traps both routes.
Differential 40 seeded + multibyte byte checks pass; controls pass.
Refuter for R2 pending in final independent pass.
R3 JSON: DONE builder-side. Bounded parser (bytes/depth/nodes),
duplicate keys + unsafe ints + trailing garbage + lone surrogates
refused, __proto__ safe, canonical summary hash for proof.
Round-trip 40 seeded, 12+ refusals, good controls pass.
R1 independent re-refute: DONE (finder child, snapshot v0.1).
40 attacks = 14 REAL + 16 EDGE + 3 THEORETICAL parked + 7 held.
Controls PASS. REALs: wasm i32-truncated truthiness (2^32), branch-
declared vars exist in wasm, interp cap clobber by callee, scalar/
array type confusion, call arity, push-to-param differential,
ownership view-redeclare/transitive-view/consume-with-view/move-
then-consume, proof summary type-confusion + values not bound,
THEORETICAL whitespace counted, empty GOAL/ACT/VERIFY runs.
Fixing ledger-style now (only wrong sections) + regressions.
R4 stdlib: DONE builder-side before handoff arrived. 11 pure AST
funcs, differential 40 seeded + oracles, traps both routes,
collision refused.
R1 fixes: DONE builder-side. 14 REAL + cheap EDGEs fixed ledger-style
(truthiness i64.eqz, defined-flags, tagged array/string headers with
cap, arity/dup-param/reserved-fn, ownership rewrite, proof type-
strict + value binding + length-prefixed encoding, empty frames,
STOP/DELEGATE/VERIFY-failed, THEORETICAL trim, malformed unknowns,
zero-width finder, headline normalize, effects catch/depth, property
trials>0). Regressions test/refute1.test.mjs. Named bounds left:
recursion depth differential (interp cap 500 named, wasm deeper),
forged pointer literal, eager &&/|| both routes, ownership/effects
not called by bridge (AST has no such nodes), no majority input.
R5 overflow+binding: DONE builder-side. Checked i64 +,-,* trap both
routes; div MIN/-1 trap; exact BigInt literals/returns beyond safe
range; non-exact Number literals refused both. ACT bind:<token of
canonical AST> required by bridge (missing/mismatch/ambiguous
refused); held-word identifier tokens (secret_key/secretKey/
SECRET-KEY refused, secretary permitted). Structured trap result.
Benchmark after R5: wasm T1 0.79ms T3 0.13ms T4 0.08ms exact
(baseline 0.135/0.045/0.061; checked i64 cost named, still beats
recorded 0.52 codegen 2.08/6.14/0.167 on all three). Interp slower
(BigInt + proof sha per set) — proof path, wasm is speed path.
R6 proof verifier: DONE builder-side. Independent recomputation,
genuine 0/1/1000 verify, 9 tamper classes refused, summary mode
UNVERIFIABLE named. Final independent refuter dispatched on v0.2
snapshot (R2-R6 + R1 fixes).
Final refuter v0.2: 41 attacks = 17 REAL + 14 EDGE + 3 THEORETICAL
parked + 7 held; controls PASS; overflow fuzz 1960 checks 0 mismatch.
REALs: return/condition/index type boundary, string arithmetic via
param/array, kinds stale across branches, use-before-let in loop,
push re-entrancy cap, JSON unsafe-int exponent bypass + sparse/
surrogate-key stringify, stdlib shared pollution, bind canonical
collision + getter TOCTOU, ACT/DELEGATE before HOLD, SECRETkey,
unanchored proof VERIFIED overclaim. Fixing ledger-style now.
Refute2 fixes DONE builder-side, tests 37/37, bench wasm
T1 0.79 T3 0.13 T4 0.09ms exact. Verdict WARN (fix round builder-
verified; owner eye UNJUDGED; repo/licence/push later gate).
README/STATUS updated to v0.2.0 candidate.
Fresh independent re-refute of v0.2.0 (snapshot v03, finder child):
79 attempts = 22 REAL (5 roots) + 34 EDGE + 3 THEORETICAL + 20 held,
controls PASS. Roots: R-A mixed-kind wasm pointer arithmetic
(14 variants, ran guarded), R-B held evasion SECRETKey/sEcReT/
secrets, R-C VERIFY failures/mismatches plural, R-D second unbound
ACT rides, R-E JSON raw lone surrogate. All 5 ledger-fixed +
cheap EDGEs; regressions test/refute3.test.mjs; 43/43, bench
preserved wasm T1 0.79 T3 0.13 T4 0.08ms exact. Verdict WARN
bounded => syntax organ proceeded (CARD-SYNTAX.md).
Syntax organ DONE builder-side: src/syntax.mjs source->same AST,
runSyntax law+bind bridge, bind whitespace-invariant, caps
256KiB/depth200/nodes100k, T1/T3/T4 in syntax exact, parse
0.04/0.06/0.02ms. Tests 47/47. Version 0.3.0 candidate.
Independent finder dispatched on fix round + syntax (snapshot v04).
Owner eye/repo/licence/push: later gate, not this run.
Finder on fixes+syntax (snapshot v04): 34 families = 5 REAL +
13 EDGE + 3 THEORETICAL + 13 held, controls PASS. Fixed ledger:
mixed string kind strict, held prefix compounds, VERIFY
not-failure-free/encoding, syntax depth chains/else-if, held
quadratic + law cap. Tests 52/52; bench wasm T1 0.79 T3 0.12
T4 0.09ms exact, syntax parse 0.04/0.04/0.02ms.
Verdict WARN bounded (last fix round builder-verified; owner eye
UNJUDGED; repo/licence/push later gate). README/STATUS = 0.3.0.
