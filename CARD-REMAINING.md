# Council card — remaining surfaces (2026-12-31)

Owner yes (execution authorized): debugger, differential, blind,
push, CI, Latest if pass; remaining host ACT + JEPA-in-program;
browser/playground last in this sequence; npm registry publish
owner-last (2FA account step, not done here). Baseline v1.5.0
main 3652087, Blood 75/75, node 225/225.
Named gaps being closed (docs/COMPATIBILITY.md): debugger absent;
host tools for ACT absent (ACT detains unregistered); JEPA verbs
inside program runs absent (fail closed); browser/playground last.

## Build (ledger rule: oracle 0.52.0 semantics preserved)
- Debugger: `debug` command {text, modules, ...} in Blood ->
  oracle debugProgram shape {status, output, proof,
  steps:[{i,head,frame,result}]}; demo tools on by default
  (oracle debugProgram), explicit tools manifest replaces them.
  Host `debugProgram(text, opts)` + CLI/native `debug <file>`.
- Host ACT/DELEGATE: detention decisions stay in Blood (held
  name, registered, canonical capabilities
  compute/read/write/delete/spend/send/delegate/reveal, held
  capability — oracle order and error text). Demo tools
  echo/add/upper/count classified compute run in Blood
  (oracle demoTools; CLI program route registers them, oracle
  CLI parity). Custom host tools: Blood validates detention
  first, then returns NEED_TOOL {index,kind,name,args,memory,
  held}; host executes the registered JS function once
  (timeout race, oracle signature fn(args,{memory,held})),
  supplies toolResults, Blood replays deterministically.
  A detained/unregistered/unclassified tool never reaches host.
  Cap 128 host calls (replay bound, named). results[] added to
  program result (oracle shape).
- JEPA in program: payload jepaWeights (weights-as-data from
  `jepa` create/train) injects the Blood JEPA organ into
  CONTEXT/TARGET/COST/PREDICT/ROLLOUT/ENERGY with oracle
  context-line accumulation, candidate form, results, trace
  toFixed(6), COST/ENERGY fail reasons. No weights -> exact
  oracle-without-jepa failure (unchanged).
- Browser/playground LAST: browser/index.html +
  browser/playground.mjs, static, no external resources, loads
  dist/jerusalem.wasm, run/debug/eval in page. Same protocol
  function node-tested against the built wasm.
- Version 1.6.0 synced; docs DEBUGGER/ACT/JEPA/COMPATIBILITY/
  CLI/README/STATUS/CHANGELOG/RELEASE-NOTES. npm tarball
  prepared + cleanroom-checked only; registry publish owner.

## Bars (frozen before code)
B1 Differential vs 0.52.0 oracle (live import in test harness,
   recorded vectors in repo test): debugger steps/status/output/
   proof exact; ACT demo + custom host tool + delegate +
   detention refusals (held name/capability, unregistered,
   unclassified, malformed) exact status/reason/trace/proof/
   results; JEPA verbs with injected weights exact
   status/reason/trace/proof/results (energy float tol 1e-9
   where JSON numbers, trace strings exact).
B2 Controls: known-bad (held tool never executes host-side —
   side-effect counter stays 0; unclassified detained;
   PREDICT without weights fails; COST/ENERGY breach fails)
   caught; known-good (echo/add, custom tool, PREDICT under
   budget, debugger DONE) clear. Control failure => UNKNOWN.
B3 Browser: playground protocol node-tested (run/debug/eval on
   built wasm); page has no external URL; HTML/JS syntax valid.
   Live-browser eye remains owner/parent step, named.
B4 Blind refuter (finder != judge, fresh child, snapshot copy):
   attacks debugger/ACT/JEPA/browser surfaces + detention
   bypass; REAL survivors ledger-fixed + regressions, fresh
   round until PASS BOUNDED or cap; FAIL rounds kept in STATUS.
B5 Full suite Blood + node green; push snapshot (sealed/blind
   excluded, staged list shown); CI green claimed only from
   actual run; Latest only if CI pass (browser/owner step if
   App cannot create release). npm publish NOT done here.
Bounds named: replay host-tool protocol O(calls x program),
cap 128; tool results must be JSON values; upper/count ASCII/
codepoint (existing bound); JEPA synthetic/small-data, not
general intelligence; browser needs static hosting of repo
(dist wasm beside browser/); outside user/production/world
language UNKNOWN, not claimed.
Stop: a detained tool executes, JEPA verb passes a held ACT,
debugger trace diverges from proof, or browser page loads
external code => STOP, FAIL kept. Owner stop final.
