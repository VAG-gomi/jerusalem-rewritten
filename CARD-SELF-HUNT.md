# CARD — self-hunt v1.7.3 (2027-01-01)
Owner: find bugs in Jerusalem new version by Jerusalem,
fixing one by one.
Method: controls first (10/10 bad, 0/10 good), then hunt
own shipped code (host/, browser/, tools/, blood/) with
Jerusalem hunt itself. Judge each finding: REAL fix code,
false-confirmed fix detector section only, risky-shape
named not counted as bug.
Self-hunt v1.7.2 result: blood/ 0 confirmed (nested-loop
risky only). Shipped JS confirmed flags, judged one by one:
1. empty-catch-swallow confirmed in cli/host/next/tools —
   all intentional probe/cleanup/fallback catches; without
   a spec saying errors must surface, context is unproven.
   Detector bug: confirm only under must-surface spec,
   else risky-shape; intentional spec clears (existing).
2. div-by-const-zero in lsp/bench — regex flag /i and
   for-loop let i=0;i++ and code inside string literals.
   Detector bug: const-prop on string-blanked code,
   for-loop/increment/reassign clears, denominator word
   boundary, regex-flag occurrence skipped.
3. eval-sink risky in host/next — setTimeout(callback)
   blanket-renamed to eval(. Detector bug: setTimeout
   flagged only for string/dynamic-string argument;
   callback/arrow/function argument clears.
Bar: regressions red first; controls still pass; full
suite; fresh refuter finder!=judge; push CI both legs
green; Latest v1.7.3 only if green; npm owner publish.
Bounds: outside/production/world UNKNOWN; eye UNJUDGED.
