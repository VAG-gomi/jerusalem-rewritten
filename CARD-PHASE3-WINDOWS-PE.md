# CARD — Phase 3 Windows PE (v1.8.3)

Owner phases one by one: 1 massive cap (done v1.8.1),
2 strings/arrays ELF (done v1.8.2), 3 Windows PE (this),
4 stranger/production (next, external proof).

## Scope
- `build` route target selection: `{target:"linux"}` default
  (ELF, unchanged bytes) / `{target:"windows"}` PE32+ x86-64
  `.exe` emitted directly in Blood. Malformed target refuses.
- Same codegen/inference/heap/caps/trap semantics as ELF:
  internal calling convention unchanged; only entry/print/exit
  boundary differs (kernel32 GetStdHandle/WriteFile/ExitProcess,
  Windows x64 shadow space + 16-byte stack alignment, trap
  writes "trap\n" to stderr, exit 3; result decimal+newline
  to stdout, exit 0).
- Host `buildPe` + `buildNative(source,{target})`; CLI/native
  `build` payload target parity (same Blood build_cmd).
- Differential: PE structure asserted on any OS (MZ/PE32+,
  sections, import dir/IAT, heap BSS, entry); emitted .exe
  executed on Windows CI leg (node suite runs there) vs
  interpreter: numeric, fib, strings/arrays, trap exit 3.
  No Wine locally — Windows execution proof is CI, named.
- Independent refuter (finder != judge, controls first);
  REAL ledger-fixed + regressions; no PASS claimed unless earned.
- Version 1.8.3, push excluding workflows/dist/native/blind/
  sealed/sync records; CI both legs + Pages green; Latest only
  if green; npm owner-last.

## Bounds
PE x86-64 only, fixed low image base 0x400000 (no relocations:
loader must place at base; occupied base = load failure,
named), heap BSS RVA 0x1100000, no proof/fuel compiled route,
defined-before-use over-refusal, arity<=6, code<=16MiB,
outside/production/world UNKNOWN, eye UNJUDGED.
