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
      "fn f(n){ return f(n+1)+0; } return f(0);"]) {
      const { run } = await runElf(src);
      assert.equal(run.status, 3, src);
      assert.equal(run.stderr, "trap\n", src);
    }
    const mixed = await buildElf(
      "let x=1; if(x){x=\"a\";} return x+1;");
    assert.equal(mixed.ok, false);
    assert.match(mixed.error, /type:/);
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

test("elf phase2 strings/arrays differential vs interpreter",
  { skip: !runnable }, async () => {
    const cases = [
      "return slen(\"hello\");",
      "let s=scat(\"ab\",\"cde\"); return slen(s)*100+sget(s,4);",
      "return seq(\"hé\",\"hé\")+seq(\"a\",\"b\")*10+seq(\"\",\"\")*100;",
      "array a(5); push(a,10); push(a,20); a[0]=7; return a[0]+a[1]+len(a);",
      "array a(3); push(a,\"hi\"); push(a,\"bye!\"); return slen(a[0])+slen(a[1])*10;",
      "fn f(s){return scat(s,\"!\");} return slen(f(\"hey\"));",
      "fn f(a){push(a,99); return len(a);} array a(3); push(a,1); return f(a)*100+a[1];",
      "array b(2); array a(2); push(a,b); let c=a[0]; return len(c);",
      "let s=\"\"; let i=0; while(i<100){s=scat(s,\"xy\"); i=i+1;} return slen(s);",
      "array a(100); let i=0; while(i<100){push(a,i*i); i=i+1;} let t=0; i=0; while(i<len(a)){t=t+a[i]; i=i+1;} return t;",
      "let s=\"a\"; s=scat(s,s); s=scat(s,s); return sget(s,3)+slen(s);",
    ];
    for (const src of cases) {
      const ev = await evalSource(src, { mode: "none" });
      const { run } = await runElf(src);
      assert.equal(run.status, 0, `${src}: ${run.stderr}`);
      assert.equal(run.stdout, `${ev.valueStr}\n`, src);
    }
    const std = await runElf(
      "array a(5); push(a,3); push(a,4); return std_sum(a)+std_maxarr(a);",
      { stdlib: true });
    assert.equal(std.run.stdout, "11\n");
    // traps: OOB, capacity, sget, scat cap, heap exhaustion
    for (const src of [
      "array a(2); push(a,1); return a[5];",
      "array a(2); push(a,1); return a[-1];",
      "array a(1); push(a,1); push(a,2); return 0;",
      "return sget(\"ab\",9);",
      "let s=\"0123456789abcdef\"; let i=0; while(i<20){s=scat(s,s); i=i+1;} return slen(s);",
      "let i=0; while(i<100){array a(400000); i=i+1;} return i;",
    ]) {
      const { run } = await runElf(src);
      assert.equal(run.status, 3, src);
      assert.equal(run.stderr, "trap\n", src);
    }
    // refusals: mixed kind, string main return, array cap
    for (const [src, re] of [
      ["array a(3); push(a,\"x\"); push(a,1); let s=a[0]; return slen(s);", /type:/],
      ["return \"hi\";", /type:return_on_string/],
      ["array a(400001); return 0;", /array_cap_out_of_range/],
      ["let s=5; return slen(s);", /type:slen_on_num/],
    ]) {
      const b = await buildElf(src);
      assert.equal(b.ok, false, src);
      assert.match(b.error, re, src);
    }
  });
