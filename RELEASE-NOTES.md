# Jerusalem Rewritten — pure Blood/Wasm v0.5.0-candidate (prerelease)

**Not production. Not world language. Owner eye UNJUDGED. Verdict WARN
(bounded).** Apache-2.0, Copyright 2026 Shariya Kabir. No npm publish
(`private: true`).

## What this is
Every organ of the v0.4.0-candidate JS bridge rewritten in Blood 0.0.28
(`blood/*.blood`, ~5,900 lines) and compiled to one
`dist/jerusalem.wasm` (922,220 bytes,
SHA-256 `10990aa783d3fc21f431acbbcfcb00c99fb8208c2a520da7ac9cf89657724a0d`).
JS remains only as thin host (`host/host.mjs` + `host/cli.mjs`, 101 lines:
load wasm, move bytes, argv/files/print/exit — no Jerusalem semantics).
Candidate JS in `src/` is differential oracle + historical record only;
not in the shipped runtime path or package `files`.

Organs: sha256+binding, syntax, interpreter+strings+stdlib (checked i64),
proof+verify, laws+adjudicate, ownership+effects+property, bounded JSON,
Plus core/council/detect/bughunt/packet, hunt-all (10 kinds,
UNKNOWN abstain/HOLD, NO_FINDINGS_BOUNDED never clean), bridge+CLI.
CLI commands: version laws bind eval run adjudicate headline ownership
effects property json-parse json-stringify proof-verify hunt controls
plus sha. Guarded `run`: detention, law PERMIT, claim gate, exact bind,
then execute in Wasm; proof hash/steps identical to candidate interpreter.

## Run
```sh
node host/cli.mjs version
echo '{"source":"return 6*7;"}' | node host/cli.mjs eval
node host/cli.mjs controls
# rebuild from Blood source (Blood 0.0.28):
cd blood && blood test . && blood build jerusalem.main \
  --target wasm32-unknown-unknown --emit cdylib --release \
  --wasm-stack-size 33554432 -o ../dist/jerusalem.wasm
node --test --test-concurrency=1
```

## Evidence (builder-side, re-verified 2026-12-31)
- Full suite 169/169 (candidate + differential 760 counted cases:
  120 seeded programs value+proof-hash+steps+bind exact, laws,
  adjudicate, ownership/effects, JSON, proof-verify, Plus
  proofGate/council/packet/ledger/hash53, hunt).
- Blood organ tests 27/27 (builder record; CI rebuilds from source).
- Hunt controls 10/10 bad kinds found, 0/10 good flagged.
- Bench exact T1/T3/T4; pure medians ~1495/304/237 ms vs candidate
  per-program Wasm codegen ~1.8/0.7/0.3 ms same-day. Bound: pure route
  is a proof-hashing interpreter inside Wasm (SHA-256 per trace step),
  not per-program codegen; candidate `compileToWasm` byte-emission API
  is the one named non-carried surface. No speed claim beyond tasks run.
- Refuter rounds: 8 REAL sections + fresh-refuter REAL roots
  ledger-fixed with regressions (`test/refute-pure1.test.mjs`);
  blind-refuter candidates reproduced 2026-12-31 and ledger-fixed:
  detention type-confusion fail-open, malformed headline printing
  clean 0/0, CLI UNKNOWN/FAIL exiting 0
  (`test/refute-pure2.test.mjs`, controls pass). That blind run was
  incomplete (attack batch cut off, ~14 shapes parked unexecuted),
  so hunt validity beyond seeded controls is UNKNOWN.
  Fix rounds builder-verified, hence WARN not PASS.

## Bounds (named, not hidden)
Complete = complete against candidate organ inventory (CARD-PURE.md),
not all of Jerusalem 0.52.0 (JEPA/MCP/ecosystem/packages absent).
Oracle-as-data for hunt (candidate executed JS closures via node:vm —
host-only surface). Stateful Plus objects are plain-data state in/out.
Normalize = NFKC compatibility fold for letter/digit forms + zero-width
strip + case fold; full NFKC composition/confusable/diacritic fold not
carried. Lone surrogates cannot cross the UTF-8 protocol (host replaces
with U+FFFD). Hunt detector parity bounded (comment/string-context
false positives; some candidate rules not carried). Result `value` is a
JSON number only inside ±(2^53-1); larger i64 results travel as exact
strings. Blood is pre-alpha. Recursion cap 500.

## Gates NOT passed (why this is not 1.0 / Latest / production)
- Owner eye: UNJUDGED — owner has not judged this pure build.
- Outside user / first real host: none yet.
- Production: not established (no outside use, no long-run/host proof).
- npm publish: not authorized (`private: true` kept).
A 1.0 / Latest full release needs the owner's explicit ruling on each
gate above, in his own words, or the gate actually passing.
