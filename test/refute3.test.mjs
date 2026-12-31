// Fresh independent re-refute of v0.2.0 (snapshot v03): finder
// 79 attempts = 22 REAL (5 roots) + 34 EDGE + 3 THEORETICAL + 20 held,
// controls PASS. Regressions for the 5 REAL roots + cheap EDGE fixes.
import test from "node:test"; import assert from "node:assert";
import * as m from "../src/index.mjs"; const A=m.ast;
const lawFor=(p,act="compute")=>`ASL [source: creator]\nGOAL [g]\nHOLD [secret]\nACT [${act} bind:${m.bindToken(p)}]\nVERIFY [ok]\nREPORT [proof: hash]`;
const bothTrap=async(p,label)=>{ assert.throws(()=>m.interpret(p),undefined,label+" interp");
  await assert.rejects(()=>m.runWasm(p),undefined,label+" wasm"); };

test("refute3 R-A mixed-kind pointer arithmetic refused both routes",async()=>{
  await bothTrap({main:[A.let_("x",A.str("hi")),A.if_(A.num(0),[A.set("x",A.num(5))]),
    A.ret(A.bin("+",A.vr("x"),A.num(1)))]},"mixed-branch");
  await bothTrap({main:[A.arr("a",4),A.push("a",A.num(1)),A.setat("a",A.num(0),A.str("hi")),
    A.ret(A.bin("+",A.get("a",A.num(0)),A.num(1)))]},"setat-elem");
  await bothTrap({main:[A.let_("x",A.num(1)),A.let_("i",A.num(0)),
    A.while_(A.bin("<",A.vr("i"),A.num(2)),
      [A.let_("y",A.bin("+",A.vr("x"),A.num(1))),A.set("x",A.str("hi")),
       A.set("i",A.bin("+",A.vr("i"),A.num(1)))]),A.ret(A.num(7))]},"loop-carried");
  const funcs={}; for(let k=6;k>=1;k--) funcs["f"+k]={params:["s"],
    body:[A.ret(k===6?A.bin("+",A.vr("s"),A.num(1)):A.call("f"+(k+1),A.vr("s")))]};
  await bothTrap({funcs,main:[A.ret(A.call("f1",A.str("hi")))]},"kind-chain6-reversed");
  // alias push + callee push into param array
  await bothTrap({main:[A.arr("a",4),A.let_("b",A.vr("a")),A.push("b",A.str("hi")),
    A.ret(A.bin("+",A.get("a",A.num(0)),A.num(1)))]},"alias-push");
  await bothTrap({funcs:{f:{params:["a"],body:[A.push("a",A.str("hi")),A.ret(A.num(0))]}},
    main:[A.arr("a",4),A.let_("z",A.call("f",A.vr("a"))),
      A.ret(A.bin("+",A.get("a",A.num(0)),A.num(1)))]},"callee-push");
  // mixed cond / main return / index
  await bothTrap({main:[A.let_("x",A.str("hi")),A.if_(A.num(0),[A.set("x",A.num(5))]),
    A.if_(A.vr("x"),[A.ret(A.num(1))]),A.ret(A.num(0))]},"mixed-cond");
  await bothTrap({main:[A.let_("x",A.str("hi")),A.if_(A.num(0),[A.set("x",A.num(5))]),
    A.ret(A.vr("x"))]},"mixed-return");
  // controls: proven kinds still compute both routes
  const ok={main:[A.arr("a",4),A.push("a",A.num(40)),A.ret(A.bin("+",A.get("a",A.num(0)),A.num(2)))]};
  assert.equal(m.interpret(ok).value,42); assert.equal((await m.runWasm(ok)).value,42);
  const okStr={main:[A.let_("s",A.str("abc")),A.if_(A.num(0),[A.set("s",A.num(5))]),
    A.ret(A.slen(A.vr("s")))]};
  assert.equal(m.interpret(okStr).value,3);
  await assert.rejects(()=>m.runWasm(okStr),/type:slen_on_mixed/); // v04 R1
});

