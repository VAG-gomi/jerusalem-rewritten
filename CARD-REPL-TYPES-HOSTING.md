# Council card — REPL, types, registry hosting (2026-12-31)

Owner yes (execution authorized): REPL, types, registry hosting,
differential, blind, push, CI, Latest if pass; npm publish last
(owner 2FA account step, prepared + cleanroom-checked here, never
done here). Baseline v1.6.0, Blood 78/78, node 233/233.
Named gaps being closed: oracle 0.52.0 `createRepl`
(tools.mjs) and `checkTypes` (types.mjs) absent here; registry
server exists library-only (host/next.mjs) with no serve command
and no hosting guide; browser playground needs a static host;
no TypeScript declarations for the library API.

## Build (ledger rule: oracle 0.52.0 semantics preserved)
- REPL: Blood `repl-feed` decision (buffer state round-trips as
  plain data; REPORT-head trigger exact oracle regex semantics —
  REPORTX/REPORTING accumulate, never submit; caps lines/bytes
  fail-closed, named). Host `createRepl()` {feed, reset} runs the
  submitted program with demo tools (oracle shape: {waiting:true}
  or the full run result). CLI/native `repl`: stdin lines in,
  one JSON object per line out (waiting or result), exit honesty
  from the last submitted result.
- Types: Blood `types` command {text} -> oracle checkTypes shape
  {ok, types, elem, shapes, interfaces, errors} (parse-error
  branch {ok:false, types:{}, errors:[msg]} exact). Bounded
  checker only: literal/var inference, arithmetic on non-numbers,
  type-changing reassignment, list<elem>, RECORD fixed shape,
  INTERFACE/extends conformance, FN-scoped locals; unknown stays
  unknown. Host `checkTypes(text)`, CLI/native `types <file>`
  (exit 1 when errors). Plus host/host.d.ts declarations +
  package.json "types" so TS consumers get the API surface.
- Registry hosting: CLI `registry-serve <dir> [port]` serves the
  existing GET-only signed-package registry (containment +
  complete-entry law unchanged; fetch/install re-verify, server
  never trusted). CLI `serve [port]` static-hosts the browser
  playground (browser/ + dist/jerusalem.wasm only, path
  containment, no directory listing, no external resources).
  docs/HOSTING.md: local serve, registry hosting, GitHub Pages
  (owner/browser enable step named — App cannot write
  .github/workflows), security bounds. Hosting servers are
  Node-host surface (named serial-5 bound); native binary gets
  repl + types, not HTTP servers.
- Version 1.7.0 synced; docs REPL/TYPES/HOSTING/COMPATIBILITY/
  CLI/README/STATUS/CHANGELOG/RELEASE-NOTES. npm tarball
  prepared + cleanroom-checked only; registry publish owner-last.

## Bars (frozen before code)
B1 Differential vs 0.52.0 oracle (live import in test harness,
   recorded vectors in repo test): REPL feed sequences exact
   (waiting flags + submitted result status/reason/output/proof);
   checkTypes exact {ok,types,elem,shapes,interfaces,errors} on
   annotation/list/record/interface/FN-scope/arithmetic cases;
   registry server HTTP exact vs oracle server on same fixture
   (packages list, manifest/source bytes, 404, 405, symlink
   escape refused); static serve containment (traversal 404,
   wasm content-type, no listing).
B2 Controls: known-bad (REPORTX never submits; string arithmetic
   flagged; type change flagged; registry traversal/symlink
   refused; serve ../ refused) caught; known-good (clean program
   types ok; REPL DONE; registry GET 200; playground GET 200)
   clear. Control failure => UNKNOWN.
B3 Full suite Blood + node green; native differential for
   repl/types byte-equal vs Node CLI on transcript cases.
B4 Blind refuter (finder != judge, fresh child, snapshot copy):
   attacks REPL trigger/caps, types checker, registry/serve
   containment + detention bypass via REPL; REAL survivors
   ledger-fixed + regressions, fresh round until PASS BOUNDED
   or cap; FAIL rounds kept in STATUS.
B5 Push snapshot (sealed/blind excluded, staged list shown);
   CI green claimed only from actual run; Latest only if CI
   pass. npm publish NOT done here (owner-last).
Bounds named: REPL buffer caps (oracle uncapped — fail-closed
divergence named); types checker bounded (no runtime classes/
full inference, unknown stays unknown); hosting servers
Node-only, localhost-default bind, no TLS/auth (reverse proxy is
the operator's); Pages enable + npm publish owner steps;
outside user/production/world language UNKNOWN, not claimed.
Bound named (blind R1 REAL-1, ledger): names (variables, interfaces,
fields) matching JS Object.prototype members (`hasOwnProperty`, `toString`,
`__proto__`, `constructor`, ...) — the oracle checker's plain
`{}` maps inherit prototype entries, so it flags e.g.
`SET [hasOwnProperty = "s"]` as a type change from a native
function. The Blood checker uses clean maps and does not
replicate prototype pollution; those names are also mostly
invalid expression identifiers (CamelCase rejected by the
grammar). Divergence is named here, not hidden.
Stop: a detained ACT executes via REPL, types ok:true on a
known-bad control, registry/serve serves a file outside its
root, or hosting page loads external code => STOP, FAIL kept.
Owner stop final.
