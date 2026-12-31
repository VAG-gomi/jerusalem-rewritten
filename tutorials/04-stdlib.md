# 4. Standard library

IMPORT expands a std module. Imports may only define — a module that prints or acts is detained.

```text
ASL [creator: tutorial]
GOAL [stdlib]
HOLD [delete, spend, send]
IMPORT [math]
IMPORT [lists]
LIST [scores = 70, 85, 92, 60]
PRINT [math.gcd(48, 36)]
PRINT [lists.count_above(scores, 80)]
VERIFY [math.gcd(48, 36) == 12]
REPORT [ledger, proof]
```

Run it:

```sh
node host/cli.mjs program tutorials/04-stdlib.jerusalem
```

Expected: status `DONE`, outputText lines:

```text
12
2
```

math.gcd(48, 36) is 12; lists.count_above counts scores over 80. Full index: ../docs/STD_INDEX.md.

Next: [05-detention](05-detention.md).
