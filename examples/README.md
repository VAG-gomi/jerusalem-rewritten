# Examples

Every bracket program here runs and is differential-tested
against Jerusalem 0.52.0 (status, output, memory, proof hash
exact). The compute-surface payloads at the end run via `eval`
and are executed by the suite with exact values:

```sh
node host/cli.mjs program examples/program.jerusalem
node host/cli.mjs program examples/stdlib.jerusalem
node host/cli.mjs program examples/data.jerusalem
node host/cli.mjs program examples/packages.jerusalem
node host/cli.mjs program examples/detention-refused.jerusalem
```

- `program.jerusalem` — sum + fib, verified in-program.
  Output: `sum and fib correct`, `55`, `610`.
- `stdlib.jerusalem` — math/lists/text imports + builtins.
  Output: `100`, `12`, `55`, `2`, `76.75`, `JERUSALEM!`,
  `60-70-85-92`.
- `data.jerusalem` — lists, records, mutation, tojson.
  Output: `4`, `312`, `60-75-85-92`, `10`,
  `{"name":"shariya","level":10}`.
- `packages.jerusalem` — greet + shopmath imports.
  Output: `42`, `42`, `600`, `630`.
- `detention-refused.jerusalem` — held ACT; status REPAIR,
  exit code 1. Refusal is the demonstration.
- `cookbook/` — countdown-sum (`5050`), grade-report (`76.75`,
  `2`, `60-70-85-92`), shop-total (`567`), text-shout
  (`JERUSALEM!`).
- Compute surface (checked i64), exact commands:
  `node host/cli.mjs eval examples/fib.json` → value `610`
  (same source as `fib.jerusalem`, wrapped as an eval payload);
  `node host/cli.mjs eval examples/run.json` → value `7`.
  See [../docs/CLI.md](../docs/CLI.md).

New here? [../tutorials/README.md](../tutorials/README.md)
first.
