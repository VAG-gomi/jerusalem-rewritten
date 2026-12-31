# Install

## Native standalone (no Node)

Download `jerusalem-linux-x86_64` (+ `.sha256`) from the Latest
release, verify the checksum, `chmod +x`, run it anywhere —
stdlib and packages are embedded. See [NATIVE.md](NATIVE.md).

## Node/Wasm route

Requirements: Node.js >= 18. Nothing else for running — the
engine is `dist/jerusalem.wasm` plus the thin host in `host/`.
No npm publish yet (`private: true` is deliberate; npm is a
separate owner ruling), so install is clone-and-run:

```sh
git clone https://github.com/VAG-gomi/jerusalem-rewritten
cd jerusalem-rewritten
node host/cli.mjs version
node host/cli.mjs program examples/stdlib.jerusalem
```

## Build from Blood source

The shipped `.wasm` is built from `blood/*.blood` with Blood
0.0.28. CI rebuilds it from source on every push; locally:

```sh
curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version 0.0.28
export PATH="$HOME/.blood/bin:$PATH"
cd blood && blood test .
blood build jerusalem.main --target wasm32-unknown-unknown \
  --emit cdylib --release --wasm-stack-size 33554432 \
  -o ../dist/jerusalem.wasm
# native standalone binary (no Node at runtime):
blood build jerusalem.main --emit exe --release -o ../native/jerusalem
cd .. && node --test --test-concurrency=1 test/*.test.mjs
```

Blood is pre-alpha; that bound is named, not hidden. If the
rebuild hash differs from the committed `dist/jerusalem.wasm`,
trust the test suite result over the hash — the suite runs
against whatever wasm is in `dist/`.
