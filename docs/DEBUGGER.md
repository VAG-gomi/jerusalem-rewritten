# Debugger

Walk a program line by line: every executed line with its
result, under the same detention and proof law as a normal run.

```sh
jerusalem-rewritten debug examples/stdlib.jerusalem
node host/cli.mjs debug my-program.jerusalem
./jerusalem debug my-program.jerusalem   # native binary
```

Result: `{status, reason, output, outputText, proof, steps,
results}` where `steps` is `[{i, head, frame, result}]` — the
hash-chained trace without the hashes, a human can walk it.
`proof` is the trace head; it matches Jerusalem 0.52.0
`debugProgram` for the same program (differential-tested).

Demo tools (echo/add/upper/count, classified `compute`) are
registered by default, as in the oracle debugger and CLI.
Library form:

```js
import { debugProgram } from "jerusalem-rewritten";
const d = await debugProgram(text, { modules, tools, jepaWeights });
```

Passing `tools` replaces the demo registry; `demoTools: false`
registers none. JSON payload form:
`{"text": "...", "modules": {...}}` on stdin or a `.json` file.

Bounds: the debugger is a full run with a walkable trace, not a
breakpoint/step-into interactive debugger; a program that acts
through host tools acts for real (detention first — see
[ACT.md](ACT.md)).
