# 3. Data

LIST, PUSH and RECORD, with builtins len/sum and field access.

```text
ASL [creator: tutorial]
GOAL [data]
HOLD [delete, spend, send]
LIST [scores = 70, 85, 92]
PUSH [scores, 60]
PRINT [len(scores)]
PRINT [sum(scores)]
RECORD [user = name: "shariya", level: 9]
PRINT [getf(user, "level")]
VERIFY [sum(scores) == 307]
REPORT [ledger, proof]
```

Run it:

```sh
node host/cli.mjs program tutorials/03-data.jerusalem
```

Expected: status `DONE`, outputText lines:

```text
4
307
9
```

Lists and records are values with identity: PUSH mutates the list other names see, same as the original runtime.

Next: [04-stdlib](04-stdlib.md).
