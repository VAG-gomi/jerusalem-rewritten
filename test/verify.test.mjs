import test from "node:test"; import assert from "node:assert";
import * as m from "../src/index.mjs"; const A=m.ast;
const chain=n=>{ const t=new m.ProofTrace("full");
  for(let i=0;i<n;i++) t.record("push",`len=${i+1} v=n${i}`); return t.export(); };
test("R6 verifier: genuine chains 0/1/1000 verify (controls)",()=>{
  for(const n of [0,1,1000]){ const e=chain(n);
    assert.equal(m.verifyProof(e,{expectedHead:e.head}).verdict,"VERIFIED",`n=${n}`);
    assert.equal(m.verifyProof(e).verdict,"CONSISTENT",`unanchored n=${n}`); }
  // interpreter full-trace export verifies end to end
  const r=m.interpret({main:[A.arr("a",4),A.push("a",A.num(5)),A.ret(A.len("a"))]},
    {traceMode:"full"});
  assert.equal(m.verifyProof(r.trace.export(),
    {expectedHead:r.proof.hash,expectedSteps:r.proof.steps}).verdict,"VERIFIED");
});
test("R6 verifier: >=6 tamper classes refused, summary UNVERIFIABLE",()=>{
  const good=chain(5);
  const tamper=[
    e=>{e.entries[2].summary="len=3 v=n999";},          // value tamper
    e=>{e.entries[1].kind="set";},                       // kind tamper
    e=>{e.entries[3].hash="0".repeat(64);},              // hash tamper
    e=>{[e.entries[1],e.entries[2]]=[e.entries[2],e.entries[1]];}, // reorder
    e=>{e.entries.pop(); e.steps--;},                    // truncate, keep head
    e=>{e.head="f".repeat(64);},                         // forged head
    e=>{e.entries.splice(2,1); e.steps--;},              // delete middle (gap)
    e=>{e.entries[0].summary="x".repeat(500);},          // unbounded summary
    e=>{e.steps=99;},                                    // steps lie
  ];
  for(const fn of tamper){ const e=structuredClone(good); fn(e);
    assert.equal(m.verifyProof(e).verdict,"REFUSED",JSON.stringify(e).slice(0,80)); }
  assert.equal(m.verifyProof(good,{expectedHead:"a".repeat(64)}).verdict,"REFUSED");
  assert.equal(m.verifyProof(good,{expectedSteps:4}).verdict,"REFUSED");
  const summary=new m.ProofTrace("summary"); summary.record("let","x=n1");
  assert.equal(m.verifyProof(summary.export()).verdict,"UNVERIFIABLE");
  assert.equal(m.verifyProof(null).verdict,"REFUSED");
  assert.equal(m.verifyProof({mode:"full",entries:"nope"}).verdict,"UNVERIFIABLE");
});
