# Tutorial

Work through [../tutorials/README.md](../tutorials/README.md)
01–06 in order. Each tutorial is a runnable `.jerusalem` file
with a `.md` beside it showing the exact command and expected
output; the test suite executes every one and compares against
Jerusalem 0.52.0 oracle vectors, so the outputs below cannot
silently rot.

1. **Hello proof** — smallest program: ASL/GOAL/HOLD/PRINT/
   VERIFY/REPORT and the proof hash.
2. **Compute** — FN, WHEN, LOOP, recursion (fib).
3. **Data** — LIST, PUSH, RECORD, builtins.
4. **Stdlib** — IMPORT a std module, call `math.gcd`.
5. **Detention** — HOLD, doubt depth, why ACT is detained.
6. **Packages** — IMPORT example packages greet + shopmath.

After the tutorials, read [LANGUAGE.md](LANGUAGE.md) for the
full head list and [../examples/README.md](../examples/README.md)
for bigger programs. Every example runs with:

```sh
node host/cli.mjs program examples/<name>.jerusalem
```

Exit code is honest: DONE exits 0; FAIL/REPAIR (detention,
verify failure, runtime error) exits 1.
