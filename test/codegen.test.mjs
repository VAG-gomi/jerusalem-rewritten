// Compiler codegen differential: Blood compile -> real .wasm
// bytes, executed, vs interpreter (eval) AND candidate
// compileToWasm/runWasm. Byte-identical module is asserted
// wherever the candidate compiles the same program.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as cand from "../src/index.mjs";
import { call, compile, compileRun } from "../host/host.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// Deterministic seeded PRNG (mulberry32); seed fixed, cases
// reproducible. Values bounded so generated programs compute
// (traps/refusals are separate named cases below).
let seed = 0xC0DEC0DE;
const rnd = () => {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const ri = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
const pick = xs => xs[Math.floor(rnd() * xs.length)];

function genProgram(i) {
  const a = ri(-50, 50), b = ri(1, 30), c = ri(2, 12), n = ri(5, 60);
  switch (i % 8) {
    case 0: return { src:
      `let a=${a}; let b=${b}; return (a+b)*(a-b)+a*a-b*b+(${c}%7);` };
    case 1: return { src:
      `let s=0; let i=1; while(i<=${n}){ s=s+i*${c}-i; i=i+1; } return s;` };
    case 2: return { src:
      `fn f(x){ if(x<2){ return x+${c}; } return f(x-1)+f(x-2); } return f(${ri(5, 15)});` };
    case 3: return { src:
      `array a(${n}); let i=0; while(i<${n}){ push(a,i*${c}+${b}); i=i+1; } a[0]=${a}; let s=0; i=0; while(i<len(a)){ s=s+a[i]; i=i+1; } return s+len(a);` };
    case 4: { const w = pick(["héllo", "abc", "Jerusalem", "ünïcode", "x"]);
      return { src:
        `let s=scat("${w}","-${c}"); return slen(s)*1000+sget(s,0)+seq(s,scat("${w}","-${c}"));` }; }
    case 5: return { stdlib: true, src:
      `return std_gcd(${a * 6},${b * 4})+std_clamp(${a},0,10)*100+std_powi(${c},3)+std_abs(${a})+std_sign(${a});` };
    case 6: return { src:
      `let x=${a}; let y=0; if(x>${b}){ y=x*2; } else { y=0-x; } if(y%2==0 && x!=0 || y>1000){ y=y+${c}; } return y;` };
    default: return { stdlib: true, src:
      `array a(${n}); let i=0; while(i<${n}){ push(a,i-${b}); i=i+1; } return std_sum(a)+std_countpos(a)*1000+std_maxarr(a)*10+std_contains(a,${c});` };
  }
}

test("codegen differential seeded >=300: value exact, bytes identical to candidate", async () => {
  let count = 0;
  for (let i = 0; i < 320; i++) {
    const { src, stdlib } = genProgram(i);
    const opts = stdlib ? { stdlib: true } : {};
    const ev = await call("eval", JSON.stringify({ source: src, ...opts }));
    assert.equal(ev.ran, true, `eval ran case ${i}: ${src}`);
    const cr = await compileRun(src, opts);
    assert.equal(cr.ran, true, `compileRun ran case ${i}: ${src}`);
    assert.equal(cr.trapped, undefined, `no trap case ${i}`);
    assert.equal(cr.valueStr, ev.valueStr,
      `value case ${i}: ${src} compiled=${cr.valueStr} interp=${ev.valueStr}`);
    const c = await compile(src, opts);
    assert.equal(c.ok, true, `compile ok case ${i}`);
    assert.deepEqual(c.imports, []);
    assert.deepEqual(c.exports, ["memory", "run"]);
    const candBytes = cand.compileToWasm(
      cand.parseSource(src, { stdlib: !!stdlib }));
    assert.ok(Buffer.from(c.wasmBase64, "base64")
      .equals(Buffer.from(candBytes)),
      `byte-identical case ${i}: ${src}`);
    count++;
  }
  assert.equal(count, 320);
});

test("codegen controls known-good boundary values clear", async () => {
  const good = [
    ["return 9223372036854775807;", "9223372036854775807"],
    ["return -9223372036854775808;", "-9223372036854775808"],
    ["return -9223372036854775808 % -1;", "0"],
    ["return slen(\"\");", "0"],
    ["return 0;", "0"],
    ["let x=5;", "0"],
    ["fn fib(n){ if(n<2){ return n; } return fib(n-1)+fib(n-2); } return fib(21);", "10946"],
    ["return seq(\"hé\",\"hé\")+seq(\"a\",\"b\");", "1"],
  ];
  for (const [src, expected] of good) {
    const cr = await compileRun(src);
    assert.equal(cr.valueStr, expected, src);
  }
  const std = await compileRun(
    "return std_gcd(-48,36)+std_clamp(99,0,10);", { stdlib: true });
  assert.equal(std.valueStr, "22");
});

test("codegen controls known-bad trap on compiled route, interp traps too", async () => {
  const bad = [
    "return 9223372036854775807 + 1;",
    "return -9223372036854775808 - 1;",
    "return 9223372036854775807 * 2;",
    "return -9223372036854775808 * -1;",
    "return 1 / 0;",
    "return 5 % 0;",
    "return -9223372036854775808 / -1;",
    "array a(2); push(a,1); return a[5];",
    "array a(2); push(a,1); return a[-1];",
    "return sget(\"ab\", 9);",
    "array a(1); push(a,1); push(a,2); return 0;",
    "trap(\"boom\"); return 0;",
    "let s=\"0123456789abcdef\"; let i=0; while(i<20){ s=scat(s,s); i=i+1; } return slen(s);",
  ];
  for (const src of bad) {
    const cr = await compileRun(src);
    assert.equal(cr.trapped, true, `compiled traps: ${src}`);
    const ev = await call("eval", JSON.stringify({ source: src }));
    assert.equal(ev.trapped, true, `interp traps: ${src}`);
  }
});

test("codegen heap limit traps compiled route (named bound: interp heap unbounded)", async () => {
  const src = "let i=0; while(i<100){ array a(400000); i=i+1; } return i;";
  const cr = await compileRun(src);
  assert.equal(cr.trapped, true);
  const ev = await call("eval", JSON.stringify({ source: src }));
  assert.equal(ev.valueStr, "100");
});

test("codegen refusals candidate-shaped, never pointer arithmetic", async () => {
  const refused = [
    ["return ghost + 1;", /unbound:ghost/],
    ["fn f(x){ return x; } return f(1,2);", /arity:f/],
    ["return nosuchfn(1);", /unknown_fn:nosuchfn/],
    ["return slen(3);", /type:slen_on_num/],
    ["let s=\"x\"; return len(s);", /type:len_on_string/],
    ["let x=1; let y=0; if(y){ x=\"a\"; } return x+1;", /type:bin_on_mixed/],
    ["return \"hello\";", /type:return_on_string/],
    ["if(\"x\"){ return 1; } return 0;", /type:cond_on_string/],
    ["array a(400001); return 0;", /array_cap_out_of_range:400001/],
    ["return 9223372036854775808;", /num_out_of_i64:9223372036854775808/],
    ["let a=1024; return len(a);", /type:len_on_num/],
    ["fn f(x){ return x+1; } return f(\"s\");", /type:bin_on_string/],
  ];
  for (const [src, shape] of refused) {
    const c = await compile(src);
    assert.equal(c.ok, false, `refused: ${src}`);
    assert.match(c.error, shape, `shape: ${src} -> ${c.error}`);
    // candidate refuses the same program (same class)
    assert.throws(
      () => cand.compileToWasm(cand.parseSource(src)), shape,
      `candidate shape: ${src}`);
  }
  // malformed payloads fail closed
  const badSource = await call("compile",
    JSON.stringify({ source: 42 }));
  assert.equal(badSource.ok, false);
  assert.match(badSource.error, /malformed_source_not_string/);
  const badStdlib = await call("compile",
    JSON.stringify({ source: "return 1;", stdlib: "yes" }));
  assert.equal(badStdlib.ok, false);
  assert.match(badStdlib.error, /malformed_stdlib_not_bool/);
  const badJson = await call("compile", "{not json");
  assert.equal(badJson.ok, false);
});

test("codegen native compile byte-equal to Node compile", async () => {
  const native = process.env.JERUSALEM_NATIVE
    || join(root, "native",
      "jerusalem" + (process.platform === "win32" ? ".exe" : ""));
  if (!existsSync(native)) return; // CI builds it before suite
  for (const src of ["return 6*7;",
      "fn fib(n){ if(n<2){ return n; } return fib(n-1)+fib(n-2); } return fib(21);",
      "return ghost;"]) {
    const payload = JSON.stringify({ source: src });
    const n = spawnSync(native, ["compile"],
      { input: payload, encoding: "utf8", cwd: root });
    const j = spawnSync(process.execPath,
      [join(root, "host", "cli.mjs"), "compile"],
      { input: payload, encoding: "utf8", cwd: root });
    assert.equal(n.stdout, j.stdout, `stdout ${src}`);
    assert.equal(n.status, j.status, `exit ${src}`);
  }
});

test("codegen regression blind REAL-2: pure string/array element kinds compile", async () => {
  // Candidate refuses these (elem kind starts "num", get()-bound
  // var poisoned to mixed); Blood codegen compiles them — named
  // strictly-less-refusal divergence, values exact vs interp.
  const cases = [
    [`array a(3); push(a,"x"); let s=a[0]; return slen(s);`, "1"],
    [`array b(2); array a(2); push(a,b); let c=a[0]; return len(c);`, "0"],
    [`fn f(a){return a[0];} array a(2); push(a,"hi"); return slen(f(a));`, "2"],
  ];
  for (const [src, expected] of cases) {
    const cr = await compileRun(src);
    assert.equal(cr.valueStr, expected, src);
    const ev = await call("eval", JSON.stringify({ source: src }));
    assert.equal(ev.valueStr, expected, `interp ${src}`);
    assert.throws(() => cand.compileToWasm(cand.parseSource(src)),
      /mixed/, `candidate refuses (divergence): ${src}`);
  }
  // mixed elements still refuse (no escape opened)
  const mixed = await compile(
    `array a(3); push(a,"x"); push(a,1); let s=a[0]; return slen(s);`);
  assert.equal(mixed.ok, false);
  assert.match(mixed.error, /type:slen_on_mixed/);
});

test("codegen regression blind REAL-1: compile time bounded on chains/statements", async () => {
  const revvar = Array.from({ length: 400 },
    (_, i) => `let v${400 - i}=v${399 - i};`).join(" ")
    + " let v0=0; return v400;";
  const stmts = "let x=0; " + "x=x+1; ".repeat(2000) + "return x;";
  for (const [src, expected] of [[revvar, null], [stmts, "2000"]]) {
    const t = performance.now();
    // revvar executes use-before-let (defined-flag trap), so
    // compile-only there; stmts also runs to exact value
    const cr = expected === null
      ? await compile(src) : await compileRun(src);
    const ms = performance.now() - t;
    if (expected === null) assert.equal(cr.ok, true);
    else assert.equal(cr.valueStr, expected);
    // measured <100ms locally; bound is generous for shared CI
    // (pre-fix these took 8.7s / 10.7s)
    assert.ok(ms < 5000, `compile+run ${ms.toFixed(0)}ms`);
  }
});

test("codegen regression blind round2: fn index, zigzag worklist, call chain", async () => {
  const pad = i => String(i).padStart(5, "0");
  const manyfn = Array.from({ length: 1000 },
    (_, i) => `fn f${pad(i)}(x){return x+1;} `).join("")
    + "let s=0; "
    + Array.from({ length: 1000 }, (_, i) => `s=s+f${pad(i)}(1); `).join("")
    + "return s;";
  const n = 1000, pos = new Array(n + 1);
  let a = 0, b = n;
  for (let i = 0; i <= n; i++) pos[i] = i % 2 ? b-- : a++;
  const stmts = new Array(n + 1);
  stmts[pos[0]] = "let x0=0;";
  for (let i = 1; i <= n; i++) stmts[pos[i]] = `let x${i}=x${i - 1};`;
  const zigvar = stmts.join(" ") + ` return x${n};`;
  const chain = "fn f0(x){return x+1;} "
    + Array.from({ length: 1000 },
      (_, i) => `fn f${i + 1}(x){return f${i}(x);} `).join("")
    + "return f1000(0);";
  // pre-fix: manyfn1000 1.97s, zigvar1000 0.9s, chain Node
  // engine_trap at n>=3800 (native compiled); measured now
  // each well under 1s locally, bound generous for shared CI
  for (const [src, expected] of [[manyfn, "2000"],
      [zigvar, null], [chain, "1"]]) {
    const t = performance.now();
    const cr = expected === null
      ? await compile(src) : await compileRun(src);
    const ms = performance.now() - t;
    if (expected === null) assert.equal(cr.ok, true);
    else assert.equal(cr.valueStr, expected);
    assert.ok(ms < 5000, `compile ${ms.toFixed(0)}ms`);
  }
});

test("codegen regression blind round2 EDGE: circular elem + malformed shape", async () => {
  // circular element kind compiles like candidate, traps OOB
  const cr = await compileRun(
    "array a(2); if(len(a)>0){a[0]=a[0];} return a[0]+1;");
  assert.equal(cr.trapped, true);
  const missing = await call("compile", JSON.stringify({}));
  assert.equal(missing.ok, false);
  assert.match(missing.error, /malformed_source_not_string/);
  const nonObject = await call("compile", "[]");
  assert.equal(nonObject.ok, false);
  assert.match(nonObject.error,
    /malformed_compile_payload_not_object/);
});

test("codegen regression blind round3: unary depth cap, scat large module", async () => {
  // unary chain beyond parser depth 200 refuses too_deep on
  // both routes (pre-fix native SIGSEGV, Node cubic); within
  // cap compiles and runs exact
  const deep = await compile("return " + "!".repeat(2000) + "1;");
  assert.equal(deep.ok, false);
  assert.match(deep.error, /syntax:too_deep/);
  const shallow = await compileRun("return " + "!".repeat(100) + "1;");
  assert.equal(shallow.valueStr, "1");
  // scat-heavy large module: temp-heavy emission must not be
  // quadratic (pre-fix native 12.7s / Node 63.9s at x16000;
  // measured now native ~0.3s, Node ~2.1s)
  const src = `let s="a"; ` + `s=scat(s,"b");`.repeat(8000)
    + "return slen(s);";
  const t = performance.now();
  const c = await compile(src);
  const ms = performance.now() - t;
  assert.equal(c.ok, true);
  assert.ok(c.byteLength > 3000000, `module ${c.byteLength}`);
  assert.ok(ms < 10000, `scat compile ${ms.toFixed(0)}ms`);
});

test("codegen regression blind round4: many params, vars x ifs, duplicates", async () => {
  const b36 = i => {
    const d = "0123456789abcdefghijklmnopqrstuvwxyz";
    return "a" + d[Math.floor(i / 1296) % 36]
      + d[Math.floor(i / 36) % 36] + d[i % 36];
  };
  const params = Array.from({ length: 20000 }, (_, i) => b36(i)).join(",");
  const name3 = i => {
    const d = "0123456789abcdefghijklmnopqrstuvwxyz";
    return String.fromCharCode(97 + Math.floor(i / 1296))
      + d[Math.floor(i / 36) % 36] + d[i % 36];
  };
  const varsifs = Array.from({ length: 4000 },
    (_, i) => `let ${name3(i)}=0;`).join("")
    + "if(1){}".repeat(10000) + "return aaa;";
  // pre-fix: params20000 Node 3.34s, varsifs shape quadratic
  // in defined-map clones (17-28s at cap)
  for (const src of [`fn f(${params}){return aaaa;} return 0;`,
      varsifs]) {
    const t = performance.now();
    const c = await compile(src);
    const ms = performance.now() - t;
    assert.equal(c.ok, true);
    assert.ok(ms < 5000, `compile ${ms.toFixed(0)}ms`);
  }
  const dupParam = await compile("fn f(x,x){return x;} return f(1,2);");
  assert.equal(dupParam.ok, false);
  assert.match(dupParam.error, /duplicate_param:f/);
  const dupFn = await compile(
    "fn f(){return 1;} fn f(){return 2;} return f();");
  assert.equal(dupFn.ok, false);
  assert.match(dupFn.error, /duplicate_fn:f/);
});
