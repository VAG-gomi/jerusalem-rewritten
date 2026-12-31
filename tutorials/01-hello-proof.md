# 1. Hello, proof

The smallest honest program: declare source, goal and what is held; print; verify; report. The proof hash chains every executed line.

```text
ASL [creator: tutorial]
GOAL [say hello]
HOLD [delete, spend, send]
PRINT ["hello, proof"]
VERIFY [contains: proof]
REPORT [ledger, proof]
```

Run it:

```sh
node host/cli.mjs program tutorials/01-hello-proof.jerusalem
```

Expected: status `DONE`, outputText lines:

```text
hello, proof
```

Notice `proof` and `traceValid: true` in the JSON. Change the printed text and the proof changes — that is the point.

Next: [02-compute](02-compute.md).
