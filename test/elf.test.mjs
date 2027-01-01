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
