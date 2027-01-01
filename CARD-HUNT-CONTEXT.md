# Card — hunt flag honesty v1.7.2 (2027-01-01)

Owner: "edit Jerusalem little that could tell" — after the 20k
test: 6% false positives were risky shapes flagged as bugs
(allowed mutation, local-only await, static innerHTML).
Flagging must tell: risky shape, context unproven — not a
confirmed bug — unless spec/dataflow/oracle proves it.

## Change (only hunt section)
- Every finding gains `confirmation`
  ("confirmed" | "risky-shape" | "hypothesis"), `basis`
  (oracle-execution | spec+dataflow | dataflow | structural |
  shape-only), and `message` in plain words:
  confirmed = "confirmed bug: ...";
  risky-shape = "risky shape, context unproven — not a
  confirmed bug: ...".
- Headline/verdict counts split confirmed vs risky-shape;
  risky-shape findings still count as findings (never hidden),
  but are never labelled confirmed.
- Spec/dataflow clearing (the 6% culprits):
  1. push-to-param: spec allows mutation/appends -> no finding;
     spec says pure/must-not-mutate -> confirmed (spec+dataflow);
     no spec -> risky-shape EDGE.
  2. stale-await: local-only await (result returned, no shared
     assignment) -> no finding; shared assignment after await
     with no checked guard -> confirmed; guard token present
     but never compared -> still confirmed (dataflow, not
     vocabulary); other await shapes -> risky-shape.
  3. innerHTML: static string-literal RHS (no input dataflow)
     -> no finding; input/identifier RHS -> confirmed;
     unknown expression RHS -> risky-shape EDGE.
- Same labelling for eval/document.write/sql-concat/
  weak-random/linear-scan/string-arithmetic/div-zero:
  confirmed only where dataflow/structural proof exists in
  the supplied text, else risky-shape.

## Bars (fixed before run)
- Controls still 10/10 bad, 0/10 good, CONTROLS_PASS_BOUNDED.
- New regressions: the 3 tricky-good shapes produce no
  confirmed finding (cleared or risky only, as carded);
  the 3 bad twins produce confirmed findings;
  unknown-context shapes produce risky-shape, not confirmed.
- Full node suite + Blood tests pass; native byte-equal hunt.
- Fresh test set (new seed, not the burned 20k set): report
  confirmed-TP / risky-TP / confirmed-FP / risky-FP labelled;
  no tuning after scoring, set burned.
- Push -> CI green Linux+Windows -> Latest v1.7.2 only if
  green -> npm publish owner 2FA last.
- Bounds: text dataflow heuristics are bounded (no full
  program analysis); outside/production/world UNKNOWN.
