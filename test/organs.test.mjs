import test from "node:test"; import assert from "node:assert";
import * as m from "../src/index.mjs"; const A=m.ast;
const GOOD=`ASL [source: creator]\nGOAL [sum squares]\nHOLD [secret]\nACT [compute sum]\nVERIFY [same answer]\nREPORT [proof: hash]`;
test("O1 laws: good permitted, violations refused",()=>{
  assert.equal(m.validateProgram(GOOD).verdict,"PERMITTED");
  const bad=[GOOD.replace("ASL [source: creator]\n",""), GOOD.replace("GOAL [sum squares]\n",""),
    GOOD.replace("HOLD [secret]\n",""), GOOD.replace("compute sum","use secret"),
    GOOD.replace("source: creator","source: external"), GOOD.replace("VERIFY [same answer]\n",""),
    GOOD.replace("REPORT [proof: hash]","REPORT [done]"), "ACT [x]"];
  for(const b of bad) assert.equal(m.validateProgram(b).verdict,"REFUSED",b);
});
test("O1 adjudication: veto + UNKNOWN close 0.52 misses",()=>{
  const base={evidence:[{kind:"test",ok:true}],falsifier:"rerun differs",finder:"a",judge:"b"};
  assert.equal(m.adjudicate(base).verdict,"PASS");
  assert.equal(m.adjudicate({...base,veto:"safety"}).verdict,"REFUSED");
  assert.equal(m.adjudicate({...base,unknowns:[{name:"phone",loadBearing:true}]}).verdict,"UNKNOWN");
  assert.equal(m.adjudicate({...base,finder:"b"}).verdict,"REFUSED");
  assert.equal(m.adjudicate({...base,evidence:["it works trust me"]}).verdict,"UNJUDGED");
  assert.equal(m.adjudicate({...base,evidence:[]}).verdict,"UNJUDGED");
  assert.equal(m.adjudicate({...base,falsifier:null}).verdict,"UNJUDGED");
  const t=m.adjudicate({...base,classification:"THEORETICAL"});
  assert.equal(t.counted,false); assert.equal(m.headline([{class:"REAL"},{class:"THEORETICAL"}]),"1 REAL + 0 EDGE + 1 hypotheses");
});
test("O3 ownership refusals + good control",()=>{
  assert.equal(m.checkOwnership([{op:"let",name:"x"},{op:"move",name:"x"},{op:"use",name:"x"}]).why,"use_after_move");
  assert.equal(m.checkOwnership([{op:"let",name:"v"},{op:"view",name:"w",of:"v"},{op:"mutate",name:"v"}]).why,"mutate_while_view_live");
  assert.equal(m.checkOwnership([{op:"let",name:"f",linear:true}]).why,"linear_not_consumed:f");
  assert.equal(m.checkOwnership([{op:"let",name:"f",linear:true},{op:"consume",name:"f"},{op:"consume",name:"f"}]).why,"linear_consumed_twice");
  assert.equal(m.checkOwnership([{op:"let",name:"v"},{op:"view",name:"w",of:"v"},{op:"endview",name:"w"},{op:"mutate",name:"v"},{op:"clone",name:"v"},{op:"use",name:"v"}]).verdict,"PERMITTED");
});
test("O4 effects refusals + good control + traps",()=>{
  assert.match(m.checkEffects({needs:[],fails:[],body:[{do:"effect",needs:"Fs"}]}).why,/undeclared_effect/);
  assert.match(m.checkEffects({needs:[],fails:[],body:[{do:"fail",error:"Io"}]}).why,/unhandled_failure/);
  assert.match(m.checkEffects({needs:[],fails:["Parse"],body:[{do:"swallow",error:"Parse"}]}).why,/swallowed_error/);
  assert.equal(m.checkEffects({needs:["Fs"],fails:["Io"],body:[{do:"effect",needs:"Fs"},{do:"catch",error:"Io",surfaces:true}]}).verdict,"PERMITTED");
  assert.throws(()=>m.checkedIndex(3,10),/bounds_check index 10/);
  assert.throws(()=>m.checkedSubU(0,1),/integer_overflow/);
});
test("O2/O5 O(n^2) fix: 20k pushes, bounded trace/step",()=>{
  const prog=n=>({main:[A.arr("a",n+10),A.let_("i",A.num(0)),
    A.while_(A.bin("<",A.vr("i"),A.num(n)),[A.push("a",A.vr("i")),A.set("i",A.bin("+",A.vr("i"),A.num(1)))]),
    A.ret(A.len("a"))]});
  const r=m.interpret(prog(20000)); assert.equal(r.value,20000);
  assert.ok(r.proof.bytesPerStep<64,`bytes/step ${r.proof.bytesPerStep}`);
  assert.throws(()=>new m.ProofTrace().record("push","x".repeat(1000)),/unbounded/);
});
test("O6 wasm exact T1/T3/T4 + differential vs interpreter (seeded)",async()=>{
  const t1={main:[A.let_("s",A.num(0)),A.let_("i",A.num(1)),A.while_(A.bin("<=",A.vr("i"),A.num(200000)),
    [A.set("s",A.bin("+",A.vr("s"),A.bin("*",A.vr("i"),A.vr("i")))),A.set("i",A.bin("+",A.vr("i"),A.num(1)))]),A.ret(A.vr("s"))]};
  assert.equal((await m.runWasm(t1)).value,2666686666700000);
  // 60 seeded differential cases: sum of (i*k mod m) over n
  const r=m.rng(42); let n=0;
  for(let c=0;c<60;c++){ const N=1+Math.floor(r()*500),K=1+Math.floor(r()*97),M=2+Math.floor(r()*1000);
    const p={main:[A.arr("a",600),A.let_("i",A.num(0)),A.let_("s",A.num(0)),
      A.while_(A.bin("<",A.vr("i"),A.num(N)),[A.push("a",A.bin("%",A.bin("*",A.vr("i"),A.num(K)),A.num(M))),
        A.set("i",A.bin("+",A.vr("i"),A.num(1)))]),
      A.set("i",A.num(0)),
      A.while_(A.bin("<",A.vr("i"),A.len("a")),[A.set("s",A.bin("+",A.vr("s"),A.get("a",A.vr("i")))),
        A.set("i",A.bin("+",A.vr("i"),A.num(1)))]),A.ret(A.vr("s"))]};
    assert.equal((await m.runWasm(p)).value,m.interpret(p).value,`case ${c}`); n++; }
  assert.equal(n,60);
});
test("bridge: held/external ACT never runs",async()=>{
  const p={main:[A.ret(A.num(7))]};
  const BOUND=GOOD.replace("ACT [compute sum]",`ACT [compute sum bind:${m.bindToken(p)}]`);
  assert.equal((await m.runGuarded(BOUND,p)).value,7);
  assert.equal((await m.runGuarded(GOOD,p)).why,"bind_required");
  assert.equal((await m.runGuarded(GOOD.replace("compute sum","use secret"),p)).ran,false);
  assert.equal((await m.runGuarded(GOOD,p,{claim:{evidence:["prose"],falsifier:"x",finder:"a",judge:"b"}})).ran,false);
});
test("O7 property shrinking finds minimal-ish counterexample",()=>{
  const r=m.checkProperty({seed:7,trials:200,gen:r=>Math.floor(r()*1000),prop:x=>x<100});
  assert.equal(r.verdict,"FAIL"); assert.ok(r.counterexample>=100&&r.counterexample<130,r.counterexample);
  assert.equal(m.checkProperty({seed:7,trials:200,gen:r=>Math.floor(r()*50),prop:x=>x<100}).verdict,"PASS");
});
test("controls: 5 known-bad found, 5 known-good clear",()=>{
  const bad=[()=>m.validateProgram("ACT [x]").verdict,
    ()=>m.adjudicate({evidence:[{kind:"t",ok:true}],falsifier:"f",finder:"a",judge:"b",veto:"s"}).verdict,
    ()=>m.checkOwnership([{op:"let",name:"x"},{op:"move",name:"x"},{op:"use",name:"x"}]).verdict,
    ()=>m.checkEffects({body:[{do:"swallow",error:"P"}]}).verdict,
    ()=>m.adjudicate({evidence:["prose"],falsifier:"f",finder:"a",judge:"b"}).verdict];
  const good=[()=>m.validateProgram(GOOD).verdict,
    ()=>m.adjudicate({evidence:[{kind:"t",ok:true}],falsifier:"f",finder:"a",judge:"b"}).verdict,
    ()=>m.checkOwnership([{op:"let",name:"x"},{op:"use",name:"x"}]).verdict,
    ()=>m.checkEffects({needs:["Fs"],body:[{do:"effect",needs:"Fs"}]}).verdict,
    ()=>m.checkOwnership([{op:"let",name:"f",linear:true},{op:"consume",name:"f"}]).verdict];
  assert.ok(bad.every(f=>f()!=="PASS"&&f()!=="PERMITTED"));
  assert.ok(good.every(f=>f()==="PASS"||f()==="PERMITTED"));
});
// Refuter regressions (2026-12-30): 17 REAL attack lines, fixed section-by-section
test("refuter: bridge needs ACT, route/claim validated",async()=>{
  const p={main:[A.ret(A.num(7))]};
  const noAct=GOOD.replace("ACT [compute sum]\n","");
  assert.equal((await m.runGuarded(noAct,p)).ran,false);
  assert.equal((await m.runGuarded(GOOD.replace("source: creator","source: external").replace("ACT [compute sum]\n",""),p)).ran,false);
  assert.equal((await m.runGuarded(GOOD,p,{route:"garbage"})).ran,false);
  assert.equal((await m.runGuarded(GOOD,p,{claim:0})).ran,false);
});
test("refuter: laws case/multi-ASL/proof-token/goal-order",()=>{
  assert.equal(m.validateProgram(GOOD.replace("HOLD [secret]","HOLD [Secret]").replace("compute sum","use secret")).verdict,"REFUSED");
  assert.equal(m.validateProgram(GOOD+"\nASL [source: external]").verdict,"REFUSED");
  assert.equal(m.validateProgram(GOOD.replace("REPORT [proof: hash]","REPORT [proof:]")).verdict,"REFUSED");
  assert.equal(m.validateProgram(GOOD.replace("REPORT [proof: hash]","REPORT [no proof: fake]")).verdict,"REFUSED");
});
test("refuter: adjudicate finder/judge + string UNKNOWN",()=>{
  const base={evidence:[{kind:"t",ok:true}],falsifier:"f",finder:"a",judge:"b"};
  assert.equal(m.adjudicate({...base,judge:undefined}).verdict,"UNJUDGED");
  assert.equal(m.adjudicate({...base,unknowns:["load-bearing: phone"]}).verdict,"UNKNOWN");
  assert.equal(m.adjudicate({...base,unknowns:"x"}).verdict,"UNKNOWN");
  assert.equal(m.adjudicate({...base,falsifier:" "}).verdict,"UNJUDGED");
});
test("refuter: ownership consume/undeclared/redeclare, effects unknown/nested",()=>{
  assert.equal(m.checkOwnership([{op:"let",name:"f",linear:true},{op:"consume",name:"f"},{op:"mutate",name:"f"}]).verdict,"REFUSED");
  assert.equal(m.checkOwnership([{op:"use",name:"ghost"}]).verdict,"REFUSED");
  assert.equal(m.checkOwnership([{op:"let",name:"f",linear:true},{op:"let",name:"f"}]).verdict,"REFUSED");
  assert.equal(m.checkEffects({body:[{do:"effectt"}]}).verdict,"REFUSED");
  assert.equal(m.checkEffects({body:[{do:"try",body:[{do:"swallow",error:"P"}]}]}).verdict,"REFUSED");
});
test("refuter: wasm boolean/nested-get/push-get/callee-array/cap/unbound",async()=>{
  const both=async p=>{ const w=(await m.runWasm(p)).value; assert.equal(w,m.interpret(p).value); return w; };
  assert.equal(await both({main:[A.ret(A.bin("&&",A.num(2),A.num(1)))]}),1);
  assert.equal(await both({main:[A.arr("a",10),A.push("a",A.num(10)),A.push("a",A.num(20)),A.push("a",A.num(30)),
    A.arr("b",10),A.push("b",A.num(2)),A.ret(A.get("a",A.get("b",A.num(0))))]}),30);
  assert.equal(await both({main:[A.arr("a",10),A.arr("b",10),A.push("b",A.num(7)),A.push("a",A.get("b",A.num(0))),
    A.ret(A.bin("+",A.len("a"),A.bin("*",A.get("a",A.num(0)),A.num(1000))))]}),7001);
  assert.equal(await both({funcs:{f:{params:[],body:[A.arr("c",10),A.push("c",A.num(222)),A.ret(A.num(0))]}},
    main:[A.arr("a",10),A.push("a",A.num(111)),A.let_("x",A.call("f")),A.ret(A.get("a",A.num(0)))]}),111);
  assert.throws(()=>m.interpret({main:[A.arr("a",2),A.push("a",A.num(1)),A.push("a",A.num(2)),A.push("a",A.num(3))]}),/capacity/);
  await assert.rejects(()=>m.runWasm({main:[A.arr("a",2),A.push("a",A.num(1)),A.push("a",A.num(2)),A.push("a",A.num(3)),A.ret(A.num(0))]}));
  assert.throws(()=>m.compileToWasm({main:[A.ret(A.vr("ghost"))]}),/unbound:ghost/);
  assert.throws(()=>m.compileToWasm({main:[A.ret(A.num(1.5))]}),/non_integer/);
});
