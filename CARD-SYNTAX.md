# Council card — syntax surface organ (2026-12-30)
Owner order: fresh independent re-refute of 0.2 candidate first, then
syntax surface organ if pass/warn bounded. Re-refute: finder 79
attempts = 22 REAL (5 roots) + 34 EDGE + 3 THEORETICAL + 20 held,
controls PASS; 5 REAL roots ledger-fixed + regressions (43/43,
bench preserved). Verdict WARN bounded (fix round builder-verified,
owner eye UNJUDGED) — syntax organ proceeds inside that bound.
No push/publish/licence; not production, not world language.

## Plain meaning
Humans write source text; parser produces the SAME AST the
interpreter/Wasm already execute. No new semantics, no eval, no host
access. Law+bind bridge unchanged: bind token is over the parsed
AST, so whitespace/comments never change authorization, and any
meaning change changes the token.

## Grammar (bounded slice)
program  := (fnDef | stmt)*        top-level stmts = main
fnDef    := fn name(params) { stmts }
stmt     := let x = expr; | array a(cap); | x = expr;
          | a[expr] = expr; | push(a, expr);
          | while (expr) { stmts } | if (expr) { stmts } [else { stmts }]
          | return expr; | expr;
expr     := || && == != < <= > >= + - * / % (precedence, left-assoc)
          | unary - ! | a[expr] index | f(args) call
          | integer (exact, BigInt beyond safe range) | "string"
          | true | false | name | (expr)
builtins := len(a) slen(e) sget(e,i) scat(a,b) seq(a,b) trap("why")
comments := // to end of line
String escapes: \" \\ \n \r \t \uXXXX (paired surrogates only).

## Bars (fixed before code)
S1 Same AST: source programs == hand-built AST programs (bind token
   equal), whitespace/comment changes keep token, meaning changes it.
S2 Differential: >=30 seeded source programs interp == wasm exact,
   incl. T1/T3/T4 written in syntax with known answers.
S3 Refusals: >=12 syntax errors refused with line:col (unterminated
   string/block, bad token, missing ;/)/}, duplicate fn, reserved
   __name, keyword as name, lone surrogate escape, oversize/deep).
S4 Controls: known-good source runs guarded under law+bind;
   known-bad (held ACT, bind mismatch, syntax error) never runs.
S5 Bounds: source <=256KiB, nesting depth <=200, nodes <=100000;
   no eval/Function/host identifiers; eager &&/|| inherited bound.
S6 Benchmark: parse time for T1/T3/T4 sources reported; wasm
   medians preserved same order; correctness exact first.
Stop: parser accepts what AST routes diverge on, or bind token
changes under whitespace, or guarded bad source runs => FAIL kept.
Version becomes 0.3.0 candidate (new organ), owner eye UNJUDGED.
