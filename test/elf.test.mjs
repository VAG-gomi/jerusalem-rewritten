// ELF native codegen differential: build -> standalone Linux
// x86-64 executable, run it, compare vs interpreter eval.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildElf, evalSource } from "../host/host.mjs";

const runnable = process.platform === "linux"
  && process.arch === "x64";
const dir = mkdtempSync(join(tmpdir(), "jr-elf-"));
let seq = 0;
async function runElf(source, opts = {}) {
  const b = await buildElf(source, opts);
  assert.equal(b.ok, true, JSON.stringify(b));
  assert.equal(b.format, "elf-x86_64-linux");
  const path = join(dir, `prog${seq++}`);
  writeFileSync(path, Buffer.from(b.elfBase64, "base64"));
  chmodSync(path, 0o755);
  return { b, run: spawnSync(path, [], { encoding: "utf8" }) };
}

test("elf differential vs interpreter numeric cases",
  { skip: !runnable }, async () => {
    const cases = [
      "return 6 * 7;",
      "return -9223372036854775807 - 1;",
      "fn fib(n){ if(n<2){return n;} return fib(n-1)+fib(n-2);} return fib(20);",
      "let s=0; let i=1; while(i<=100){ s=s+i; i=i+1; } return s;",
      "fn f(a,b,c,d,e,g){ return a+b*c-d+e/g; } return f(1,2,3,4,5,2);",
      "let x=17; return (x%5)*100 + (x/5)*10 + (x>10) + (x==17)*2;",
      "return (0-7)/2*10 + (0-7)%2;",
      "let x=0; if(x){ x=1; } else { x=2; } return x;",
      "fn g(n){ return n*2; } fn h(n){ return g(n)+g(n+1); } return h(10);",
      "return 1 && 0 || 1;",
      "let x=1; x=41; return x + 1;",
      "return (-9223372036854775807-1)%-1;",
    ];
    for (const src of cases) {
      const ev = await evalSource(src, { mode: "none" });
      const { run } = await runElf(src);
      assert.equal(run.status, 0, `${src}: ${run.stderr}`);
      assert.equal(run.stdout, `${ev.valueStr}\n`, src);
    }
    const std = await runElf("return std_gcd(-48,36);",
      { stdlib: true });
    assert.equal(std.run.stdout, "12\n");
    const clamp = await runElf("return std_clamp(5,0,10);",
      { stdlib: true });
    assert.equal(clamp.run.stdout, "5\n");
    const powi = await runElf("return std_powi(2,10);",
      { stdlib: true });
    assert.equal(powi.run.stdout, "1024\n");
  });

test("elf traps exit 3, refusals honest",
  { skip: !runnable }, async () => {
    for (const src of ["return 1/0;", "return 9223372036854775807+1;",
      "return trap(\"boom\");",
      "fn id(x){return x;} fn f(n){if(n==0){return 0;} return id(f(n-1))+1;} return f(300);",
      "fn f(n){ return f(n+1); } return f(0);"]) {
      const { run } = await runElf(src);
      assert.equal(run.status, 3, src);
      assert.equal(run.stderr, "trap\n", src);
    }
    const str = await buildElf("let s=\"x\"; return slen(s);");
    assert.equal(str.ok, false);
    assert.match(str.error, /elf_unsupported/);
    const undef = await buildElf("return missing + 1;");
    assert.equal(undef.ok, false);
    assert.match(undef.error, /elf_unbound_or_undefined/);
  });

test("elf frame cap refuses stack exhaustion shape",
  { skip: !runnable }, async () => {
    let src = "fn f(n){";
    for (let i = 0; i < 2100; i++) src += ` let v${i}=${i};`;
    src += " if(n==0){return v2099;} return f(n-1)+1; } return f(499);";
    const b = await buildElf(src);
    assert.equal(b.ok, false);
    assert.match(b.error, /frame_over_8kib/);
  });

test("elf massive cap: >262144 bytes and >100000 nodes build + run",
  { skip: !runnable }, async () => {
    // Phase 1: build route caps are 4MiB source / 500k nodes;
    // eval keeps oracle caps. 17000 updates: source ~612KB,
    // parser nodes ~102k, ELF code >1MiB (old caps all refuse).
    let src = "fn f(x){\n";
    let expect = 123456;
    for (let i = 0; i < 17000; i++) {
      const a = 100 + (i % 900);
      const b = 1000 + i;
      src += `x = (x*x + ${a}*x + ${b}) % 1000003;\n`;
      expect = (expect * expect + a * expect + b) % 1000003;
    }
    src += "return x;}\nreturn f(123456);";
    assert.ok(src.length > 262144, `source ${src.length}`);
    const { b, run } = await runElf(src);
    assert.ok(b.byteLength > 1048576, `elf ${b.byteLength}`);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout, `${expect}\n`);
    // Eval route cap unchanged (oracle parity).
    const ev = await evalSource(src, { mode: "none" });
    assert.equal(ev.ran, false);
    assert.match(JSON.stringify(ev), /source_too_large/);
    // Build route still fail-closed beyond 4MiB.
    const over = await buildElf(`return 1; //${"x".repeat(4194304)}`);
    assert.equal(over.ok, false);
    assert.match(over.error, /source_too_large/);
  });

test("elf refuter REAL-1/2: call chain + nested-if massive build",
  { skip: !runnable }, async () => {
    // REAL-1: 5000-function call chain trapped Wasm engine
    // (recursive reachability scan); iterative worklist now.
    let chain = "";
    for (let i = 0; i < 5000; i++) {
      chain += i + 1 < 5000
        ? `fn f${i}(){return f${i + 1}();}\n`
        : `fn f${i}(){return 7;}\n`;
    }
    chain += "return f0();";
    const cb = await buildElf(chain);
    assert.equal(cb.ok, true, JSON.stringify(cb).slice(0, 200));
    // REAL-2: nested-if massive clone blowup OOMed both
    // routes; no deep clones in collect/block/canon now.
    const nested = "let x=0;" + "if(1){".repeat(100)
      + "x=x+1;".repeat(20000) + "}".repeat(100) + "return x;";
    const { run } = await runElf(nested);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout, "20000\n");
  });
