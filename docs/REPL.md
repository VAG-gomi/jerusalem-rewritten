# REPL

Interactive session (oracle `createRepl`): lines accumulate
until a real `REPORT` head line submits the program. Only a
real REPORT head submits — `REPORTX`/`REPORTING` accumulate
like any other line, never a trigger that discards the buffer.
The submit decision is Blood's (`repl-feed`); demo tools
(echo/add/upper/count) are registered, detained by HOLD law
exactly as in a program run.

```sh
jerusalem-rewritten repl
ASL [creator: demo]
GOAL [greet]
HOLD [delete, spend, send]
ACT [echo: fate locked]
VERIFY [contains: fate]
REPORT [ledger, proof]
```

Each input line prints one JSON object: `{"waiting":true}`
while accumulating, then the full run result (status, output,
proof, trace) on submit. Exit code follows the last submitted
result (FAIL/REPAIR/WAITING/STOPPED exit 1). The native binary
carries the same `repl` command with byte-equal transcripts.

Library:

```js
import { createRepl } from "jerusalem-rewritten";
const repl = createRepl();
await repl.feed("ASL [creator: demo]"); // { waiting: true }
// ... feed lines; the REPORT line returns the run result
repl.reset(); // discard the accumulated buffer
```

Bound named: buffer caps fail-closed (10000 lines / 4 MiB;
oracle buffer is uncapped) — a cap refusal returns
`{ok:false, error:"repl buffer cap exceeded"}` and resets.
