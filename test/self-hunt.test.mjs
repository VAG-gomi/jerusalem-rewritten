// Self-hunt v1.7.3: Jerusalem hunting its own shipped code
// found false-confirmed detector sections. Regressions:
import { test } from "node:test";
import assert from "node:assert/strict";
import { hunt, controls } from "../host/host.mjs";
const conf = (r) => r.findings.filter(f => f.confirmation === "confirmed");
const risky = (r) => r.findings.filter(f => f.confirmation === "risky-shape");

test("self-hunt: controls still pass", async () => {
  const c = await controls();
  assert.equal(c.verdict, "CONTROLS_PASS_BOUNDED");
});

test("self-hunt 1: empty catch risky unless spec must surface", async () => {
  const silent = await hunt({ source:
    "function f(p){ let d=false; try{ d=stat(p).isDirectory(); } catch {} return d; }" });
  assert.equal(conf(silent).length, 0, JSON.stringify(silent.findings));
  assert.ok(risky(silent).some(f => f.rule === "empty-catch-swallow"));
  const must = await hunt({ source:
    "function f(){ try{ save(); } catch {} }",
    specText: "errors must surface; never swallow failures" });
  assert.ok(conf(must).some(f => f.rule === "empty-catch-swallow"),
    JSON.stringify(must.findings));
  const intentional = await hunt({ source:
    "function f(){ try{ close(); } catch {} }",
    specText: "best-effort cleanup; ignore failures on close" });
  assert.equal(intentional.findings.length, 0,
    JSON.stringify(intentional.findings));
});

test("self-hunt 2: div-by-zero only real let-bound zero", async () => {
  const cleared = [
    // regex flag /i + for-loop variable (own lsp.mjs shape)
    "function f(b){ for (let i = 0; i < b.length; i++) {} return /^x$/i.test(b); }",
    // code inside a string literal is not code (own bench shape)
    'const T = "let i=0; while(i<9){ i=i+1; } return 1/i;";',
    // reassigned before division
    "function f(){ let z = 0; z = 4; return 8 / z; }",
    // denominator is a longer identifier, not z
    "function f(){ let z = 0; let zed = 2; return 8 / zed + z; }",
  ];
  for (const source of cleared) {
    const r = await hunt({ source });
    assert.equal(conf(r).filter(f => f.rule.startsWith("div-by")).length, 0,
      source + " :: " + JSON.stringify(r.findings));
  }
  const bad = await hunt({ source:
    "function f(){ let z = 0; return 8 / z; }" });
  assert.ok(conf(bad).some(f => f.rule === "div-by-const-zero"),
    JSON.stringify(bad.findings));
});

test("self-hunt 3: setTimeout callback is not eval", async () => {
  const cleared = [
    "function f(cb){ return setTimeout(cb, 100); }",
    "function f(){ return setTimeout(() => tick(), 100); }",
    "function f(){ const t = setTimeout(function(){ tick(); }, 5); return t; }",
  ];
  for (const source of cleared) {
    const r = await hunt({ source });
    assert.equal(r.findings.filter(f => f.rule === "eval-sink").length, 0,
      source + " :: " + JSON.stringify(r.findings));
  }
  const bad = await hunt({ source:
    "function f(userInput){ return setTimeout(userInput, 100); }" });
  assert.ok(bad.findings.some(f => f.rule === "eval-sink"),
    JSON.stringify(bad.findings));
});

test("self-hunt refuter R1: catch scan blanked + spec negation", async () => {
  for (const source of ['const s="catch {}";', "function catchAll(){}",
      "const r=/catch{}/;"]) {
    const r = await hunt({ source, specText: "errors must surface" });
    assert.equal(conf(r).length, 0, source + JSON.stringify(r.findings));
  }
  const neg = await hunt({ source: "function f(){try{save();}catch{}}",
    specText: "errors must surface; do not ignore errors" });
  assert.ok(conf(neg).some(f => f.rule === "empty-catch-swallow"));
  const never = await hunt({ source: "function f(){try{save();}catch{}}",
    specText: "never surface errors to users; log internally" });
  assert.equal(conf(never).length, 0, JSON.stringify(never.findings));
});

test("self-hunt refuter R1: const-prop scope/order/regex", async () => {
  const cleared = [
    "function f(){let z=0;return 1;} function g(z){return 8/z;}",
    "function g(z){return 8/z;} let z=0;",
    "let z=0; const r=/z/; return r.test(s)+z;",
    'let s="10"; return s + " items";',
  ];
  for (const source of cleared) {
    const r = await hunt({ source });
    assert.equal(conf(r).length, 0, source + JSON.stringify(r.findings));
  }
  for (const source of [
      "let z=0; let y=8/z; z=4; return y;",
      "let z=0; let y=8/z; z++; return y;"]) {
    const r = await hunt({ source });
    assert.ok(conf(r).some(f => f.rule === "div-by-const-zero"),
      source + JSON.stringify(r.findings));
  }
});

test("self-hunt refuter R1: setTimeout first-arg provenance", async () => {
  for (const source of ["setTimeout(cb, userDelay);",
      "setTimeout(()=>tick(), userDelay);",
      "setTimeout(userCallback, 100);"]) {
    const r = await hunt({ source });
    assert.equal(conf(r).length, 0, source + JSON.stringify(r.findings));
  }
  for (const source of ["const cb=userInput; setTimeout(cb,100);",
      'const cb="tick()"; setTimeout(cb,100);',
      'setTimeout("tick()", ()=>{});']) {
    const r = await hunt({ source });
    assert.ok(r.findings.some(f => f.rule === "eval-sink"),
      source + JSON.stringify(r.findings));
  }
  const inString = await hunt({ source:
    'const s="setTimeout(userInput, 1)"; return setTimeout(cb,100)+s.length;' });
  assert.equal(inString.findings.filter(f => f.rule === "eval-sink").length, 0,
    JSON.stringify(inString.findings));
});
