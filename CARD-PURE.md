# Council card — COMPLETE pure Blood/Wasm Jerusalem Rewritten
Date: 2026-12-31. Owner order: start complete version pure Blood/Wasm;
Council singularity organ-by-organ, no skip, card first; JS thin host
only unavoidable; CLI; differential vs candidate; refuter blind; push
CI release candidate when verified; Apache-2.0. Runtime Council live
during build (owner @Active Council in Runtime). Version: 0.5.0-candidate
(complete pure rewrite of the 0.4.0-candidate organ set; NOT production,
NOT world language, owner eye UNJUDGED, no npm publish).

## Plain meaning
Every organ that exists in the JS candidate (0.4.0-candidate, 5603 lines
src/) is rewritten in Blood (0.0.28) and compiled to one .wasm. The JS
that remains is only what a host must do: load wasm, move bytes, argv,
files, print, exit code. Candidate JS stays in repo ONLY as differential
oracle + historical record; it is not in the shipped runtime path and
not in package `files`. "Complete" = complete against the candidate
organ inventory below, no organ skipped. It does NOT mean all of
Jerusalem 0.52.0 (JEPA/MCP/ecosystem/packages absent there and here —
named bound, not hidden).

## Organ inventory (bridge order, each separately testable, no skip)
P1 sha256+binding: canonical AST encoding + bind token byte-identical
   to candidate (sha256 implemented in Blood, no host crypto).
P2 syntax: source -> AST, same grammar/errors/caps as candidate.
P3 interpreter+strings+stdlib: checked i64, arrays cap, UTF-8 byte
   strings, 11 stdlib funcs, proof-trace summaries identical.
P4 proof+verify: hash chain + independent verifier, same verdicts.
P5 laws+adjudicate+headline: ASL/GOAL/HOLD/ACT-bind/VERIFY/REPORT,
   held-token matching, veto/UNKNOWN/THEORETICAL rules.
P6 ownership+effects+property: refusal organs + seeded property with
   shrinking (named props over stdlib; closures cannot cross wasm —
   data protocol, named transformation).
P7 json: bounded parse/stringify/summary, same refusals.
P8 plus-core: Ledger/proofGate/Detention/UnknownRegister as data
   protocol (state in/out as plain data; guard execution = host).
P9 plus-council: seats/modes/checkMode/runCouncil verdicts.
P10 plus-detect+bughunt: adjudicate intersection, safety, funnel
   REAL/EDGE/THEORETICAL, controls.
P11 plus-packet: MindOrgan packet/verify/retrieve/predict-abstain,
   hashOf identical.
P12 hunt-all: 10 kinds over Jerusalem source/html/claims + oracle
   CASES as data (candidate executed JS closures via node:vm — that
   surface is host-only by nature; oracle-as-data is the pure form,
   named transformation). UNKNOWN abstain, NO_FINDINGS_BOUNDED,
   unknowns[]+nextPrompt always. Builtin controls 10 bad/10 good.
P13 bridge+CLI+host: runGuarded/runSyntax semantics via protocol;
   CLI (run/bind/laws/adjudicate/hunt/controls/version) in thin JS
   host; native Blood CLI from same source where Blood allows.
P14 wasm route: engine-in-wasm is the execution route (candidate
   per-program compileToWasm byte-emission API is the one named
   non-carried surface; observable run values differential-tested
   against candidate runWasm + interpret both).

## Bars (fixed before code; FAIL kept, no bar-moving)
B1 Purity: shipped runtime = blood/*.blood + dist/*.wasm + host/*.mjs;
   host JS total <= 400 lines, no Jerusalem semantics in host (grep
   audit: no law/head/held/adjudicate logic words beyond pass-through).
B2 Differential vs candidate: >=300 cases across organs (seeded
   programs >=100, laws >=40, adjudicate >=30, ownership/effects
   >=30, json >=40, hunt/controls/council/packet >=40) — verdicts,
   values, bind tokens, proof hashes equal, or named bound per diff.
B3 Controls: hunt controls bad found 10/10 kinds, good flagged 0;
   seeded known-bad law/program cases refused; controls fail => UNKNOWN.
B4 CLI: each command runs end-to-end via node host on real files;
   exit codes honest (refused/trapped != 0).
B5 Bench: T1/T3/T4 exact values; medians reported vs candidate wasm
   route same-day; no speed claim beyond tasks run.
B6 Refuter blind: independent child, snapshot only (no builder notes),
   >=20 attacks, controls included; REAL survivor => fix ledger-style
   + regression, verdict capped WARN until re-refuted or named.
B7 CI+release: GitHub Actions builds Blood->wasm from source (pinned
   Blood 0.0.28 installer, sha-checked if installer allows), runs
   Blood tests + differential + CLI smoke; push main + prerelease tag
   v0.5.0-candidate with wasm asset ONLY after local verified + CI green
   on pushed head. Apache-2.0 LICENSE present, package license field.
B8 Honesty: STATUS/README plain: complete-vs-candidate-inventory,
   bounds named (0.52 organs absent, oracle-as-data, no per-program
   wasm emission, Blood pre-alpha), eye UNJUDGED, not production.

## Stop rules
Controls fail, held ACT runs, bind mismatch accepted, differential
mismatch unexplained, host grows semantics => STOP organ, FAIL kept.
Owner stop final. Push/release only inside this card's scope.
Singularity loop: after each organ, next prompt from UNKNOWN/diff list
inside this card; new scope/money/eye/npm = owner ruling.
