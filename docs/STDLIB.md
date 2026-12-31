# Standard library

Two layers, both differential-tested against Jerusalem 0.52.0:

## Builtins (33)

Always available, exact arity, shadowable by user definitions:

- lists: `get len sum reverse sort avg maxlist minlist join`
- records: `getf`
- math: `abs min max sqrt floor ceil round pow`
- text: `upper lower trim tlen contains starts ends split
  substr indexof charat chr codeat`
- json: `tojson fromjson`

Numeric builtins coerce with JS `Number()` semantics; string
builtins accept scalars only (a list/record/function never
stringifies to host source). Bounds named: `upper`/`lower` fold
ASCII (original folds Unicode); text index builtins
(`tlen indexof charat substr codeat chr`) are codepoint-
consistent (original JS counts UTF-16 units for astral text;
`chr` out of range fails closed, never wraps); `fromjson` is
bounded JSON (unsafe integers refused; original accepts).

## Modules (110 modules, 172 functions)

Written in Jerusalem itself, in `std/`, imported by name:

```text
IMPORT [math]
IMPORT [lists]
IMPORT [text]
LIST [scores = 70, 85, 92, 60]
PRINT [math.clamp(120, 0, 100)]
PRINT [math.gcd(48, 36)]
PRINT [lists.range_sum(10)]
PRINT [lists.count_above(scores, 80)]
PRINT [avg(scores)]
PRINT [text.shout("jerusalem")]
PRINT [join(sort(scores), "-")]
```

That is `examples/stdlib.jerusalem`; outputText is
`["100", "12", "55", "2", "76.75", "JERUSALEM!", "60-70-85-92"]`
and its proof hash equals the original runtime's.

Full list: [STD_INDEX.md](STD_INDEX.md). Every function is
called in the differential suite against recorded 0.52.0 oracle
vectors (status, reason, output, memory, proof, steps exact).
Oracle quirks are preserved, not silently fixed — for example
`max2.bigger(a, b)` returns `b`, `min2.smaller(a, b)` returns
`a`, and `same.a(b)` fails `unknown variable a` in both
runtimes. Parity first; fixing those is a separate ruling.

The compute surface also carries 11 core `std_*` functions
(`std_min/max/abs/sign/clamp/gcd/powi/sum/countpos/maxarr/
contains`) for `eval` with `"stdlib": true` — see
[CLI.md](CLI.md). That is a different, smaller layer for the
checked-i64 interpreter, not a replacement for `std/`.
