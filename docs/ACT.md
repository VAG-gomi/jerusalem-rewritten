# Host tools for ACT / DELEGATE

The language has no hands of its own. `ACT [tool: args]` runs
only a tool the host registered, only after detention passes.
Detention is decided in Blood, in oracle order:

1. tool form `[name: args]`;
2. held tool name (stem/synonym match against HOLD) refused;
3. unregistered tool/delegate refused;
4. no canonical capability classification refused — canonical
   capabilities are `compute read write delete spend send
   delegate reveal`, declared non-empty;
5. held capability refused.

Only then may host code execute. A detained, unregistered or
unclassified tool never reaches the host function.

## Demo tools (in Blood)

`echo`, `add`, `upper`, `count` — classified `compute`, run
inside the engine. Registered by the CLI/native `program` and
`debug` file routes and by `debugProgram`; a bare JSON
`program` payload registers none unless `"demoTools": true`.

## Custom host tools (Node library)

```js
import { runProgram, classifyTool, fileTools, clockTools }
  from "jerusalem-rewritten";

const greet = classifyTool((args, { memory, held }) =>
  `hello ${args[0]}`, ["compute"]);
const r = await runProgram(text, {
  modules, tools: { greet, ...fileTools("./sandbox") },
  delegates: {}, timeoutMs: 5000,
});
```

Protocol: the host sends a manifest `{name: capabilities}`;
Blood validates detention, then returns `NEED_TOOL`
`{index, kind, name, args, memory, held}`; the host executes
the function once (timeout race, oracle signature), supplies
the JSON result, and Blood replays deterministically to the
next call. Final trace/proof/results match the oracle runtime.

`fileTools(dir)` — readfile/writefile/listfiles, paths cannot
escape `dir`, symlink components below the root refused.
`clockTools(now?)` — today/nowms. Both are host adapters;
capability detention (`read`/`write`) is Blood's.

## Bounds (named)

- At most 128 host tool calls per run (replay is
  O(calls × program), and injected JEPA weights re-parse per
  replay); demo tools are not capped beyond the step cap.
  Tool manifest cap 256 entries per registry, fail-closed
  (capabilities array per entry is payload-bounded, linear).
- Tool results must be JSON values (`undefined`/`NaN`/
  `Infinity` become null, `-0` becomes 0; BigInt/circular/
  function results fail the run).
- Tool args are literal comma-split strings, as in the oracle.
- Native binary: demo tools only (no host JS); custom tools
  are the Node library route. Browser playground: demo only.
- A tool that throws fails the run with its message; a tool
  over `timeoutMs` fails with `tool timeout <ms>ms`.