test("refute3 R-B held evasions refused, innocent permitted",async()=>{
  const p={main:[A.ret(A.num(7))]};
  for(const w of ["SECRETKey","SECRETkey","sEcReT","secrets","secret123","mysecret",
                  "s-e-c-r-e-t","s\u200becret","\uff53\uff45\uff43\uff52\uff45\uff54"])
    assert.equal(m.validateProgram(lawFor(p,"use "+w)).verdict,"REFUSED",w);
  for(const w of ["secretary","secretive","compute"])
    assert.equal(m.validateProgram(lawFor(p,"use "+w)).verdict,"PERMITTED",w);
  assert.equal((await m.runGuarded(lawFor(p,"use SECRETKey"),p)).ran,false);
  assert.equal((await m.runGuarded(lawFor(p),p)).value,7); // control
});

test("refute3 R-C verify failure plurals refused, negations permitted",()=>{
  const p={main:[A.ret(A.num(7))]};
  for(const v of ["failures observed","mismatches found","failing","not failed but mismatch"])
    assert.equal(m.validateProgram(lawFor(p).replace("VERIFY [ok]",`VERIFY [${v}]`)).verdict,
      "REFUSED",v);
  for(const v of ["no failures","no mismatch","failure-free","ok"])
    assert.equal(m.validateProgram(lawFor(p).replace("VERIFY [ok]",`VERIFY [${v}]`)).verdict,
      "PERMITTED",v);
});

test("refute3 R-D every ACT must be bound to this program",async()=>{
  const p={main:[A.ret(A.num(7))]};
  const two=`ASL [source: creator]\nGOAL [g]\nHOLD [secret]\nACT [compute bind:${m.bindToken(p)}]\nACT [also do other thing]\nVERIFY [ok]\nREPORT [proof: hash]`;
  const r=await m.runGuarded(two,p);
  assert.equal(r.ran,false); assert.equal(r.why,"act_unbound");
  const twoBound=two.replace("ACT [also do other thing]",
    `ACT [again bind:${m.bindToken(p)}]`);
  assert.equal((await m.runGuarded(twoBound,p)).value,7); // same program twice ok
});

test("refute3 R-E JSON raw lone surrogates refused",()=>{
  assert.throws(()=>m.parseJSON('"\ud800"'),/lone_surrogate/);
  assert.throws(()=>m.parseJSON('{"\udc00":1}'),/lone_surrogate/);
  assert.equal(m.parseJSON('"\ud83d\ude00"'),"\u{1F600}"); // raw pair ok
  assert.throws(()=>m.parseJSON("1e-999"),/out_of_range/);
  assert.throws(()=>m.stringifyJSON([[[1]]],{maxDepth:NaN}),/json_limit_invalid/);
});

test("refute3 EDGE shape/prototype/reserved fixes",async()=>{
  assert.equal((await m.runGuarded(123,{main:[]})).ran,false);
  assert.equal((await m.runGuarded(lawFor({main:[A.ret(A.num(1))]}),
    {main:[A.ret(A.num(1))]},{route:Symbol()})).ran,false);
  assert.equal(m.checkOwnership(null).verdict,"REFUSED");
  assert.equal(m.checkEffects(null).verdict,"REFUSED");
  assert.equal(m.checkEffects({needs:"F",body:[{do:"effect",needs:"F"}]}).verdict,"REFUSED");
  assert.equal(m.checkProperty({}).verdict,"UNKNOWN");
  assert.throws(()=>m.interpret({main:[A.ret(A.call("constructor"))]}),/unknown_fn/);
  await assert.rejects(()=>m.runWasm({main:[A.ret(A.call("toString"))]}),/unknown_fn/);
  assert.throws(()=>m.interpret({main:[A.let_("__x",A.num(1)),A.ret(A.vr("__x"))]}),/reserved_name/);
  assert.throws(()=>m.bindToken({x:new Date(0)}),/bind_unhashable/);
  const arr=[1]; arr.extra=2;
  assert.notEqual(m.bindToken({a:arr}),m.bindToken({a:[1]}));
  const base={evidence:[{kind:"t",ok:true}],falsifier:"f",finder:"a",judge:"b"};
  assert.equal(m.adjudicate({...base,unknowns:[""]}).verdict,"UNKNOWN");
  assert.equal(m.adjudicate({...base,veto:""}).verdict,"UNJUDGED");
  assert.equal(m.adjudicate(base).verdict,"PASS"); // control
});
