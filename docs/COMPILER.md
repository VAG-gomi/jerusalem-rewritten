# Compiler — per-program Wasm codegen (v1.5.0)

Jerusalem Rewritten compiles a compute program to a real
`.wasm` module, emitted directly as bytes by the Blood engine
(`blood/codegen.blood`) — no clang, no C detour, no JS
semantics. This closes the one named non-carried surface from
the pure Blood/Wasm build: candidate `compileToWasm`.

```sh
echo '{"source":"return 6*7;"}' | jerusalem-rewritten compile
echo '{"source":"return std_gcd(-48,36);","stdlib":true}' \
  | jerusalem-rewritten compile
./jerusalem compile payload.json   # native binary compiles too
```

Result: `{ok, bind, byteLength, sha256, magic, imports: [],
exports: ["memory", "run"], wasmBase64}` — or
`{ok: false, error}` with a candidate-shaped refusal
(`type:X_on_Y`, `unbound:`, `arity:`, `unknown_fn:`,
`reserved_*`, `array_cap_out_of_range:`, `str_capacity:`,
`num_out_of_i64:`), exit 1. `bind` is the same bind token the
law gate checks, so a law authorizing a program authorizes
exactly the program that was compiled.

Library (Node route):

```js
import { compile, compileRun } from "jerusalem-rewritten";
const c = await compile("return 6*7;");       // bytes + sha256
const r = await compileRun("return 6*7;");    // {ran, value: 42}
```

`compileRun` is a host execution adapter: Blood compiles, the
host only instantiates the emitted bytes (a runtime primitive,
like Ed25519 in the host) and calls `run() -> i64`. Exact i64
results travel as `valueStr`; unsafe magnitudes never round.

## Emitted module

- Exports `memory` and `run`; **no imports** — compiled code
  cannot reach host tools, files or network by construction.
- Checked i64 arithmetic: overflow, division by zero and
  `MIN / -1` trap, exactly as the interpreter refuses.
- Sound flow-insensitive kind inference: a variable/parameter/
  return/array-element whose kind is mixed or unprovable is a
  compile refusal (over-refusal), never pointer arithmetic.
  The interpreter still runs such programs.
- Tagged fixed-capacity arrays and UTF-8 byte strings in a
  4 MiB bump heap (64 pages, no GC); capacity, bounds, tag and
  heap exhaustion trap. Defined-flag traps for
  branch-declared variables used before their `let` executes.
- Only functions reachable from main are compiled, so unused
  stdlib functions never refuse a program.

## Speed (measured, exact first; shared VM medians)

`node bench/bench-pure.mjs`, 2026-12-31:

| Task | Proof interpreter in Wasm | Compiled run | Compile time |
|---|---|---|---|
| T1 arith 200k | 1471 ms | 0.838 ms | 0.325 ms |
| T3 array 20k | 290 ms | 0.122 ms | 0.681 ms |
| T4 fib(21) | 235 ms | 0.082 ms | 0.292 ms |

Compiled modules are byte-identical to the candidate
`compileToWasm` output on the differential suite (320 seeded
programs, value-exact vs interpreter and candidate).
One named divergence: pure string/array element programs
bound through `get()` (e.g. `push(a,"x"); let s=a[0];
return slen(s);`) compile here but are refused by the
candidate (its element kind starts at `num` and poisons the
bound variable to `mixed`) — strictly less refusal, values
exact vs the interpreter, mixed elements still refuse.

## Bounds (named, not hidden)

- **No proof chain in compiled modules.** Compilation is
  translation only; it makes no detention or proof claim.
  `eval`/`run` remain the proof-carrying, law-bound paths.
  Compile a program only after the gate you trust has judged
  it (the `bind` token ties the module to that exact program).
- **No fuel cap in compiled execution.** A compiled infinite
  loop runs until the host stops it; the interpreter's fuel
  and recursion caps do not apply. Recursion depth is the
  host Wasm stack bound.
- Mixed-kind programs are refused (over-refusal bound above).
- Heap is fixed 4 MiB; the interpreter heap is unbounded, so
  heap-exhaustion traps exist only on the compiled route.
- The native binary compiles (bytes out, byte-equal to the
  Node route) but does not embed a Wasm runtime for compiled
  modules; execute them with any Wasm runtime or `compileRun`.
- Compile time includes parse + bind + SHA-256 + base64 of
  the module. Small programs compile in <1ms; a 24,000-
  statement program (1.4MB module) measured ~1.4s on the
  Node/Wasm route, ~0.34s native; a scat-heavy 16,000-
  statement program (6.2MB module) ~2.1s Node, ~0.32s
  native (shared VM, 2026-12-31).
- Parser depth cap 200 (blocks, expression chains, unary
  chains): deeper unary chains refuse `syntax:too_deep`;
  the candidate accepts them (named divergence).
- Crafted identifier hash flooding can slow compilation
  (fixed hash, avalanche finalizer; measured seconds at
  source cap with offline-crafted names, byte-equal output).
- Browser/playground is last/later, not in this build.
  Outside user / production / world language: UNKNOWN.

## Native ELF route (v1.8.0)
`build` payload {source, stdlib} -> {ok, format:
"elf-x86_64-linux", bind, byteLength, sha256, elfBase64}.
Numeric + strings/arrays (phase 2): tagged heap objects
(array tag 1, string tag 2) on a 4MiB bump heap in a
second RW segment; mixed/unknown kind refuses
`type:<what>_on_<kind>` via shared `cg_infer`. Checked i64 traps exit 3 with
"trap" on stderr; recursion cap 500; arity <= 6;
defined-before-use over-refusal; v1.8.1 phase 1 massive cap: build route source cap 4MiB, parser nodes 500k, code cap 16MiB (eval/compile keep oracle caps). No proof
chain/fuel — same compiled-route bounds as wasm. Decode
elfBase64, chmod +x, run: prints i64 result + newline.
Measured fib(20): ELF run 0.58ms, Rust run 1.51ms,
build 1.78ms (fresh process, 25 runs, shared VM).

## Windows PE route (v1.8.3 phase 3)
`build` payload {source, stdlib, target:"windows"} ->
{ok, format:"pe-x86_64-windows", target, bind, byteLength,
sha256, peBase64}; host `buildPe` / `buildNative`.
PE32+ x86-64 .exe emitted directly in Blood: same codegen,
kind inference, tagged 4MiB heap (.bss RVA 0x1100000), caps
and trap semantics as ELF; only the entry/print/exit boundary
is kernel32 GetStdHandle/WriteFile/ExitProcess (shadow space,
16-byte alignment; trap writes "trap" to stderr, exit 3).
Fixed image base 0x400000, no relocations — if that base is
occupied the loader cannot place it (named bound). Decode
peBase64 to a .exe and run on Windows: prints i64 result +
newline. Emitted-.exe execution is proven on the Windows CI
leg (test/pe.test.mjs runs there); structure is asserted on
every OS.
