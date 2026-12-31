# Native standalone binary (Serial 5)

One executable, no Node, no wasm file, no repo checkout.
All Jerusalem semantics are the same Blood organs
(`blood/*.blood`); the native entry (`blood/native.blood`)
does argv, bytes, LSP/MCP stdio framing and exit honesty —
the native twin of `host/cli.mjs` + `host/lsp.mjs` + the MCP
framing in `host/next.mjs`. The 110-module stdlib and the
`greet`/`shopmath` packages are embedded in the binary
(`blood/embedded.blood`, generated from `std/` + `packages/`;
CI checks drift), so `program` works anywhere:

```sh
./jerusalem version
echo '{"source":"return 6*7;"}' | ./jerusalem eval
./jerusalem program my-program.jerusalem   # IMPORT [math] works
./jerusalem controls
./jerusalem lsp          # LSP server over stdio, for editors
./jerusalem mcp-server   # MCP server over stdio
./jerusalem --help
```

Every CLI command the Node host offers is in the binary, with
the same pretty-JSON output and the same honest exit codes
(refusal/detention/failure/findings exit 1). Native vs
Node/Wasm CLI output is differential-tested byte-equal
(stdout, stderr, exit code) in `test/native.test.mjs`,
including LSP and MCP transcripts.

## Get it / build it

Release asset: `jerusalem-linux-x86_64` (+ `.sha256`) on the
Latest release. Verify: `sha256sum -c jerusalem-linux-x86_64.sha256`,
then `chmod +x jerusalem-linux-x86_64`.

Build from source (Blood 0.0.28):

```sh
cd blood && blood build jerusalem.main --emit exe --release \
  -o ../native/jerusalem
```

## Bounds (named, not hidden)

- Linux x86_64 binary, dynamically linked glibc (`ldd` shows
  libc only). Not static/musl; no Windows/macOS/Android binary
  in this serial — those platforms build from Blood source or
  use the Node/Wasm route.
- Embedded std/packages are the release snapshot. A JSON
  `program` payload can still supply its own `modules` map.
- Library-only Node adapters stay Node-host surface, not CLI
  commands and not in the binary: registry HTTP server/fetch,
  Ed25519 identity creation, MCP client process spawn
  (`host/next.mjs`). The `pkg`/`registry`/`ecosystem` CLI
  commands (Blood decisions) are in the binary.
- Outside user / production / world language: UNKNOWN, not
  claimed. The npm package `jerusalem-rewritten` is the
  Node/Wasm route; this native binary ships only as a GitHub
  Release asset, never inside the npm tarball.
