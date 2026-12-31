# Jerusalem editor support

- `jerusalem.tmLanguage.json` — syntax grammar (heads, roots,
  strings, numbers, `#` comments). Head list is checked against
  the Blood grammar by the test suite; drift fails the suite.
- `language-configuration.json` — `#` line comment, brackets,
  auto-closing pairs, word pattern.
- `package.json` — VSCode language/grammar manifest. This is
  **grammar-only**: it bundles no VSCode LSP client. Live
  diagnostics, completion, hover, symbols and formatting come
  from the LSP server through a generic LSP client.

## LSP server

```sh
node host/cli.mjs lsp
```

Speaks LSP JSON-RPC over stdio (Content-Length framing): full
document sync, publishDiagnostics, completion, hover,
documentSymbol, documentFormatting, shutdown/exit. Every
decision is made by the pure Blood/Wasm organ
(`blood/lsp.blood`); the JS host only frames bytes.

Client configuration for Neovim, Helix and Emacs, the one-shot
editor commands, and the named bounds are in
[docs/EDITOR.md](../docs/EDITOR.md).

VSCode from source (grammar only):
`code --extensionDevelopmentPath=<repo>/editor <file.jerusalem>`
