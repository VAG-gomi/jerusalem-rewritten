// Phase 3 Windows PE differential: build target windows ->
// PE32+ x86-64 .exe emitted in Blood. Structure asserted on
// any OS; the emitted .exe is executed on Windows (CI
// windows leg runs this suite) vs interpreter eval. No Wine
// on Linux — execution proof is the Windows CI leg, named.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildElf, buildNative, buildPe, evalSource }
  from "../host/host.mjs";

const onWindows = process.platform === "win32"
  && process.arch === "x64";
const dir = mkdtempSync(join(tmpdir(), "jr-pe-"));
let seq = 0;
async function buildExe(source, opts = {}) {
  const b = await buildPe(source, opts);
  assert.equal(b.ok, true, JSON.stringify(b));
  assert.equal(b.format, "pe-x86_64-windows");
  assert.equal(b.target, "windows");
  const bytes = Buffer.from(b.peBase64, "base64");
  assert.equal(bytes.length, b.byteLength);
  const path = join(dir, `prog${seq++}.exe`);
  writeFileSync(path, bytes);
  return { b, bytes, path };
}

test("pe structure: MZ/PE32+/sections/imports/heap bss",
  async () => {
    const { bytes } = await buildExe(
      "array a(2); push(a, \"hi\"); return slen(a[0]) + 40;");
    assert.equal(bytes.toString("latin1", 0, 2), "MZ");
    const e = bytes.readUInt32LE(0x3c);
    assert.equal(bytes.toString("latin1", e, e + 4), "PE\0\0");
    assert.equal(bytes.readUInt16LE(e + 4), 0x8664);
    assert.equal(bytes.readUInt16LE(e + 6), 3);
    const o = e + 24;
    assert.equal(bytes.readUInt16LE(o), 0x20b);
    assert.equal(bytes.readUInt32LE(o + 16), 0x1000);
    assert.equal(Number(bytes.readBigUInt64LE(o + 24)),
      0x400000);
    assert.equal(bytes.readUInt16LE(o + 68), 3);
    const secs = [];
    for (let i = 0; i < 3; i++) {
      const s = o + 240 + i * 40;
      secs.push({
        name: bytes.toString("latin1", s, s + 8)
          .replace(/\0.*$/, ""),
        vsize: bytes.readUInt32LE(s + 8),
        rva: bytes.readUInt32LE(s + 12),
        rawSize: bytes.readUInt32LE(s + 16),
        rawPtr: bytes.readUInt32LE(s + 20),
        chars: bytes.readUInt32LE(s + 36),
      });
    }
    assert.deepEqual(secs.map((x) => x.name),
      [".text", ".rdata", ".bss"]);
    assert.equal(secs[0].rva, 0x1000);
    assert.equal(secs[0].chars, 0x60000020);
    assert.equal(secs[2].rva, 0x1100000);
    assert.equal(secs[2].vsize, 4194320);
    assert.equal(secs[2].rawSize, 0);
    assert.equal(secs[2].chars, 0xc0000080);
    const impRva = bytes.readUInt32LE(o + 112 + 8);
    assert.equal(impRva, secs[1].rva);
    const off = (rva) => secs[1].rawPtr + (rva - secs[1].rva);
    const nameRva = bytes.readUInt32LE(off(impRva) + 12);
    assert.equal(bytes.toString("latin1", off(nameRva),
      off(nameRva) + 12), "kernel32.dll");
    const ft = bytes.readUInt32LE(off(impRva) + 16);
    const names = [];
    for (let i = 0; i < 3; i++) {
      const hn = Number(bytes.readBigUInt64LE(off(ft) + i * 8));
      const start = off(hn) + 2;
      names.push(bytes.toString("latin1", start,
        bytes.indexOf(0, start)));
    }
    assert.deepEqual(names,
      ["GetStdHandle", "WriteFile", "ExitProcess"]);
    assert.equal(Number(bytes.readBigUInt64LE(off(ft) + 24)), 0);
  });

test("pe target refusals honest, linux default unchanged",
  async () => {
    const bad = await buildNative("return 1;",
      { target: "macos" });
    assert.equal(bad.ok, false);
    assert.match(bad.error, /malformed_target/);
    const badType = await buildNative("return 1;",
      { target: 3 });
    assert.equal(badType.ok, false);
    assert.match(badType.error, /malformed_target/);
    const mixed = await buildPe(
      "let x=1; if(x){x=\"a\";} return x+1;");
    assert.equal(mixed.ok, false);
    assert.match(mixed.error, /type:/);
    const forced = await buildElf("return 6*7;",
      { target: "windows" });
    assert.equal(forced.format, "elf-x86_64-linux");
    const linux = await buildNative("return 6*7;");
    assert.equal(linux.ok, true);
    assert.equal(linux.format, "elf-x86_64-linux");
    assert.ok(linux.elfBase64);
  });

test("pe differential vs interpreter (Windows execution)",
  { skip: !onWindows }, async () => {
    const cases = [
      "return 6 * 7;",
      "return -9223372036854775807 - 1;",
      "fn fib(n){ if(n<2){return n;} return fib(n-1)+fib(n-2);} return fib(20);",
      "let s=0; let i=1; while(i<=100){ s=s+i; i=i+1; } return s;",
      "fn f(a,b,c,d,e,g){ return a+b*c-d+e/g; } return f(1,2,3,4,5,2);",
      "array a(4); push(a, \"hi\"); push(a, \"jerusalem\"); return slen(a[0]) * 10 + slen(a[1]);",
      "let s = scat(\"jeru\", \"salem\"); return slen(s) + sget(s, 0);",
      "array a(4); push(a, 10); push(a, 32); a[0] = 10; return a[0] + a[1];",
      "return seq(\"abc\", \"abc\") * 40 + seq(\"abc\", \"abd\") + 2;",
    ];
    for (const src of cases) {
      const ev = await evalSource(src, { mode: "none" });
      const { path } = await buildExe(src);
      const run = spawnSync(path, [], { encoding: "utf8" });
      assert.equal(run.status, 0, `${src}: ${run.stderr}`);
      assert.equal(run.stdout, `${ev.valueStr}\n`, src);
    }
    const std = await buildExe("return std_gcd(-48,36);",
      { stdlib: true });
    const stdRun = spawnSync(std.path, [],
      { encoding: "utf8" });
    assert.equal(stdRun.stdout, "12\n");
  });

test("pe traps exit 3 (Windows execution)",
  { skip: !onWindows }, async () => {
    for (const src of ["return 1/0;",
      "return 9223372036854775807+1;",
      "return trap(\"boom\");",
      "fn f(n){ return f(n+1)+0; } return f(0);",
      "array a(1); push(a, 1); push(a, 2); return a[0];"]) {
      const { path } = await buildExe(src);
      const run = spawnSync(path, [], { encoding: "utf8" });
      assert.equal(run.status, 3, src);
      assert.equal(run.stderr, "trap\n", src);
    }
  });
