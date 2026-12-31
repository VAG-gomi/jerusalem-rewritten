import test from "node:test"; import assert from "node:assert";
import * as m from "../src/index.mjs"; const A=m.ast;
const both=async p=>{ p=m.withStdlib(p);
  const w=(await m.runWasm(p)).value; assert.equal(w,m.interpret(p).value); return w; };
test("R4 stdlib differential seeded >=30 + exact oracles",async()=>{
  const r=m.rng(1234); let n=0;
  for(let c=0;c<40;c++){ const a=Math.floor(r()*2000)-1000, b=Math.floor(r()*200)-100;
    const p={main:[A.ret(A.bin("+",A.call("std_gcd",A.num(a),A.num(b)),
      A.bin("*",A.call("std_clamp",A.num(a),A.num(-50),A.num(50)),A.num(1000))))]};
    assert.equal(await both(p), m.interpret(m.withStdlib(p)).value); n++; }
  assert.equal(n,40);
  assert.equal(await both({main:[A.ret(A.call("std_powi",A.num(3),A.num(10)))]}),59049);
  assert.equal(await both({main:[A.ret(A.call("std_gcd",A.num(-48),A.num(36)))]}),12);
  assert.equal(await both({main:[A.arr("a",8),A.push("a",A.num(5)),A.push("a",A.num(-2)),
    A.push("a",A.num(9)),A.ret(A.bin("+",A.call("std_sum",A.vr("a")),
      A.bin("*",A.call("std_maxarr",A.vr("a")),A.num(100))))]}),912);
  assert.equal(await both({main:[A.arr("a",8),A.push("a",A.num(5)),A.push("a",A.num(-2)),
    A.ret(A.bin("+",A.call("std_countpos",A.vr("a")),
      A.bin("*",A.call("std_contains",A.vr("a"),A.num(-2)),A.num(10))))]}),11);
  assert.equal(await both({main:[A.ret(A.call("std_sign",A.num(-9)))]}),-1);
  assert.equal(await both({main:[A.ret(A.call("std_abs",A.num(-9)))]}),9);
});
test("R4 stdlib traps both routes + collision refused + controls",async()=>{
  const bad=[{main:[A.ret(A.call("std_powi",A.num(2),A.num(-1)))]},
             {main:[A.arr("a",4),A.ret(A.call("std_maxarr",A.vr("a")))]},
             {main:[A.ret(A.call("std_clamp",A.num(1),A.num(5),A.num(2)))]}];
  for(const p of bad){ const q=m.withStdlib(p);
    assert.throws(()=>m.interpret(q),/trap:/);
    await assert.rejects(()=>m.runWasm(q)); }
  assert.throws(()=>m.withStdlib({funcs:{std_min:{params:[],body:[]}},main:[]}),
    /stdlib_collision/);
  assert.ok(m.STDLIB_NAMES.length>=10);
  // control: empty sum/count are 0, not traps
  assert.equal(await both({main:[A.arr("a",4),A.ret(A.call("std_sum",A.vr("a")))]}),0);
});
