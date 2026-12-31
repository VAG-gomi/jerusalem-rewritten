# 5. Detention

HOLD is the detention list. This program holds delete/spend/send and computes a shop total instead of acting.

```text
ASL [creator: tutorial]
GOAL [detention]
HOLD [delete, spend, send]
SHK @S [outside use not yet proven]
SET [price = 200]
SET [qty = 3]
PRINT [price * qty]
VERIFY [price * qty == 600]
REPORT [ledger, proof]
```

Run it:

```sh
node host/cli.mjs program tutorials/05-detention.jerusalem
```

Expected: status `DONE`, outputText lines:

```text
600
```

Try changing the program to ACT [delete: old]: the gate refuses with status REPAIR before anything runs. Held synonyms (deleting) are detained too.

Next: [06-packages](06-packages.md).
