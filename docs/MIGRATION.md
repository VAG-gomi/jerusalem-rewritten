# Migration — Jerusalem 0.52.0 → Rewritten

Your bracket programs carry over. Same heads, same gate, same
detention, same std modules, same proof hash for the same
program (differential-tested, including `examples/stdlib`).

| Original 0.52.0 | Rewritten |
|---|---|
| `jerusalem --run prog.jerusalem` | `node host/cli.mjs program prog.jerusalem` |
| `IMPORT [math]` from `std/` | same, `std/` ships in-tree |
| `packages/greet`, `packages/shopmath` | same, in-tree, importable |
| tutorials 01–06 | same 01–05; 06 is packages (native is serial 5) |
| validate/narrate/format | `agent-validate/-parse/-narrate/-format` |
| JEPA/ML, MCP, packages/registry, ecosystem | `jepa`, `ml`, `mcp-server`, `pkg`, `registry`, `ecosystem` commands |
| npm `jerusalem-language` | no npm yet — clone and run (owner ruling pending) |
| editor/LSP/browser | not yet — serial 4 |
| native binary | not yet — serial 5 |

Differences that can bite, named plainly:

- Output is JSON (`status/outputText/proof/...`) instead of
  `STATUS:/PRINT:/PROOF:` text lines. `outputText` and `proof`
  carry the same values.
- No host tools are registered in the pure engine: `ACT` detains
  as unregistered (original with no tools does the same).
  PREDICT/ROLLOUT/ENERGY fail closed; use the `jepa` command.
- Call-depth cap 400 (original 50000, Wasm stack bound);
  step cap default 1,000,000, same as original.
- `upper`/`lower` fold ASCII only; `fromjson` refuses unsafe
  integers. Everything else in the differential suite matches
  exactly, including original std quirks (`max2.bigger` returns
  `b`; `same.a` fails in both).
- Licence: rewritten code Apache-2.0; std/packages/examples
  adapted from the original under MIT (see
  [../NOTICE](../NOTICE)).
