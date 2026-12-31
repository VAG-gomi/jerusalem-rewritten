# 2. Compute

FN, WHEN, LOOP and recursion. fib(15) is computed, then verified inside the program itself.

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
SET [total = 0]
LOOP [i from 1 to 10]
SET [total = total + i]
END
PRINT [total]
PRINT [fib(15)]
VERIFY [total == 55]
REPORT [ledger, proof]
```

Run it:

```sh
node host/cli.mjs program tutorials/02-compute.jerusalem
```

Expected: status `DONE`, outputText lines:

```text
55
610
```

VERIFY is not a comment: if fib were wrong, status would be FAIL, not DONE.

Next: [03-data](03-data.md).
