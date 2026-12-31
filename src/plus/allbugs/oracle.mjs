// Jerusalem Plus allbugs layer2 — spec-oracle probe harness (zero deps)
// Host supplies the spec; Plus produces the evidence. Without a spec,
// logic is UNKNOWN (bound), never "clean". Probes run in node:vm with a
// timeout so a hanging target cannot hang the hunt.
import vm from "node:vm";
const F = (kind, rule, evidence, cls="REAL") => ({kind, rule, line:0, evidence:String(evidence).slice(0,180), class:cls, layer:"oracle"});
const eq = (a,b) => JSON.stringify(a)===JSON.stringify(b);

// spec shape (all optional except fn):
// { fn:"clampJoint",
//   cases:[{input:[...], expect} | {input:[...], expectThrow:true}],
//   property:"(out,input)=>bool",          // checked on cases + boundary mutations
//   invariant:"(out,input)=>bool",         // same, labelled invariant
//   roundtrip:{encode:"saveScene",decode:"loadScene",samples:[...]},
//   metamorphic:[{name, relation:"(fn,input)=>bool", inputs:[[...],...]}],
//   pure:true }  // determinism: same input twice => same output; arg mutation check
export function probeSpec(source, spec) {
  if (!spec || !spec.fn && !spec.roundtrip) return {findings:[], ran:false, bound:"no spec supplied: logic UNKNOWN, not clean"};
  const out = [];
  const names = [spec.fn, spec.roundtrip?.encode, spec.roundtrip?.decode].filter(Boolean);
  const ctx = vm.createContext(Object.create(null));
  for (const g of ["URL","URLSearchParams","TextEncoder","TextDecoder","atob","btoa",
    "structuredClone","queueMicrotask","AbortController","Blob","Headers","performance","crypto"])
    if (typeof globalThis[g] !== "undefined") ctx[g] = globalThis[g];
  ctx.console = {log(){},warn(){},error(){}};
  let fns;
  try {
    const script = new vm.Script(
      `${source}\n;({${names.map(n=>`${JSON.stringify(n)}: typeof ${n}!=="undefined"?${n}:undefined`).join(",")}})`,
      {filename:"target.js"});
    fns = script.runInContext(ctx, {timeout:1000});
  } catch(e) {
    return {findings:[F("logic","oracle-load-failed",String(e.message||e),"EDGE")], ran:false,
      bound:"target did not load under oracle: logic UNKNOWN"};
  }
  const call = (fn, args) => { // timeout-guarded via vm trampoline
    ctx.__fn = fn; ctx.__args = args;
    return new vm.Script("__fn(...__args)").runInContext(ctx, {timeout:500});
  };
  const evalFn = expr => { try { return new vm.Script(`(${expr})`).runInContext(ctx,{timeout:500}); } catch { return null; } };
  const fn = spec.fn ? fns[spec.fn] : null;
  if (spec.fn && typeof fn!=="function")
    return {findings:[F("logic","oracle-fn-missing",spec.fn+" not defined by target","EDGE")], ran:false, bound:"spec fn missing: UNKNOWN"};

  const checkers = [];
  const domain = spec.domain ? evalFn(spec.domain) : null; // (input)=>bool valid-input predicate
  if (spec.property) { const p=evalFn(spec.property); if(p) checkers.push(["property",p]); }
  if (spec.invariant) { const p=evalFn(spec.invariant); if(p) checkers.push(["invariant",p]); }

  const runCase = (rawInput, expect, hasExpect, expectThrow, label) => {
    let input = Array.isArray(rawInput) ? rawInput : rawInput===undefined ? [] : [rawInput];
    if (Array.isArray(rawInput) && input.length===0 && fn && fn.length>=1) input=[[]]; // [] case = empty-array argument
    const argsBefore = JSON.stringify(input);
    let got, err=null;
    try { got = call(fn, structuredClone(input)); } catch(e){ err=e; }
    if (expectThrow) { if(!err) out.push(F("safety","expected-trap-missing",`${label} ${argsBefore} did not throw`)); return; }
    if (err) { out.push(F("logic","probe-threw",`${label} ${argsBefore} -> ${String(err.message||err).slice(0,80)}`)); return; }
    if (hasExpect && !eq(got, expect))
      out.push(F("logic","probe-mismatch",`${label} ${argsBefore} got ${JSON.stringify(got)} want ${JSON.stringify(expect)}`));
    for (const [kind,p] of checkers) {
      let ok; try { ok = p(got, structuredClone(input)); } catch { ok=false; }
      if (!ok) out.push(F("logic",`probe-${kind}-violated`,`${label} ${argsBefore} -> ${JSON.stringify(got)}`));
    }
    if (spec.pure) {
      // determinism + input mutation (effect kind, oracle-observed)
      const probeArgs = structuredClone(input); const before = JSON.stringify(probeArgs);
      let again; try { again = call(fn, probeArgs); } catch { again = undefined; }
      if (JSON.stringify(probeArgs)!==before)
        out.push(F("effect","oracle-arg-mutation",`${label} mutated input ${before} -> ${JSON.stringify(probeArgs)}`));
      if (again!==undefined && !eq(again,got))
        out.push(F("effect","oracle-nondeterminism",`${label} same input ${argsBefore}: ${JSON.stringify(got)} vs ${JSON.stringify(again)}`));
    }
  };

  for (const c of spec.cases||[]) runCase(c.input, c.expect, "expect" in c, !!c.expectThrow, "case");

  // boundary mutation of spec inputs: invariant/property-checked only
  // (expect is unknown for mutated inputs — honesty: no invented oracle)
  if (fn && checkers.length) {
    const seen = new Set();
    for (const c of spec.cases||[]) {
      const mutations = [];
      const baseInput = Array.isArray(c.input) ? c.input : c.input===undefined ? [] : [c.input];
      baseInput.forEach((v,i)=>{
        const variants = typeof v==="number" ? [0,-1,1,v-1,v+1]
          : typeof v==="string" ? ["", v+" ", v.toUpperCase()]
          : Array.isArray(v) ? [[], [...v].reverse()]
          : v&&typeof v==="object" ? [{}] : [];
        for (const nv of variants) { const m=structuredClone(baseInput); m[i]=nv; mutations.push(m); }
      });
      for (const m of mutations) { // m is an input array by construction
        const key=JSON.stringify(m); if(seen.has(key)) continue; seen.add(key);
        if (domain) { let valid; try { valid=domain(structuredClone(m)); } catch { valid=false; } if(!valid) continue; }
        let got, err=null; try { got=call(fn, structuredClone(m)); } catch(e){ err=e; }
        if (err) continue; // throwing on boundary input may be legal; only invariant breaks count
        for (const [kind,p] of checkers) {
          let ok; try { ok=p(got, structuredClone(m)); } catch { ok=false; }
          if (!ok) out.push(F("logic",`boundary-${kind}-violated`,`mutated ${key} -> ${JSON.stringify(got)}`));
        }
      }
    }
  }

  // metamorphic relations: (fn,input)=>bool supplied by host spec
  for (const m of spec.metamorphic||[]) {
    const rel = evalFn(m.relation); if(!rel||!fn) continue;
    for (const input of m.inputs||[]) {
      let ok; try { ok = rel((...a)=>call(fn,a), structuredClone(input)); } catch { ok=false; }
      if (!ok) out.push(F("logic","metamorphic-violated",`${m.name||"relation"} on ${JSON.stringify(input)}`));
    }
  }

  // roundtrip: decode(encode(s)) === s  (data kind)
  if (spec.roundtrip) {
    const enc=fns[spec.roundtrip.encode], dec=fns[spec.roundtrip.decode];
    if (typeof enc==="function"&&typeof dec==="function")
      for (const s of spec.roundtrip.samples||[]) {
        let back, err=null;
        try { back = call(dec,[call(enc,[structuredClone(s)])]); } catch(e){ err=e; }
        if (err) out.push(F("data","roundtrip-threw",String(err.message||err).slice(0,100)));
        else if (!eq(back,s)) out.push(F("data","roundtrip-asymmetry",`${JSON.stringify(s)} -> ${JSON.stringify(back)}`));
      }
  }
  // dedupe by rule+evidence
  const seen=new Set();
  return {findings: out.filter(f=>{const k=f.rule+"|"+f.evidence; if(seen.has(k))return false; seen.add(k); return true;}),
    ran:true, bound:"spec-oracle: only supplied cases/properties checked; unprobed behaviour UNKNOWN"};
}

// Async race oracle: concurrent increments must not lose updates.
export async function probeRaceOracle(increment, n=20) {
  const results = await Promise.all(Array.from({length:n},()=>increment()));
  const final = Math.max(...results);
  return final===n ? [] : [F("concurrency","race-lost-update",`final ${final} != ${n} concurrent increments`)];
}
