# CARD — singularity speed: Jerusalem as fast as Rust (2027-01-01)
Owner: "Keep singularity in one place making Jerusalem as
fast as rust" after fib(20): Rust run 1.83ms, Python 28.29ms,
Jerusalem eval 85.48ms (proof summary), program 851.94ms.
Diagnosis: startup is already Rust-class (version 1.39ms);
cost is proof SHA-256 per step (summary 82ms vs mode none
11.6ms) + AST interpreter. Compiled wasm run is already
0.082ms fib(21) in-process, but native binary cannot execute
wasm and Node startup dwarfs compute.
Plan (one place, cycles):
1. Native ELF x86-64 codegen in Blood (`build` command):
   numeric compute subset -> standalone executable, checked
   i64 traps, recursion cap 500, prints i64 result. Compile
   once, run like Rust binary. Refuse strings/arrays/etc
   honestly (elf_unsupported), interpreter/wasm routes remain.
2. Interpreter mode-none: do not build trace summaries that
   are discarded.
3. Measure same fib(20) fresh-process: Rust run, Jerusalem
   ELF run, Jerusalem build time, eval summary/none, Python.
   Claim only measured route parity, bounds named: ELF is
   Linux x86-64 only, numeric subset, no proof chain/fuel,
   trap = exit 3 "trap", defined-before-use over-refusal.
Bar: controls, differential ELF vs eval on numeric cases,
full Blood+Node suite, independent refuter, push, CI both
legs green, Latest only if green, npm owner publish last.
Outside/production/world UNKNOWN; eye UNJUDGED.
