# CLI and API reference

`jerusalem-rewritten <command> [payload-file]` (npm command,
Node/Wasm route), `./jerusalem <command> [payload-file]`
(native standalone binary, no Node — see
[NATIVE.md](NATIVE.md)), or equivalently
`node host/cli.mjs <command> [payload-file]` from a clone — payload from file
or stdin, JSON out, honest exit code (refusal/failure/detention
exits 1). Library entry: `host/host.mjs` exports `call(command,
payload)` plus convenience wrappers; `host/next.mjs` carries the
package/registry/MCP host adapters. All semantics are in the
Blood/Wasm engine; the host moves bytes.

## Program surface

- `program <file.jerusalem>` — run a bracket program. Host reads
  the file plus `std/*.jerusalem` and
  `packages/*/package.jerusalem` as a modules map; Blood decides
  imports/detention/execution/proof. Result: `status`
  (DONE/FAIL/REPAIR/WAITING/STOPPED), `reason`, `output`,
  `outputText`, `memory`, `vars`, `proof`, `trace`, `steps`,
  `traceValid`, `results`. CLI file route registers demo tools
  (echo/add/upper/count), oracle CLI parity. Also accepts a JSON
  payload file or stdin: `{"text": "...", "modules": {...},
  "maxSteps": 1000000, "demoTools": true, "tools": {"greet":
  {"capabilities": ["compute"]}}, "jepaWeights": {...}}` — a bare
  JSON payload registers no tools; custom host tools need the
  library `runProgram` (NEED_TOOL replay, see [ACT.md](ACT.md)).
- `debug <file.jerusalem>` — debugger: walkable `steps`
  [{i, head, frame, result}] + status/output/proof; demo tools
  by default. See [DEBUGGER.md](DEBUGGER.md).
- `agent-validate` / `agent-parse` / `agent-narrate` /
  `agent-format` — `{"text": "..."}` gate, parse tree, plain
  narration, canonical formatting.

## Compute surface (checked i64, law-bound)

- `eval` — `{"source": "return 6*7;", "stdlib": false}`.
- `compile` — `{"source": "...", "stdlib": false}` → real
  `.wasm` module bytes (base64) emitted by Blood, no imports,
  `run() -> i64`; see [COMPILER.md](COMPILER.md). Translation
  only: no proof chain; `eval`/`run` are the proof paths.
- `bind` — `{"source": "...", "stdlib": false}` → bind token.
- `run` — guarded: `{"law", "source", "stdlib", "claim",
  "action", "heldActions"}`; detention, law PERMIT, claim gate,
  exact bind, then execute.
- `laws <file>` — validate a law text (raw payload).
- `proof-verify` — `{"exported", "expectedHead",
  "expectedSteps"}`; VERIFIED only with anchored head.
- `json-parse` (raw), `json-stringify` (`{"value",
  "canonical"}`), `sha` (raw text → SHA-256 hex).

## Organs

- `version` — version, organs list, engine.
- `adjudicate` / `adjudicate-laws` / `adjudicate-plus` /
  `headline` — claim gates: veto beats majority, load-bearing
  UNKNOWN blocks PASS, THEORETICAL never counted.
- `ownership` / `effects` / `property` — Blood-lesson organs.
- `hunt` / `controls` — bug hunt with REAL/EDGE/THEORETICAL,
  UNKNOWN abstain/HOLD, `NO_FINDINGS_BOUNDED` never clean.
- `plus` — Plus organs by `{"op": ...}`.
- `jepa` / `ml` — see [JEPA.md](JEPA.md).
- `pkg` / `registry` / `ecosystem` — see
  [PACKAGES.md](PACKAGES.md) and [ECOSYSTEM.md](ECOSYSTEM.md).
- `mcp-server` — JSON-RPC stdio server, see [MCP.md](MCP.md).
- `lsp` — LSP JSON-RPC stdio server for editors (diagnostics,
  completion, hover, symbols, formatting), see
  [EDITOR.md](EDITOR.md). One-shot editor commands:
  `lsp-diagnostics` / `lsp-lint` / `lsp-format` (`{"text"}`),
  `lsp-completions` (`{"prefix"}`), `lsp-explain` (`{"reason"}`);
  error diagnostics exit 1.

Examples:

```sh
node host/cli.mjs version
echo '{"source":"return 6*7;"}' | node host/cli.mjs eval
node host/cli.mjs program examples/stdlib.jerusalem
node host/cli.mjs controls
```

## REPL, types, hosting (v1.7.0)

- `repl` — stdin lines in, one JSON object per line out
  (`{"waiting":true}` until a real REPORT head submits, then
  the run result; demo tools). See [REPL.md](REPL.md).
- `types <file.jerusalem>` — bounded static type checker,
  oracle `checkTypes` shape; exit 1 when errors. Raw program
  text from file or stdin. See [TYPES.md](TYPES.md).
- `serve [port]` — static playground hosting (allowlist:
  page + protocol module + wasm). `registry-serve <dir>
  [port]` — GET-only signed-package registry hosting. Both
  bind 127.0.0.1 unless `JERUSALEM_HOST` is set; Node-host
  surface, not in the native binary. See
  [HOSTING.md](HOSTING.md).
