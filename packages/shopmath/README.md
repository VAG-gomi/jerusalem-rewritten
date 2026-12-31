# shopmath (example package)

Defines, never acts:

- `shopmath.line_total(price, qty)` → `price * qty`
- `shopmath.with_tax(amount, percent)` → amount plus percent tax

```text
IMPORT [shopmath]
PRINT [shopmath.line_total(200, 3)]
PRINT [shopmath.with_tax(600, 5)]
```

Output: `600`, `630`. Manifest: `jerusalem.json`. Adapted from
Jerusalem 0.52.0 under MIT (see ../../NOTICE). Signed package
policy: [../../docs/PACKAGES.md](../../docs/PACKAGES.md).
