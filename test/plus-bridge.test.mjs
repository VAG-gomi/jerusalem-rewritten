// Plus-into-bridge tests (CARD-PLUS.md bars B1-B4).
import test from "node:test"; import assert from "node:assert";
import * as m from "../src/index.mjs";
const GOOD=`ASL [source: creator]\nGOAL [sum]\nHOLD [secret]\nACT [compute sum]\nVERIFY [same answer]\nREPORT [proof: hash]`;

test("B4 version plain: bridge 0.4.0-candidate, Plus organ 0.15.0",()=>{
  const b=m.createBridge({name:"studio"});
  assert.equal(m.VERSION,"0.4.0-candidate"); assert.equal(b.version,m.VERSION);
  assert.equal(m.PLUS_VERSION,"0.15.0"); assert.equal(b.plusVersion,"0.15.0");
  assert.equal(b.plus.version,"0.15.0"); assert.equal(m.plus.VERSION,"0.15.0");
  assert.throws(()=>m.createBridge({name:"x",bogus:1}),/unrecognized/);
});

test("B4 guarded Wasm through bridge; held ACT never runs",async()=>{
  const b=m.createBridge({name:"studio"});
  const src="return 3+4;";
  const law=GOOD.replace("ACT [compute sum]",`ACT [compute sum bind:${m.bindForSource(src)}]`);
  assert.equal((await b.runSyntax(law,src)).value,7);
  assert.equal((await b.runSyntax(law.replace("compute sum","use secret"),src)).ran,false);
  assert.equal((await b.runSyntax(GOOD,src)).why,"bind_required");
});

test("B3/B4 HOLD detector: unproven guard action detained, proven runs",async()=>{
  const b=m.createBridge({name:"studio"}); let ran=0;
  const held=await b.guard("save",()=>++ran,()=>({for:"save",claim:"c",evidence:[],falsifier:"f"}));
  assert.equal(held.ran,false); assert.equal(ran,0); assert.equal(b.plus.detention.isHeld("save"),true);
  const ok=await b.guard("save",()=>++ran,()=>({for:"save",claim:"c",
    evidence:[{kind:"round-trip",ok:true}],falsifier:"reload differs"}));
  assert.equal(ok.ran,true); assert.equal(ran,1);
});

test("B3 claims detector: prose/load-bearing UNKNOWN never PASS",()=>{
  const b=m.createBridge({name:"studio"});
  assert.notEqual(b.plus.adjudicate({claim:"fast",evidence:["trust me"],falsifier:"x"}).verdict,"PASS");
  assert.equal(b.plus.adjudicate({claim:"c",evidence:[{kind:"t",ok:true}],falsifier:"x",
    unknowns:[{question:"phone?",loadBearing:true}]}).verdict,"UNKNOWN");
  assert.equal(b.plus.adjudicate(null).verdict,"UNKNOWN");
  assert.equal(b.plus.huntSafety("nope").verdict,"UNKNOWN"); // malformed probe abstains
  assert.equal(b.plus.huntLogic(null,null).verdict,"UNKNOWN");
});

test("B3 huntAll UNKNOWN prompt via bridge + leash registration",async()=>{
  const b=m.createBridge({name:"studio"});
  const r=await b.huntAll({});
  assert.equal(r.verdict,"UNKNOWN"); assert.equal(r.detained,true);
  assert.match(r.nextPrompt,/Resolve UNKNOWN/); assert.ok(r.unknowns.length>0);
  assert.ok(b.plus.unknowns.open().length>0);
  const noOracle=await b.huntAll({source:"function f(x){ return x+1; }"});
  assert.equal(noOracle.oracleRan,false); assert.match(noOracle.nextPrompt,/Resolve UNKNOWN/);
  const bad=await b.huntAll({source:"function clamp(v){ return v; }",
    specText:"clamp caps at 3",oracle:{fn:"clamp",cases:[{input:[5],expect:3}]}});
  assert.equal(bad.verdict,"FINDINGS"); assert.match(bad.nextPrompt,/Fix \+ re-verify/);
});

test("B2 controls executed through bridge",async()=>{
  const b=m.createBridge({name:"studio"});
  const c=await b.allBugsControls();
  assert.equal(c.pass,true,JSON.stringify(c.detail));
  assert.equal(c.badFound,10); assert.equal(c.goodFlagged,0);
  const bc=b.plus.runBuiltinControls();
  assert.equal(bc.pass,true,JSON.stringify(bc));
});

test("refuter REAL-1: THEORETICAL counted REAL cannot pass claim gate",async()=>{
  const b=m.createBridge({name:"studio"}); const src="return 7;";
  const law=GOOD.replace("ACT [compute sum]",`ACT [compute sum bind:${m.bindForSource(src)}]`);
  const claim={finder:"f",judge:"j",evidence:[{kind:"t",ok:true}],falsifier:"x",
    claimClass:"THEORETICAL",countedAs:"REAL"};
  const r=await b.runSyntax(law,src,{claim});
  assert.equal(r.ran,false); assert.notEqual(r.adjudication.verdict,"PASS");
  const good={finder:"f",judge:"j",evidence:[{kind:"t",ok:true}],falsifier:"x"};
  assert.equal((await b.runSyntax(law,src,{claim:good})).value,7); // control
});

test("refuter REAL-2: getter claim/options abstain ran:false, never throw",async()=>{
  const b=m.createBridge({name:"studio"}); const src="return 7;";
  const law=GOOD.replace("ACT [compute sum]",`ACT [compute sum bind:${m.bindForSource(src)}]`);
  const evilClaim={get finder(){throw new Error("boom")}};
  assert.equal((await b.runSyntax(law,src,{claim:evilClaim})).ran,false);
  assert.equal((await b.runSyntax(law,src,{get claim(){throw new Error("boom")}})).ran,false);
  assert.equal((await b.runSyntax(law,src,{get route(){throw new Error("boom")}})).ran,false);
  assert.equal((await m.runGuarded(law,m.parseSource(src),{claim:evilClaim})).ran,false);
});

test("refuter EDGE-1/2/3: named detention blocks compute; bound not leash UNKNOWN; accessor arg refused",async()=>{
  const b=m.createBridge({name:"studio"}); const src="return 7;";
  const law=GOOD.replace("ACT [compute sum]",`ACT [compute sum bind:${m.bindForSource(src)}]`);
  b.plus.detention.hold("compute",null,"owner freeze");
  assert.equal((await b.runSyntax(law,src,{action:"compute"})).ran,false);
  assert.equal((await b.runSyntax(law,src)).value,7); // unnamed: law+bind only, named bound
  const b2=m.createBridge({name:"t"});
  const r=await b2.huntAll({source:"function clamp(v){ return Math.min(v,3); }",
    specText:"clamp caps at 3",oracle:{fn:"clamp",cases:[{input:[5],expect:3}]}});
  assert.equal(r.verdict,"NO_FINDINGS_BOUNDED");
  assert.equal(b2.plus.unknowns.open().length,0); // coverage bound kept in result, not leash
  assert.ok(r.unknowns.some(u=>u.loadBearing===false));
  assert.throws(()=>m.createBridge({get name(){throw new Error("boom")}}),/createBridge/);
});
