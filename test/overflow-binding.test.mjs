import test from "node:test"; import assert from "node:assert";
import * as m from "../src/index.mjs"; const A=m.ast;
test("R5 overflow traps BOTH routes, boundary controls exact",async()=>{
  const over=[
    A.bin("+",A.num(9223372036854775807n),A.num(1)),
    A.bin("-",A.num(-9223372036854775808n),A.num(1)),
    A.bin("*",A.num(3037000500),A.num(3037000500)),
    A.bin("*",A.num(-9223372036854775808n),A.num(-1)),
    A.bin("*",A.num(-1),A.num(-9223372036854775808n)),
    A.bin("/",A.num(-9223372036854775808n),A.num(-1)),
    A.bin("+",A.num(-9223372036854775808n),A.num(-1)),
    A.bin("-",A.num(9223372036854775807n),A.num(-1)),
  ];
  for(const e of over){ const p={main:[A.ret(e)]};
    assert.throws(()=>m.interpret(p),/integer_overflow_i64/);
    await assert.rejects(()=>m.runWasm(p)); }
  const fits=[
    [A.bin("+",A.num(9223372036854775807n),A.num(0)),"9223372036854775807"],
    [A.bin("*",A.num(3037000499),A.num(3037000499)),"9223372030926249001"],
    [A.bin("%",A.num(-9223372036854775808n),A.num(-1)),"0"],
    [A.bin("+",A.num(9007199254740991),A.num(2)),"9007199254740993"],
    [A.bin("-",A.num(-9223372036854775808n),A.num(0)),"-9223372036854775808"],
  ];
  for(const [e,exp] of fits){ const p={main:[A.ret(e)]};
    assert.equal(m.interpret(p).valueStr,exp);
    assert.equal((await m.runWasm(p)).valueStr,exp); }
  // literal discipline both routes
  assert.throws(()=>m.interpret({main:[A.ret(A.num(2**60))]}),/non_exact_num/);
  assert.throws(()=>m.compileToWasm({main:[A.ret(A.num(2**60))]}),/non_exact_num/);
  assert.throws(()=>m.interpret({main:[A.ret(A.num(2n**63n))]}),/num_out_of_i64/);
  assert.throws(()=>m.compileToWasm({main:[A.ret(A.num(2n**63n))]}),/num_out_of_i64/);
  // stdlib abs(MIN) traps both (checked sub)
  const absMin=m.withStdlib({main:[A.ret(A.call("std_abs",A.num(-9223372036854775808n)))]});
  assert.throws(()=>m.interpret(absMin),/integer_overflow_i64/);
  await assert.rejects(()=>m.runWasm(absMin));
});
test("R5 binding: mismatch/missing/ambiguous refused, match runs, held tokens",async()=>{
  const p={main:[A.ret(A.num(7))]}, q={main:[A.ret(A.num(8))]};
  const law=b=>`ASL [source: creator]\nGOAL [g]\nHOLD [secret]\nACT [compute bind:${b}]\nVERIFY [ok]\nREPORT [proof: hash]`;
  assert.equal((await m.runGuarded(law(m.bindToken(p)),p)).value,7);
  assert.equal((await m.runGuarded(law(m.bindToken(p)),q)).why,"bind_mismatch");
  assert.equal((await m.runGuarded(law(m.bindToken(p)).replace(/ bind:[0-9a-f]+/,""),p)).why,"bind_required");
  assert.equal((await m.runGuarded(law(m.bindToken(p)+" bind:"+m.bindToken(p)),p)).why,"bind_ambiguous");
  // canonical: key order does not change token, value change does
  assert.equal(m.bindToken({main:[{t:"return",e:{t:"num",v:7}}]}),
               m.bindToken({main:[{e:{v:7,t:"num"},t:"return"}]}));
  assert.notEqual(m.bindToken(p),m.bindToken(q));
  for(const w of ["use secret_key","use secretKey","use SECRET-KEY","use secret"])
    assert.equal(m.validateProgram(law(m.bindToken(p)).replace("compute",w)).verdict,"REFUSED",w);
  assert.equal(m.validateProgram(law(m.bindToken(p)).replace("compute","use secretary")).verdict,"PERMITTED");
  // structured trap through bridge
  const trapP={main:[A.ret(A.bin("/",A.num(1),A.num(0)))]};
  const r=await m.runGuarded(law(m.bindToken(trapP)),trapP);
  assert.equal(r.ran,true); assert.equal(r.trapped,true); assert.match(r.error,/div_by_zero|unreachable/);
});
