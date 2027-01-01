# CARD — Phase 2 strings/arrays ELF (v1.8.2)

Owner phases one by one; phase 1 massive cap done (v1.8.1
Latest). Phase 2: strings/arrays in ELF `build` route.

## Bar (fixed before build)
- ELF heap mirrors Wasm codegen layout: array tag 1
  (len/cap/elems at +24), string tag 2 (len/bytes at +16),
  4MiB bump heap in second RW PT_LOAD (BSS), heap
  exhaustion traps exit 3.
- Kind safety: shared codegen kind inference (`cg_infer`
  extracted from `compile_program`); mixed/unknown kind
  refuses `type:<what>_on_<kind>`, never pointer arithmetic.
  Same over-refusal bound as Wasm compile.
- Emission: string literals, slen/sget/scat/seq,
  letarr/push/setat/len/get; null+tag+bounds+capacity
  checks trap exit 3 like interpreter.
- Caps parity: string/scat 262,144; array cap 400,000.
- Differential vs interpreter: numeric/string/array cases,
  array-of-strings, array-of-arrays, string/array fn
  params+returns, stdlib array fns, OOB/capacity/heap traps,
  mixed-kind refusal. Existing ELF tests still pass.
- Blood + full Node suite; independent refuter
  (finder != judge, controls first); REALs ledger-fixed
  only in wrong section; FAIL kept, no PASS claimed unless
  fresh refuter passes bounded.
- Push excluding workflows/dist/native/blind/sealed/sync;
  CI Linux+Windows + Pages green before Latest; npm owner
  publish last. Phase 3 Windows ELF next, one by one.

## Bounds
ELF Linux x86-64 only; no proof chain/fuel on compiled
route; defined-before-use over-refusal; arity <= 6;
outside user/production/world UNKNOWN; eye UNJUDGED.
