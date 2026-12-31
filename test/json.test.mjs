import test from "node:test"; import assert from "node:assert";
import * as m from "../src/index.mjs";
test("R3 JSON round-trip seeded >=30 + canonical hash stable",()=>{
  const r=m.rng(7);
  const gen=d=>{ const k=r();
    if(d>3||k<0.3) return [null,true,false,42,-7,3.5,"héllo 世界","",0][Math.floor(r()*9)];
    if(k<0.65) return Array.from({length:Math.floor(r()*4)},()=>gen(d+1));
    const o={}; for(let j=0;j<Math.floor(r()*4);j++) o["k"+j+"_"+Math.floor(r()*100)]=gen(d+1); return o; };
  for(let c=0;c<40;c++){ const v=gen(0);
    assert.deepEqual(m.parseJSON(m.stringifyJSON(v)),v,`case ${c}`); }
  assert.equal(m.jsonSummary({b:1,a:[2]}).hash,m.jsonSummary({a:[2],b:1}).hash);
  assert.equal(m.parseJSON('{"__proto__":{"polluted":true}}').__proto__.polluted,true);
  assert.equal({}.polluted,undefined); // no prototype pollution
  const t=new m.ProofTrace("full"); m.recordJSON(t,{a:[1,2,3]});
  assert.ok(t.verdict().bytesPerStep<64);
});
test("R3 JSON refusals >=8 + good controls",()=>{
  const bad=['{"a":1,"a":2}',            // duplicate key
    '{"a":1} garbage', '[1,2,]', '{"a":01}', '"lone\\ud800"',
    '"ctrl\u0001char"', '9007199254740993', '[[]'.repeat(40)+']'.repeat(40),
    '{"a":}', 'tru', '"bad\\xescape"', '1e999'];
  for(const b of bad) assert.throws(()=>m.parseJSON(b),/json_|duplicate|lone|control|trailing/,b);
  assert.throws(()=>m.parseJSON('"'+'x'.repeat(70000)+'"'),/json_too_large/);
  assert.throws(()=>m.stringifyJSON({x:undefined}),/unstringifiable/);
  assert.throws(()=>m.stringifyJSON({x:NaN}),/not_finite/);
  const circ={}; circ.self=circ;
  assert.throws(()=>m.stringifyJSON(circ),/circular/);
  // controls known-good not refused
  for(const g of ['null','true','-0.5e2','"\\ud83d\\ude00"','{"a":[1,{"b":"c"}]}','[]','{}'])
    assert.doesNotThrow(()=>m.parseJSON(g),g);
  assert.equal(m.parseJSON('"\\ud83d\\ude00"'),"😀");
});
