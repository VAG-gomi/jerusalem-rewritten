import test from "node:test"; import assert from "node:assert";
import * as m from "../src/index.mjs"; const A=m.ast;
const bothEq=async p=>{ const w=(await m.runWasm(p)).value;
  assert.equal(w,m.interpret(p).value); return w; };
test("re-refute R1 truthiness 2^32 both routes",async()=>{
  assert.equal(await bothEq({main:[A.ret(A.bin("&&",A.num(4294967296),A.num(1)))]}),1);
  assert.equal(await bothEq({main:[A.let_("x",A.num(0)),
    A.if_(A.num(4294967296),[A.set("x",A.num(7))],[A.set("x",A.num(9))]),A.ret(A.vr("x"))]}),7);
  assert.equal(await bothEq({main:[A.let_("i",A.num(0)),
    A.while_(A.bin("&&",A.bin("<",A.vr("i"),A.num(3)),A.num(4294967296)),
      [A.set("i",A.bin("+",A.vr("i"),A.num(1)))]),A.ret(A.vr("i"))]}),3);
});
test("re-refute R2 branch-declared traps both routes",async()=>{
  const p={main:[A.if_(A.num(0),[A.let_("x",A.num(7))]),A.ret(A.vr("x"))]};
  assert.throws(()=>m.interpret(p),/unbound:x/);
  await assert.rejects(()=>m.runWasm(p));
  const q={main:[A.if_(A.num(0),[A.arr("a",10)]),A.push("a",A.num(5)),A.ret(A.len("a"))]};
  assert.throws(()=>m.interpret(q),/push_type/);
  await assert.rejects(()=>m.runWasm(q));
  // control: branch taken defines it
  assert.equal(await bothEq({main:[A.if_(A.num(1),[A.let_("x",A.num(7))]),A.ret(A.vr("x"))]}),7);
});
test("re-refute R3/R6 cap travels, push-to-param both routes",async()=>{
  const p={funcs:{f:{params:[],body:[A.arr("a",100),A.ret(A.num(0))]}},
    main:[A.arr("a",2),A.push("a",A.num(1)),A.push("a",A.num(2)),
      A.let_("x",A.call("f")),A.push("a",A.num(3)),A.ret(A.len("a"))]};
  assert.throws(()=>m.interpret(p),/array_capacity/);
  await assert.rejects(()=>m.runWasm(p));
  assert.equal(await bothEq({funcs:{f:{params:["p"],body:[A.push("p",A.num(99)),A.ret(A.len("p"))]}},
    main:[A.arr("a",10),A.push("a",A.num(1)),A.let_("x",A.call("f",A.vr("a"))),
      A.ret(A.bin("+",A.bin("*",A.vr("x"),A.num(1000)),A.get("a",A.num(1))))]}),2099);
});
test("re-refute R4/R5 type confusion + arity refused both",async()=>{
  assert.throws(()=>m.compileToWasm({main:[A.let_("a",A.num(5)),A.ret(A.len("a"))]}),/type:len_on_num/);
  assert.throws(()=>m.interpret({main:[A.let_("a",A.num(5)),A.ret(A.len("a"))]}),/len_type/);
  assert.throws(()=>m.compileToWasm({main:[A.arr("a",10),A.let_("a",A.num(1024)),
    A.push("a",A.num(1)),A.ret(A.num(0))]}),/type:push_on_(num|mixed)/);
  const arity={funcs:{f:{params:["x"],body:[A.ret(A.vr("x"))]}},
    main:[A.ret(A.call("f",A.num(7),A.num(99)))]};
  assert.throws(()=>m.interpret(arity),/arity/);
  assert.throws(()=>m.compileToWasm(arity),/arity/);
  assert.throws(()=>m.compileToWasm({funcs:{f:{params:["x","x"],body:[A.ret(A.vr("x"))]}},
    main:[A.ret(A.call("f",A.num(1),A.num(2)))]}),/duplicate_param/);
  assert.throws(()=>m.compileToWasm({funcs:{__main:{params:[],body:[A.ret(A.num(1))]}},
    main:[A.ret(A.num(0))]}),/reserved_fn_name/);
  assert.throws(()=>m.compileToWasm({main:[A.ret(A.bin("<<",A.num(1),A.num(2)))]}),/bad_op/);
});
test("re-refute R7-R10 ownership view/linear holes closed",()=>{
  const R=ops=>m.checkOwnership(ops).verdict;
  assert.equal(R([{op:"let",name:"x"},{op:"let",name:"y"},{op:"move",name:"x"},
    {op:"view",name:"x",of:"y"},{op:"use",name:"x"}]),"REFUSED");
  assert.equal(R([{op:"let",name:"f",linear:true},{op:"view",name:"f",of:"f"}]),"REFUSED");
  assert.equal(R([{op:"let",name:"v"},{op:"view",name:"w",of:"v"},{op:"view",name:"u",of:"w"},
    {op:"endview",name:"w"},{op:"mutate",name:"v"},{op:"use",name:"u"}]),"REFUSED");
  assert.equal(R([{op:"let",name:"v"},{op:"view",name:"w",of:"v"},
    {op:"endview",name:"w"},{op:"use",name:"w"}]),"REFUSED");
  assert.equal(R([{op:"let",name:"f",linear:true},{op:"view",name:"w",of:"f"},
    {op:"consume",name:"f"},{op:"use",name:"w"}]),"REFUSED");
  assert.equal(R([{op:"let",name:"f",linear:true},{op:"consume",name:"f"},
    {op:"view",name:"w",of:"f"}]),"REFUSED");
  assert.equal(R([{op:"let",name:"x"},{op:"move",name:"x"},
    {op:"linear",name:"x"},{op:"consume",name:"x"}]),"REFUSED");
  assert.equal(R([{op:"let",name:"v"},{op:"view",name:"w",of:"v"},{op:"mutate",name:"w"}]),"REFUSED");
  // controls still permitted
  assert.equal(R([{op:"let",name:"v"},{op:"view",name:"w",of:"v"},{op:"use",name:"w"},
    {op:"endview",name:"w"},{op:"mutate",name:"v"}]),"PERMITTED");
  assert.equal(R([{op:"let",name:"f",linear:true},{op:"consume",name:"f"}]),"PERMITTED");
});
test("re-refute R11/R12 proof type-confusion + values bound",()=>{
  const t=new m.ProofTrace();
  assert.throws(()=>t.record("push",["x".repeat(100000)]),/not_string/);
  assert.throws(()=>t.record("push",{length:1,toString:()=>"y".repeat(50000)}),/not_string/);
  assert.throws(()=>new m.ProofTrace("fulll"),/proof_mode_unknown/);
  const a=m.interpret({main:[A.let_("x",A.num(1)),A.set("x",A.num(111)),A.ret(A.vr("x"))]});
  const b=m.interpret({main:[A.let_("x",A.num(2)),A.set("x",A.num(999)),A.ret(A.vr("x"))]});
  assert.notEqual(a.proof.hash,b.proof.hash);
  const c1=new m.ProofTrace("full"); c1.record("a|b","c");
  const c2=new m.ProofTrace("full"); c2.record("a","b|c");
  assert.notEqual(c1.verdict().hash,c2.verdict().hash);
});
test("re-refute R13/R14 + EDGE shape fixes",async()=>{
  const base={evidence:[{kind:"t",ok:true}],falsifier:"f",finder:"a",judge:"b"};
  assert.equal(m.adjudicate({...base,classification:" THEORETICAL "}).counted,false);
  assert.equal(m.adjudicate({...base,unknowns:[123]}).verdict,"UNKNOWN");
  assert.equal(m.adjudicate({...base,finder:"a\u200b",judge:"a"}).verdict,"REFUSED");
  assert.equal(m.adjudicate(null).verdict,"UNJUDGED");
  assert.equal(m.headline([{class:"real"},{class:"REAL "},{class:"edge"}]),
    "2 REAL + 1 EDGE + 0 hypotheses");
  const empty="ASL [source: creator]\nGOAL []\nHOLD [secret]\nACT []\nVERIFY []\nREPORT [proof: hash]";
  assert.equal(m.validateProgram(empty).verdict,"REFUSED");
  assert.equal(m.validateProgram(empty.replace("source: creator","source: creator source: external")
    .replace("GOAL []","GOAL [g]").replace("ACT []","ACT [a]").replace("VERIFY []","VERIFY [v]")).verdict,"REFUSED");
  const GOOD="ASL [source: creator]\nGOAL [g]\nHOLD [secret]\nACT [compute]\nVERIFY [ok]\nREPORT [proof: hash]";
  assert.equal(m.validateProgram(GOOD.replace("ACT [compute]","STOP [halt]\nACT [compute]")).verdict,"REFUSED");
  assert.equal(m.validateProgram(GOOD.replace("VERIFY [ok]","VERIFY [failed mismatch]")).verdict,"REFUSED");
  assert.equal(m.validateProgram(GOOD.replace("ACT [compute]","DELEGATE [give secret away]\nACT [compute]")).verdict,"REFUSED");
  assert.equal(m.checkProperty({seed:1,trials:0,gen:r=>1,prop:x=>false}).verdict,"UNKNOWN");
  assert.notEqual(m.rng(0)(),m.rng(1)());
  assert.equal(m.checkEffects({needs:[],fails:[],body:[{do:"catch",error:"Io",surfaces:true}]}).verdict,"REFUSED");
  assert.equal(m.checkEffects({needs:[],fails:[],body:[{do:"try",needs:"Fs",body:[]}]}).verdict,"REFUSED");
  // long array name no longer breaks interp proof
  const long={main:[A.arr("a".repeat(200),10),A.push("a".repeat(200),A.num(1)),
    A.ret(A.len("a".repeat(200)))]};
  assert.equal(await bothEq(long),1);
});
