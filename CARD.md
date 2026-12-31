# Council card — Jerusalem Wasm+Blood rewrite, START (organ-by-organ bridge)
Date: 2026-12-30. Owner order (via parent): lifts pause, start rewriting
Jerusalem into Wasm+Blood way. Council card first, bars before code.
Single-agent simulation of Council seats (labelled; independent refuter
child sought after build). No push/publish/upload. Owner eye UNJUDGED.

## Plain meaning
Jerusalem 0.52.0 laws/proof stay the judge. Blood 0.0.28 lessons
(ownership/effects/property-shrinking) become safety organs. A real
Wasm backend replaces slow interpreter path for compute. One organ at
a time, bridge between organs, NO all-in-one drift, NO merging Plus
0.15.0 wholesale, NO production/world-language claim.

## Baseline (recorded, not re-run this run)
- Jerusalem 0.52.0: interpreter 19/100, JS-codegen 48/100
  (jerusalem-lang-benchmark/REPORT.md); NO Wasm backend; builtin
  compileToC->wasm subset 2/6 tasks; harness Wasm prototype 79/100
  (not in 0.52) (jerusalem-wasm-verilog-benchmark/REPORT.md).
- Interpreter REAL defect: PUSH/SETAT O(n^2) time+retained memory —
  whole-array JSON stringified per push; T3 20k OOM at 1GB, 0 reps.
- Blood 0.0.28 (blood-vs-jerusalem/REPORT.md): logic 8/8, safety 5/6,
  adjudication 0/6 (no organ); swallowed error missed. Pre-alpha.
- Jerusalem adjudication 4/6 (veto + load-bearing UNKNOWN absent).
  This rewrite must close those two, or say FAIL.
- NOTE bound: an execution-risk notice barred running/importing the
  old code delivered in this run's first listing, so 0.52 numbers are
  recorded-baseline comparison, NOT a same-day re-run. Labelled so.

## Organs (bridge order, each separately testable)
O1 laws: ASL first, GOAL required, HOLD before ACT, external cannot
   ACT, VERIFY after ACT, REPORT last+proof, finder!=judge, veto
   beats majority, load-bearing UNKNOWN blocks PASS, THEORETICAL
   never counted, prose-only evidence = UNJUDGED.
O2 proof: hash-chained trace, INCREMENTAL (len+rolling hash per step,
   O(1) amortized; never full-array stringify per push — the O(n^2) fix).
O3 ownership (Blood): move/use-after-move refused, live view blocks
   mutate, mut exclusive, linear consumed exactly once, clone explicit.
O4 effects (Blood): needs/fails declared; undeclared effect refused;
   failure must surface (swallowed-error refused — Blood's S6 miss);
   OOB + unsigned underflow = named traps, not silent wrap.
O5 interpreter: same AST as Wasm; push O(1) amortized, trace O(1)/step.
O6 wasm backend: AST -> real .wasm bytes emitted directly (no clang,
   no C detour), i64 + linear-memory arrays; runs in Node WebAssembly.
O7 property: seeded trials + shrinking counterexample (Blood lesson).

## Bars (fixed before code; FAIL kept, no bar-moving)
B1 Laws: >=12 law cases pass incl. veto + UNKNOWN (the 0.52 misses).
B2 Ownership+effects: >=10 refusal cases, 0 false refusals on controls.
B3 O(n^2) fix: interpreter 20k pushes completes; scaling 10k->20k
   time ratio < 3.5x (quadratic would be ~4x+retained blowup; also
   trace bytes/step bounded constant, asserted).
B4 Wasm: T1 arith200k, T3 array20k, T4 fib21 exact vs formula oracle;
   interpreter==wasm differential on >=50 seeded programs/cases.
B5 Controls: seeded known-bad >=5/5 found, known-good 0 flagged;
   controls fail => verdict UNKNOWN.
B6 Refuter (finder!=judge): independent pass tries >=8 attacks;
   any REAL survivor = named, verdict capped WARN/FAIL, not hidden.
B7 Benchmark vs recorded 0.52: same T1/T3/T4 sizes, median of >=15,
   correctness exact first; report ratios vs recorded interp/codegen
   medians with the not-re-run bound. No speed claim beyond tasks run.
B8 Honesty: version plain (new = 0.1.0 candidate), not production,
   not world language, not complete Jerusalem rewrite — START only:
   string/JSON/JEPA/MCP/stdlib/ecosystem organs NOT in this slice.

## Stop rules
Controls fail, law organ lets held ACT run, wasm!=interpreter on
oracle, or O(n^2) trace returns => STOP that organ, report FAIL kept.
New scope/money/upload/push/eye = owner ruling. Owner stop final.
