# Editor and LSP

Jerusalem Rewritten ships the editor surface of Jerusalem
0.52.0 — diagnostics, completions, lint, error hints, formatter,
syntax grammar — carried into pure Blood/Wasm
(`blood/lsp.blood`), plus the LSP JSON-RPC server the original
never shipped (its `src/lsp.mjs` said "editor wraps it in LSP
JSON-RPC"; Serial 4 is that wrap, decisions in Blood, JS host
only Content-Length framing in `host/lsp.mjs`).

## LSP server

```sh
jerusalem-rewritten lsp   # npm; or ./jerusalem lsp (native), or node host/cli.mjs lsp (clone)
```

Capabilities: full text sync (`didOpen` / `didChange` /
`didClose`), `publishDiagnostics` on open and change,
`textDocument/completion` (head completions at the cursor),
`textDocument/hover` (head meaning), `textDocument/documentSymbol`
(one symbol per program line), `textDocument/formatting`
(canonical formatter, comments preserved), `shutdown` / `exit`
(exit code 0 after shutdown, 1 without). Unknown methods answer
JSON-RPC `-32601`; requests before `initialize` answer `-32002`;
unknown documents answer `-32602`; a broken document always
publishes an error diagnostic, never an empty clean set.
Ranged (incremental) changes are refused rather than silently
applied as full text — the server declares full sync only; any
ranged entry refuses the whole change. `initialize`/`shutdown`
must be requests (notification forms do not mutate lifecycle,
so exit without a shutdown request exits 1); malformed
positions answer `-32602`; hover answers only on the head
itself, not head words inside frames/strings/comments;
`didChange` for a never-opened document is refused; duplicate
`Content-Length`, LF-only/mixed headers and invalid UTF-8
frames fail closed in the host. Notification methods sent as
requests, batch/non-object messages, and ids that are not
integer/string are answered `-32600` without mutating state;
formatting requires valid `options` (`-32602` otherwise);
positions inside a surrogate pair are refused. Positions are
UTF-16 (`positionEncoding: utf-16` declared). Duplicate JSON
keys in a message resolve last-wins (JSON.parse semantics) —
named bound, unlike duplicate Content-Length which fails.

### Neovim

```lua
vim.filetype.add({ extension = { jerusalem = "jerusalem" } })
vim.api.nvim_create_autocmd("FileType", {
  pattern = "jerusalem",
  callback = function()
    vim.lsp.start({
      name = "jerusalem",
      cmd = { "node", "/path/to/jerusalem-rewritten/host/cli.mjs", "lsp" },
      root_dir = vim.fn.getcwd(),
    })
  end,
})
```

### Helix (`languages.toml`)

```toml
[language-server.jerusalem]
command = "node"
args = ["/path/to/jerusalem-rewritten/host/cli.mjs", "lsp"]

[[language]]
name = "jerusalem"
scope = "source.jerusalem"
file-types = ["jerusalem"]
comment-token = "#"
language-servers = ["jerusalem"]
```

(Helix highlighting needs a tree-sitter grammar, not shipped;
the LSP diagnostics/completion/hover/formatting work without.)

### Emacs (Eglot)

```elisp
(define-derived-mode jerusalem-mode prog-mode "Jerusalem")
(add-to-list 'auto-mode-alist '("\\.jerusalem\\'" . jerusalem-mode))
(add-to-list 'eglot-server-programs
  '(jerusalem-mode . ("node"
     "/path/to/jerusalem-rewritten/host/cli.mjs" "lsp")))
```

### VSCode

`editor/` carries the grammar + language configuration and a
grammar-only extension manifest (`editor/package.json`). It
bundles **no VSCode LSP client** — that bound is named, not
hidden. From source:
`code --extensionDevelopmentPath=<repo>/editor file.jerusalem`
gives highlighting; live diagnostics in VSCode need a generic
LSP client extension pointed at `node host/cli.mjs lsp`.

## One-shot editor commands

Payload JSON on stdin or a payload file, JSON out, honest exit
code (error diagnostics / lint errors exit 1):

```sh
echo '{"text":"FOO [x]"}' | node host/cli.mjs lsp-diagnostics
echo '{"text":"ASL [creator: t]\nGOAL [g]\nREPORT [ledger, proof]"}' | node host/cli.mjs lsp-lint
echo '{"prefix":"VE"}' | node host/cli.mjs lsp-completions
echo '{"reason":"HOLD detention must come before ACT"}' | node host/cli.mjs lsp-explain
node host/cli.mjs lsp-format payload.json
```

- `lsp-diagnostics` — `{diagnostics:[{severity,line,range,
  message,hint?}]}`; 1-based line/range, end column exclusive,
  UTF-16 columns (0.52.0 semantics exact). A validation failure
  is one error diagnostic with a hint; a passing program yields
  lint warnings as diagnostics.
- `lsp-lint` — `{warnings:[{level,line,message}]}`: frame over
  100 chars, scope-aware unused variable/function/parameter/
  loop variable, no SHK/TNQ doubt line.
- `lsp-completions` — `{completions:[...]}` head completions
  for a partial head or document text up to the cursor; inside
  a frame it is `[]`.
- `lsp-explain` — `{hint}` for a validator reason.
- `lsp-format` — `{ok:true,text}` canonical formatting
  (comments preserved and re-indented, block indentation,
  blank lines collapse, trailing newline, idempotent), or
  `{ok:false,error}` for a program that does not parse. The
  older `agent-format` command is the plainer line formatter
  without comments/indentation; `lsp-format` is the editor one.

## Bounds (named)

Browser/playground is later (not in Serial 4). No bundled
VSCode LSP client (grammar-only manifest). Full sync only.
Documents over 4MiB publish a too-large error diagnostic
instead of analysis and their text is not retained; at most
256 open documents (the 257th publishes a too-many-documents
error, untracked, cleared on didClose; rejected-marker table
bounded at 1024 entries) and 32MiB total tracked
text, so the caps compose; frames the engine itself refuses
(nesting/lone-surrogate/size beyond Blood JSON caps) answer
`-32602` for requests and drop notifications — the session
never hangs. State round-trips per message, so latency grows
with total tracked text (quadratic shape at multi-MiB totals;
caps are logical bounds, not a latency guarantee).
`didOpen` requires `languageId: "jerusalem"`, a scheme URI, and
an integer version, `didChange` a strictly increasing version (versions >= 0),
shutdown params absent/null only,
duplicate `didOpen` is refused; refusals signal via
`window/logMessage`. Formatting options are validated;
canonical output is always 2-space (0.52.0 formatter), so
`tabSize`/`insertSpaces` do not change the edit. frames over
8MiB fail closed in the host. Diagnostics/lint/completions/
explain/format are differential-exact vs Jerusalem 0.52.0
recorded vectors (`test/oracle-lsp.json`); hover/symbols/LSP
lifecycle are new surface, tested on their own expectations,
not claimed as 0.52.0 parity. Outside user / production /
world language: UNKNOWN. No npm publish.
