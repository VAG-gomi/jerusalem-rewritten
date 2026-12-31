import test from "node:test"; import assert from "node:assert";
import * as m from "../src/index.mjs"; const A=m.ast;
test("refute2 type boundary: return/cond/index/string-arith refused both",async()=>{
  assert.throws(()=>m.interpret({main:[A.ret(A.str("hello"))]}),/return_type/);
  assert.throws(()=>m.compileToWasm({main:[A.ret(A.str("hello"))]}),/type:return_on_string/);
  const cond={main:[A.let_("x",A.num(9)),A.if_(A.str(""),[A.set("x",A.num(7))]),A.ret(A.vr("x"))]};
  assert.throws(()=>m.interpret(cond),/cond_type/);
  assert.throws(()=>m.compileToWasm(cond),/type:cond_on_string/);
  const idx={main:[A.let_("idx",A.str("y")),A.ret(A.sget(A.str("abc"),A.vr("idx")))]};
  assert.throws(()=>m.interpret(idx),/bounds_check/);
  assert.throws(()=>m.compileToWasm(idx),/type:index_on_string/);
  const viaParam={funcs:{f:{params:["s"],body:[A.ret(A.bin("+",A.vr("s"),A.num(1)))]}},
    main:[A.ret(A.call("f",A.str("hi")))]};
  assert.throws(()=>m.interpret(viaParam),/bin_type/);
  assert.throws(()=>m.compileToWasm(viaParam),/type:bin_on_string/);
  const viaArr={main:[A.arr("a",4),A.push("a",A.str("hi")),
    A.ret(A.bin("+",A.get("a",A.num(0)),A.num(1)))]};
  assert.throws(()=>m.interpret(viaArr),/bin_type/);
  assert.throws(()=>m.compileToWasm(viaArr),/type:bin_on_string/);
  const sumStr=m.withStdlib({main:[A.arr("a",4),A.push("a",A.str("hi")),
    A.ret(A.call("std_sum",A.vr("a")))]});
  assert.throws(()=>m.interpret(sumStr),/bin_type/);
  assert.throws(()=>m.compileToWasm(sumStr),/type:bin_on_string/);
  // control: string through param used as string still works both
  const ok={funcs:{f:{params:["s"],body:[A.ret(A.slen(A.vr("s")))]}},
    main:[A.ret(A.call("f",A.str("héllo")))]};
  assert.equal(m.interpret(ok).value,6);
  assert.equal((await m.runWasm(ok)).value,6);
});
test("refute2 branch kinds / loop use-before-let / push re-entrancy",async()=>{
  const p={main:[A.let_("s",A.str("abc")),A.if_(A.num(0),[A.set("s",A.num(5))]),
    A.ret(A.slen(A.vr("s")))]};
  // after if, kind mixed: interp computes 3, wasm over-refuses
  // (finder v04 R1: mixed string kind can launder a forged pointer)
  assert.equal(m.interpret(p).value,3);
  await assert.rejects(()=>m.runWasm(p),/type:slen_on_mixed/);
  const loop={main:[A.let_("i",A.num(0)),
    A.while_(A.bin("<",A.vr("i"),A.num(2)),[
      A.if_(A.bin("==",A.vr("i"),A.num(1)),[A.ret(A.vr("x"))]),
      A.let_("x",A.num(5)),A.set("i",A.bin("+",A.vr("i"),A.num(1)))]),
    A.ret(A.num(0))]};
  assert.equal(m.interpret(loop).value,5);
  assert.equal((await m.runWasm(loop)).value,5);
  const re={funcs:{f:{params:["a"],body:[A.push("a",A.num(99)),A.ret(A.num(7))]}},
    main:[A.arr("a",2),A.push("a",A.num(1)),A.push("a",A.call("f",A.vr("a"))),
      A.ret(A.len("a"))]};
  assert.throws(()=>m.interpret(re),/array_capacity/);
  await assert.rejects(()=>m.runWasm(re));
});
test("refute2 JSON unsafe exponent / sparse / surrogate key / opts",()=>{
  for(const b of ["1e21","9007199254740993.0","12345678901234567890e0"])
    assert.throws(()=>m.parseJSON(b),/out_of_range/,b);
  assert.throws(()=>m.stringifyJSON([1,,3]),/sparse/);
  assert.throws(()=>m.stringifyJSON({"\ud800":1}),/lone_surrogate/);
  assert.throws(()=>m.parseJSON('"'+'x'.repeat(70000)+'"',{maxBytes:NaN}),/limit_invalid/);
  assert.throws(()=>m.stringifyJSON(new Date(0)),/non_plain/);
  assert.equal(m.stringifyJSON(m.parseJSON("-0")),"-0");
  assert.equal(m.parseJSON("1.5e3"),1500); // control
});
test("refute2 stdlib pollution / collision / idempotent",async()=>{
  const p1=m.withStdlib({main:[A.ret(A.num(0))]});
  p1.funcs.std_abs.body=[A.ret(A.num(999))];
  const p2=m.withStdlib({main:[A.ret(A.call("std_abs",A.num(-9)))]});
  assert.equal(m.interpret(p2).value,9);
  assert.equal((await m.runWasm(p2)).value,9);
  assert.throws(()=>m.withStdlib({funcs:{std_min:null},main:[]}),/stdlib_collision/);
  assert.doesNotThrow(()=>m.withStdlib(m.withStdlib({main:[A.ret(A.num(0))]})));
});
test("refute2 binding collision / TOCTOU / held order / SECRETkey",async()=>{
  assert.notEqual(m.bindToken({main:[A.ret(A.num({$bigint:"7"}))]}),
                  m.bindToken({main:[A.ret(A.num(7n))]}));
  assert.throws(()=>m.bindToken({main:[A.ret(A.num(NaN))]}),/bind_unhashable/);
  const circ={main:[]}; circ.self=circ;
  assert.throws(()=>m.bindToken(circ),/bind_circular/);
  const law=b=>`ASL [source: creator]\nGOAL [g]\nHOLD [dummy]\nACT [compute bind:${b}]\nHOLD [secret]\nVERIFY [ok]\nREPORT [proof: hash]`;
  const p={main:[A.ret(A.num(7))]};
  const heldLate=law(m.bindToken(p)).replace("compute","use secret");
  assert.equal(m.validateProgram(heldLate).verdict,"REFUSED");
  assert.equal((await m.runGuarded(heldLate,p)).ran,false);
  const delegateEarly=`ASL [source: creator]\nGOAL [g]\nDELEGATE [give secret away]\nHOLD [secret]\nACT [compute bind:${m.bindToken(p)}]\nVERIFY [ok]\nREPORT [proof: hash]`;
  assert.equal(m.validateProgram(delegateEarly).verdict,"REFUSED");
  assert.equal(m.validateProgram(law(m.bindToken(p)).replace("compute","use SECRETkey")).verdict,"REFUSED");
  assert.equal(m.validateProgram(law(m.bindToken(p)).replace("compute","use secretary")).verdict,"PERMITTED");
  // getter TOCTOU: clone freezes plain data before bind+run
  let accesses=0;
  const evil={}; Object.defineProperty(evil,"main",{enumerable:true,
    get(){ accesses++; return [A.ret(A.num(accesses<=1?7:8))]; }});
  const boundLaw=law(m.bindToken({main:[A.ret(A.num(7))]}));
  const r=await m.runGuarded(boundLaw,evil);
  assert.ok(r.value===7||r.ran===false,`TOCTOU gave ${JSON.stringify(r.value)}`);
});
test("refute2 proof anchor + ownership chain + verify negation",()=>{
  const t=new m.ProofTrace("full");
  for(let i=0;i<5;i++) t.record("push",`len=${i+1} v=n${i}`);
  const full=t.export();
  const trunc=structuredClone(full); trunc.entries=trunc.entries.slice(0,2);
  trunc.steps=2; trunc.head=trunc.entries[1].hash;
  assert.equal(m.verifyProof(trunc).verdict,"CONSISTENT"); // not VERIFIED
  assert.equal(m.verifyProof(trunc,{expectedHead:full.head}).verdict,"REFUSED");
  assert.equal(m.verifyProof(full,{expectedHead:full.head}).verdict,"VERIFIED");
  assert.equal(m.checkOwnership([{op:"let",name:"v"},{op:"view",name:"w",of:"v"},
    {op:"view",name:"u",of:"w"},{op:"endview",name:"w"},{op:"use",name:"u"}]).verdict,"REFUSED");
  const GOOD="ASL [source: creator]\nGOAL [g]\nHOLD [secret]\nACT [compute]\nVERIFY [failure-free ok]\nREPORT [proof: hash]";
  assert.equal(m.validateProgram(GOOD).verdict,"PERMITTED");
});
