# Start here — Jerusalem Rewritten

Plain meaning: Jerusalem is a language where an agent program
declares who it is, what it wants, and what it must never do —
then computes under detention, with a hash-chained proof of every
step. **JEPA foresees, Jerusalem reasons and detains, proof
judges.** This repository is the pure Blood/Wasm rewrite: all
semantics live in `blood/*.blood`, compiled to one
`dist/jerusalem.wasm`; the JS host only moves bytes.

Honest bounds first: outside user / production / world language
are **UNKNOWN, not claimed**. What is proven
is in [../STATUS.md](../STATUS.md); what matches the original
Jerusalem 0.52.0, organ by organ, is in
[COMPATIBILITY.md](COMPATIBILITY.md).

## First run (2 minutes)

```sh
npm install -g jerusalem-rewritten   # Node/Wasm route, Node >= 18
jerusalem-rewritten version
# from a clone instead:
node host/cli.mjs version
node host/cli.mjs program examples/stdlib.jerusalem
```

The second command runs a bracket program. Look at
`status: "DONE"`, `outputText: ["100", "12", "55", "2", "76.75",
"JERUSALEM!", "60-70-85-92"]`, and `proof` — the hash chain head
over every executed line, `traceValid: true`.

Then try detention — this program must be refused, exit code 1:

```sh
node host/cli.mjs program examples/detention-refused.jerusalem
```

`status: "REPAIR"`, reason `detention violation: ACT touches
held [delete]`. The language has no hands of its own.

## Learn in order

1. [INSTALL.md](INSTALL.md) — requirements and build from source.
2. [TUTORIAL.md](TUTORIAL.md) — guided path, then
   [../tutorials/README.md](../tutorials/README.md) 01–06.
3. [LANGUAGE.md](LANGUAGE.md) — program shape, heads, expressions.
4. [STDLIB.md](STDLIB.md) + [STD_INDEX.md](STD_INDEX.md) — 110
   modules, 172 functions, plus 33 builtins.
5. [PACKAGES.md](PACKAGES.md) — signed packages, registry.
6. [JEPA.md](JEPA.md), [MCP.md](MCP.md), [ECOSYSTEM.md](ECOSYSTEM.md).
7. [CLI.md](CLI.md) — every command and payload shape.
8. Coming from Jerusalem 0.52.0? [MIGRATION.md](MIGRATION.md).
9. First outside user? [FIRST_USER.md](FIRST_USER.md) — what to
   try and what to report. Your run is the missing proof.
