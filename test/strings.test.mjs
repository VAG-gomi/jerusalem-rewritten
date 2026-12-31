import test from "node:test"; import assert from "node:assert";
import * as m from "../src/index.mjs"; const A=m.ast;
test("R2 strings: differential interp==wasm seeded >=30",async()=>{
  const pool=["","a","hello","héllo","世界","aé世b","xyz 123","𝄞music","tab\tNL\n","quote\"back\\"];
  const r=m.rng(99); let n=0;
  for(let c=0;c<40;c++){ const a=pool[Math.floor(r()*pool.length)], b=pool[Math.floor(r()*pool.length)];
    const p={main:[A.let_("s",A.scat(A.str(a),A.str(b))),
      A.ret(A.bin("+",A.slen(A.vr("s")),A.bin("*",A.seq(A.vr("s"),A.str(a+b)),A.num(10000))))]};
    assert.equal((await m.runWasm(p)).value,m.interpret(p).value,`case ${c}`); n++; }
  assert.equal(n,40);
  // byte access multibyte: é = 0xC3 0xA9
  const q={main:[A.ret(A.bin("+",A.sget(A.str("é"),A.num(0)),A.bin("*",A.sget(A.str("é"),A.num(1)),A.num(1000))))]};
  assert.equal(m.interpret(q).value,0xC3+0xA9*1000);
  assert.equal((await m.runWasm(q)).value,0xC3+0xA9*1000);
  // string through function param/return + array of strings
  const f={funcs:{id:{params:["s"],body:[A.ret(A.scat(A.vr("s"),A.str("!")))]}},
    main:[A.arr("a",4),A.push("a",A.call("id",A.str("hi"))),A.ret(A.slen(A.get("a",A.num(0))))]};
  assert.equal(m.interpret(f).value,3); assert.equal((await m.runWasm(f)).value,3);
});
test("R2 strings: traps both routes + controls",async()=>{
  const oob={main:[A.ret(A.sget(A.str("abc"),A.num(3)))]};
  assert.throws(()=>m.interpret(oob),/bounds_check/);
  await assert.rejects(()=>m.runWasm(oob));
  const neg={main:[A.ret(A.sget(A.str("abc"),A.num(-1)))]};
  assert.throws(()=>m.interpret(neg),/bounds_check/);
  await assert.rejects(()=>m.runWasm(neg));
  // capacity: concat beyond MAX_STR_BYTES traps both (literal itself under cap)
  const big="x".repeat(200000);
  const cap={main:[A.ret(A.slen(A.scat(A.str(big),A.str(big))))]};
  assert.throws(()=>m.interpret(cap),/str_capacity/);
  await assert.rejects(()=>m.runWasm(cap));
  // type misuse refused both
  assert.throws(()=>m.interpret({main:[A.ret(A.slen(A.num(3)))]}),/slen_type/);
  assert.throws(()=>m.compileToWasm({main:[A.ret(A.slen(A.num(3)))]}),/type:slen_on_num/);
  assert.throws(()=>m.interpret({main:[A.let_("s",A.str("x")),A.ret(A.len("s"))]}),/len_type/);
  assert.throws(()=>m.compileToWasm({main:[A.let_("s",A.str("x")),A.ret(A.len("s"))]}),/type:len_on_string/);
  // controls known-good clear, known-bad caught
  assert.equal(m.strEq("aé","aé"),1); assert.equal(m.byteLen("é"),2);
  assert.throws(()=>m.byteAt("ab",2),/bounds_check/);
  assert.throws(()=>m.normalizeStr("x".repeat(m.MAX_STR_BYTES+1)),/str_capacity/);
});
