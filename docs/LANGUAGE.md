# Language

A Jerusalem program is lines of `HEAD [frame]`. The gate runs
before execution; a program that fails the gate is `REPAIR`,
never partially run.

```text
ASL [creator: tutorial]
GOAL [compute]
HOLD [delete, spend, send]
FN [fib n]
WHEN [n < 2]
RETURN [n]
END
RETURN [fib(n - 1) + fib(n - 2)]
END
PRINT [fib(15)]
VERIFY [fib(15) == 610]
REPORT [ledger, proof]
```

Run it: `node host/cli.mjs program tutorials/02-compute.jerusalem`
— status DONE, outputText `["55", "610"]` (that file also sums
1..10), proof hash chain over every executed line.

## Required shape

- `ASL [source: ...]` first. Source is one of creator / system /
  agent / external. External source cannot command ACT/DELEGATE.
- `GOAL [...]` required, once.
- `HOLD [word, ...]` detention list. Must come before any
  ACT/DELEGATE/PREDICT. Held words match by stem and synonym
  class: holding `delete` also detains `deleting`.
- `REPORT [ledger, proof]` last (or `STOP` last).
- `VERIFY [...]` must follow every ACT/DELEGATE.

## Heads

Agent: ASL, GOAL, PLAN, HOLD, ACT, DELEGATE, ASK, LINK,
REMEMBER, VERIFY, REPORT, STOP, and the doubt family
(SHK/TNQ with depth `@N/@K/@S/@J`, JSD, LSN, ATH, BSM, MRK, HRB,
ILT, BRZ, HDD, BAD, NZR).
JEPA: CONTEXT, TARGET, PREDICT, ROLLOUT, ENERGY, COST — order
is enforced (CONTEXT before TARGET before PREDICT). In the pure
engine these fail as oracle-without-jepa; use the `jepa` command
(see [JEPA.md](JEPA.md)).
Programming: SET, WHEN/ELSE/END, LOOP (`[i from a to b]` or
`[while expr]`), FN/RETURN, PRINT, LIST, PUSH, SETAT, RECORD,
SETF, MODULE, IMPORT, INTERFACE.

## Execution semantics

- Values: number (f64), string, boolean, null, list, record,
  function. Expressions: arithmetic, comparison (no chaining),
  `&&`/`||` short-circuit to boolean, string `+` concatenation,
  field access `user.level`, calls `math.gcd(48, 36)`.
  Division/modulo by zero fail. Unknown variable fails. Arity
  is exact everywhere.
- `SET` writes the current frame; FN closures capture their
  defining environment. Builtins are initial bindings — a user
  FN/SET of the same name shadows the builtin.
- `MODULE [name]` … `END` binds a record of its FN definitions.
  `IMPORT [name]` expands a std/package module; imports are
  declaration-only — an import that prints or acts is detained.
  Import cycles are refused.
- `ACT [tool: args]` / `DELEGATE [name: args]` — only
  host-registered, capability-classified tools run, and only
  after Blood detention passes (held name, unregistered,
  unclassified, held capability all refused before host code).
  Demo tools echo/add/upper/count run in the engine. The
  language itself has no hands. See [ACT.md](ACT.md).
- `CONTEXT` / `TARGET` / `COST` / `PREDICT` / `ROLLOUT` /
  `ENERGY` — JEPA verbs in program when weights are injected
  (`jepaWeights`); without weights they fail closed. See
  [JEPA.md](JEPA.md).
- `VERIFY [expr]`, `VERIFY [last == x]`, `VERIFY [contains: x]`.
  Failure is status FAIL with reason, never a warning.
- Caps fail closed: step cap (default 1,000,000), call-depth
  cap 400 (original 50000 — Wasm stack bound, named),
  program/module size caps.
- Every executed line appends to the hash-chained trace:
  `sha256(prev|i|head|frame|result)`. The result JSON carries
  `status`, `reason`, `output`, `outputText`, `memory`, `vars`,
  `proof`, `trace`, `steps`, `traceValid`. Proof hashes match
  Jerusalem 0.52.0 for the same program (differential-tested).

## Compute syntax (second surface)

`eval`/`run` commands take a checked-i64 compute program
(`fn fib(n) { ... } return fib(15);`) with law binding and
proof — see [CLI.md](CLI.md). The bracket language above is the
agent/programming surface; the compute surface is the
proof-carrying interpreter organ. They are different grammars
for different jobs, both in Blood/Wasm.
