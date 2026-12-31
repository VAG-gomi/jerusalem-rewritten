# Council card — Serial 4 Editor/LSP (2026-12-31)

Owner explicit yes: execute Serial 4 editor/LSP, scoped, pure
Blood/Wasm, differential, blind, push/CI/Latest if pass.
Browser/playground is LATER — not in this card. Serial 5 native,
6 outside/production, 7 npm/hosting — not in this card.
Baseline OBSERVED: v1.2.0 pushed b36a380 (Serial 1–3), Blood
65/65, node 190/190, differential 260/260, outside user/
production/world language UNKNOWN, no npm (private:true).
Original Jerusalem 0.52.0 paused/unmodified = oracle + judge.

## Plain meaning
Original editor surface is small and exact: `diagnostics(text)`,
`completions(prefix)` (src/lsp.mjs), lint + explain + formatter
(src/tools.mjs), `editor/jerusalem.tmLanguage.json` +
`editor/language-configuration.json`. It has NO JSON-RPC server
("editor wraps it in LSP JSON-RPC" — the wrap was never shipped).
Serial 4 carries that surface into pure Blood/Wasm AND ships the
missing wrap: a real LSP server over stdio whose every decision
is Blood; JS host only moves Content-Length framed bytes.

## Bars (fixed before code; FAIL kept, no bar-moving)
B1 Pure organ `blood/lsp.blood`: diagnostics (validate error ->
   one error diagnostic, structured 1-based line + range + hint;
   PASS -> lint warnings as diagnostics), lint (frame>100,
   scope/binding-aware unused variable/function/parameter/loop
   variable, no SHK/TNQ), explainError hints, completions from
   the same head list as the grammar, formatProgram (comments
   preserved/re-indented, block indentation, blank collapse,
   trailing newline, idempotent). Commands: lsp-diagnostics,
   lsp-lint, lsp-completions, lsp-explain, lsp-format.
B2 LSP server decisions in Blood (`lsp-message`, plain-data state
   in/out like MCP/Plus): initialize (capabilities: full sync,
   completion, hover, documentSymbol, documentFormatting),
   initialized, shutdown, exit, didOpen/didChange(full)/didClose
   -> publishDiagnostics, completion at position, hover (head
   meaning), documentSymbol (heads), formatting (whole-doc
   edit). Unknown method -> JSON-RPC -32601; malformed params
   fail closed (-32602 / no publish), never a clean-looking
   empty diagnostics for a broken document. Host `host/lsp.mjs`
   only Content-Length framing + caps; CLI `jerusalem lsp`.
B3 Editor assets: `editor/jerusalem.tmLanguage.json` +
   `editor/language-configuration.json` (head list in grammar
   checked against Blood heads by test — drift fails suite),
   `editor/package.json` VSCode grammar/language manifest
   (grammar-only, honestly named: no bundled VSCode LSP client),
   `editor/README.md` + `docs/EDITOR.md` with generic LSP client
   configs (Neovim/Helix/Emacs) whose commands are executed by
   tests where executable.
B4 Differential vs 0.52.0 oracle, recorded vectors
   (test/oracle-lsp.json, generator inert under test runner):
   diagnostics >=40 cases, completions >=20, lint >=25,
   explain >=10, format >=15 — exact deep equality (line, range,
   severity, message, hint; UTF-16 column/length semantics).
B5 Controls (known-bad must fail/detain, known-good must pass):
   broken doc publishes error diagnostic (never empty), held/
   detention violation diagnosed, unknown method -32601,
   didChange to broken text re-publishes error, oversized/
   malformed frame fails closed in host, completions inside a
   frame = [], good doc = no error diagnostic. Control failure
   => UNKNOWN, stop.
B6 Existing suite stays green: Blood tests + full node suite +
   CLI smoke; no v1.2.0 organ regression. Purity: decisions in
   blood/*.blood; host JS framing/bytes only, line count named.
B7 Blind refuter: independent child, snapshot only, >=30 attacks
   across diagnostics/lint/completions/format/LSP protocol/
   editor assets with seeded controls; REAL survivor => ledger
   fix + regression + fresh re-refute, else verdict capped WARN
   and NO release.
B8 Push/CI/release ONLY if B1–B7 pass: bump 1.3.0, push main,
   CI green on pushed head (Blood rebuild from source), Latest
   release; README/STATUS/CHANGELOG plain: browser later,
   outside user/production/world-language UNKNOWN, no npm.

## Stop rules
Broken document reported clean, diagnostic line/range wrong vs
oracle unexplained, LSP state leak across documents, controls
fail => STOP, FAIL kept. Owner stop final. Push/release only
inside this card.
