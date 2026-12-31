# 6. Packages

Example packages greet and shopmath, imported like std modules. Packages define; they cannot act.

```text
ASL [creator: tutorial]
GOAL [packages]
HOLD [delete, spend, send]
IMPORT [greet]
IMPORT [shopmath]
PRINT [greet.double(21)]
PRINT [shopmath.with_tax(600, 5)]
VERIFY [greet.answer() == 42]
REPORT [ledger, proof]
```

Run it:

```sh
node host/cli.mjs program tutorials/06-packages.jerusalem
```

Expected: status `DONE`, outputText lines:

```text
42
630
```

Signed publish/install/registry policy is in ../docs/PACKAGES.md. Native binary is serial 5, not claimed here.

Next: [examples](../examples/README.md) and [language reference](../docs/LANGUAGE.md).
