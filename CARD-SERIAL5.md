# Council card — Serial 5 Native standalone (2026-12-31)

Owner order: native serial, Jerusalem Rewritten standalone, no
Node, pure Blood/Wasm, differential, blind, push/CI/Latest if
pass, browser last. Browser/playground is LAST — not in this
card. Serial 6 outside/production, 7 npm/hosting — not here.
Baseline OBSERVED: v1.3.0 pushed 6518249 (Serial 4), Blood
69/69, node 208/208, editor differential 165/165, outside user/
production/world language UNKNOWN, no npm (private:true).
Original Jerusalem 0.52.0 paused/unmodified = oracle + judge.
Baseline native probe: `blood build --emit exe` already builds
a 1.7MB ELF from blood/main.blood main(), but that main is a
stub: `program examples/stdlib.jerusalem` fails (no modules
map), no lsp/mcp-server, compact JSON, partial exit honesty,
stale command list. Serial 5 completes it — ledger fix of the
native section, no organ rewritten.

## Plain meaning
One executable file. Copy it anywhere, run it with no Node, no
wasm file, no repo checkout: every CLI command the Node host
offers works from the binary alone, including `program` with
the 110-module stdlib + packages embedded in the binary, the
LSP stdio server and the MCP stdio server. Same Blood organs,
same answers as the Wasm route — differential-exact.

## Bars (fixed before code; FAIL kept, no bar-moving)
B1 Native entry in Blood (`blood/native.blood`, main() delegates):
   full CLI parity with host/cli.mjs — same command list, --help,
   unknown command, extra-args refusal, payload file/stdin,
   pretty JSON (2-space, Node JSON.stringify shape), honest exit
   codes (same failure fields/verdicts/statuses/diagnostics).
B2 Standalone program: std/*.jerusalem (110) + packages/*/
   package.jerusalem embedded in the binary from a generated
   Blood source (`blood/embedded.blood`, generator
   tools/gen-embedded.mjs, CI --check drift fails). `program
   file.jerusalem` in an empty directory with only the binary
   runs stdlib imports + package imports. JSON-payload program
   (own modules) unchanged.
B3 LSP server native: Content-Length framing in Blood, same
   caps/refusals as host/lsp.mjs (frame 8MiB, header 8192,
   duplicate Content-Length, LF-only/mixed endings, bad header,
   non-UTF8/non-JSON, truncated EOF, arrival order, exit codes,
   engine-refusal -32602). Streaming: answers before stdin EOF.
B4 MCP server native: line framing in Blood, same 8MiB line law
   + discard-to-newline as host/next.mjs, streaming, final
   unterminated line at EOF answered.
B5 Differential native vs Node/Wasm CLI: >=60 cases across every
   command family (version/eval/run/laws/bind/adjudicate*/
   headline/ownership/effects/property/json*/proof-verify/hunt/
   controls/plus/sha/agent*/jepa/ml/pkg/registry/ecosystem/
   program/lsp-*) — stdout deep-equal + exit code equal; LSP and
   MCP transcripts equal. Controls: detention REPAIR exits 1,
   broken doc diagnostics exit 1, unknown command exits 1,
   missing file exits 1, good program DONE exits 0. Control
   failure => UNKNOWN, stop.
B6 Existing suite stays green: Blood tests + full node suite;
   Wasm rebuilt; no v1.3.0 organ regression. Purity: native
   decisions/framing in Blood; no JS in the binary path.
B7 Blind refuter: independent child, snapshot only (binary +
   source), >=30 attacks across CLI parity/standalone/LSP/MCP
   framing/exit honesty with seeded controls; REAL survivor =>
   ledger fix + regression + fresh re-refute, else WARN, no
   release.
B8 Push/CI/release ONLY if B1-B7 pass: bump 1.4.0, push main,
   CI builds native (ubuntu) + native differential + uploads
   binary artifact, Latest release with binary + SHA-256;
   README/STATUS/CHANGELOG plain: Linux x86_64 binary (other
   platforms build from Blood source, named bound), browser
   last/later, outside/production/world UNKNOWN, no npm.

## Bounds named in advance
Dynamically linked glibc (ldd: libc only) — not static/musl,
not Windows/macOS/Android binary in this serial. Embedded
std/packages are the release snapshot; a JSON program payload
can still supply its own modules. Library-only Node adapters
(registry HTTP server/fetch, Ed25519 identity, MCP client
spawn) stay Node-host library surface — not CLI commands, not
in the binary; named, not hidden.

## Stop rules
Native answer differs from Wasm unexplained, standalone needs
repo/Node/wasm file, LSP/MCP hangs waiting EOF, refusal exits
0, controls fail => STOP, FAIL kept. Owner stop final.
Push/release only inside this card.
