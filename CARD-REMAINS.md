# Council card — Jerusalem Wasm+Blood REMAINS, one by one (2026-12-30)
Owner order (via parent): do remains one by one; independent re-refute;
strings/JSON/stdlib; overflow binding; proof verifier; each organ
card+tests+controls+refuter; report live sections. Owner eye / repo /
licence / push = LATER gate (not this run). Translation fast noted —
preserve benchmark (T1/T3/T4 exact, wasm medians same order).

Baseline preserved before code: tests 14/14; bench T1 wasm 0.135ms,
T3 0.045ms, T4 0.061ms (medians, shared VM noisy); recorded 0.52
comparison bound unchanged (not same-day re-run).

## Organs, in order (each: card bar -> code -> tests -> controls -> refuter)
R1 Independent re-refute of v0.1 snapshot (finder child, read-only).
   Bar: >=12 new attacks, REAL/EDGE/THEORETICAL funnel, controls sanity.
   REALs found get ledger fix (only wrong section) + regression test,
   or stay named capping verdict. No hiding.
R2 Strings organ (src/strings.mjs + AST/interp/wasm bridge).
   UTF-8 bytes in linear memory (wasm) / JS string (interp), same AST:
   str literal, slen (bytes), sget (byte), scat (concat, capacity
   trap), seq (byte equality). Bar: differential interp==wasm on
   >=30 seeded cases incl. multibyte UTF-8, empty, concat chains;
   OOB byte index traps both routes; capacity overflow traps both.
R3 JSON organ (src/json.mjs).
   Parse + stringify with Jerusalem bounds: max depth, max input
   bytes, duplicate keys refused, numbers must be safe integers or
   finite (named), trailing garbage refused, control chars refused.
   Bar: round-trip >=30 seeded values; >=8 refusal cases; controls
   known-good JSON not refused. Bridge: json value -> AST-checkable
   summary (kind/count/hash) for proof, never unbounded summary.
R4 Stdlib organ (src/stdlib.mjs).
   Pure functions on same AST (min/max/abs/clamp/sign/gcd/pow-int/
   sum-array/count-if style as callable funcs injected, not magic):
   each is ordinary AST funcs so interp==wasm by construction, plus
   JS-side checked helpers (checkedDiv etc.). Bar: differential
   >=30 seeded cases per core set; div-by-zero/abs(MIN) named traps
   or documented bound; no host-effect stdlib (no fs/net/clock).
R5 Overflow + binding organ.
   Overflow: ONE semantics both routes — checked i64: +,-,* trap on
   overflow in wasm (pre-checks) and interp (BigInt check, replaces
   safe-integer-only refusal); div MIN/-1 trap; num literals beyond
   i64 refused at compile/interpret; return value exact via BigInt
   string when beyond safe range (no silent Number rounding).
   Binding: law-text<->AST binding — ACT frame must name a binding
   token `bind:<sha256-12 of canonical program>` matching the actual
   program, else bridge refuses (law cannot authorize a different
   program than the one bound). Held-word: identifier-aware match
   (secret_key / secretKey / SECRET-KEY evasion closed).
   Bar: overflow cases trap BOTH routes (controls: boundary values
   that fit still compute exact); binding mismatch refused, match
   runs; held evasions refused, innocent words (secretary) permitted.
R6 Proof verifier organ (src/verify.mjs, independent of ProofTrace).
   Recomputes hash chain from exported entries; refuses tampered
   hash/order/kind/summary, truncated chain vs claimed head, forged
   genesis, step gaps. ProofTrace full mode exports entries; summary
   mode verdict alone = UNVERIFIABLE (named, not PASS).
   Bar: genuine chain verifies; >=6 tamper classes refused; controls
   known-good chains of length 0/1/1000 verify.

## Global bars
G1 Benchmark preserved: T1/T3/T4 exact; wasm medians same order of
   magnitude as baseline (checked arithmetic may cost some; report
   honestly, no silent slowdown >10x on T1).
G2 Controls per organ: known-bad caught, known-good clear; control
   failure => organ verdict UNKNOWN, stop that organ.
G3 Refuter per organ: independent child attacks new organs after
   build (finder!=judge); REAL survivor named + verdict capped.
G4 Honesty: version 0.2.0 candidate; not production, not world
   language, owner eye UNJUDGED, licence UNLICENSED/private, no
   push/publish/upload. JEPA/MCP/packages/syntax surface NOT here.
Stop: any organ lets held ACT run, wasm!=interp on oracle, proof
verifier accepts tamper, or benchmark correctness breaks => STOP
that organ, FAIL kept. Owner stop final.
