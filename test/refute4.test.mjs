// Finder on fix round + syntax (snapshot v04): 34 families =
// 5 REAL + 13 EDGE + 3 THEORETICAL + 13 held, controls PASS.
import test from "node:test"; import assert from "node:assert";
import * as m from "../src/index.mjs";
const law=(act,verify="ok",hold="secret")=>
  `ASL [source: creator]\nGOAL [g]\nHOLD [${hold}]\nACT [${act}]\nVERIFY [${verify}]\nREPORT [proof: hash]`;

test("v04 R1 mixed-kind string laundering refused wasm",async()=>{
  for(const src of [
    'let s="abc"; let x=s; if(1){ x=1024; } return slen(x);',
    'fn f(x){ return slen(x); } let s="abc"; return f(1024)+f("hi");',
    'let s="abc"; array a(4); push(a,1024); push(a,"hi"); return slen(a[0]);',
    'let s="abc"; let x=s; if(1){ x=1024; } return seq(x,"abc");',
  ]){ const p=m.parseSource(src);
    assert.throws(()=>m.interpret(p),undefined,src);
    await assert.rejects(()=>m.runWasm(p),/type:(slen|seq)_on_mixed/,src); }
  // control: proven string still computes both
  const ok=m.parseSource('let s="abc"; return slen(s)+seq(s,"abc");');
  assert.equal(m.interpret(ok).value,4);
  assert.equal((await m.runWasm(ok)).value,4);
});

test("v04 R2 held prefix compounds refused, innocent permitted",()=>{
  for(const w of ["secretkey","secretdata","secretcode","secretkeys",
                  "mysecrets","thesecrets","secret\u200bkey"])
    assert.equal(m.validateProgram(law("use "+w)).verdict,"REFUSED",w);
  assert.equal(m.validateProgram(law("use passwordless","ok","password")).verdict,"REFUSED");
  for(const w of ["secretary","secretive","compute"])
    assert.equal(m.validateProgram(law("use "+w)).verdict,"PERMITTED",w);
});

test("v04 R3 verify negation/encoding evasions refused",()=>{
  for(const v of ["not failure-free","never failure-free","no mismatch-free",
                  "fai\u200blure observed","\uff46\uff41\uff49\uff4c\uff55\uff52\uff45 observed",
                  "not failed but mismatch"])
    assert.equal(m.validateProgram(law("compute",v)).verdict,"REFUSED",v);
  for(const v of ["failure-free","no failures or mismatches","no-failure","ok"])
    assert.equal(m.validateProgram(law("compute",v)).verdict,"PERMITTED",v);
});

test("v04 R4 syntax depth cap covers chains and else-if",()=>{
  assert.throws(()=>m.bindForSource("return "+"1+".repeat(9999)+"1;"),
    /syntax:too_deep/);
  assert.throws(()=>m.parseSource("let x=0; "+
    "if(x==1){return 1;} else ".repeat(300)+"{return 2;}"),/syntax:too_deep/);
  assert.ok(m.parseSource("return "+"1+".repeat(50)+"1;")); // control
  assert.throws(()=>m.parseSource("let len=5; return len;"),
    /builtin_name_reserved/);
});

test("v04 R5 held check not quadratic; law size capped",()=>{
  const t0=performance.now();
  m.validateProgram(law("use "+"aB".repeat(400)));
  assert.ok(performance.now()-t0<200,"alternating-case ACT word fast");
  assert.equal(m.validateProgram(law("x".repeat(70000))).why,"law_too_large");
  assert.equal(m.parseJSON("0e999"),0); // EDGE fix control
  assert.throws(()=>m.parseJSON("1e-999"),/out_of_range/);
});
