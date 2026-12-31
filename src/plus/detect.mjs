// Adopted v0.14.1 (owner ruling 2026-12-30) — property detector
// (temp v0.13.0) + safety/adjudication (temp v0.14.0, OOM fix v0.14.1).
// Detector owns evidence production; adjudication organ detains on it.
export function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/2**32;};}

// Property: spec = {gen(rand)->args[], oracle(args)->expected, eq?}
// Candidate fn(...args). Shrinks numeric/array args toward counterexample.
export function propertyCheck(fn, spec, {trials=2000, seed=12345}={}) {
  const rand=rng(seed), eq=spec.eq??((a,b)=>JSON.stringify(a)===JSON.stringify(b));
  const fails=args=>{ if(spec.valid&&!spec.valid(structuredClone(args)))return false; try{return !eq(fn(...structuredClone(args)),spec.oracle(structuredClone(args)));}catch{return true;} };
  for(let i=0;i<trials;i++){ const args=spec.gen(rand);
    if(fails(args)){ let cur=args;
      for(let round=0;round<60;round++){ let improved=false;
        const cands=[];
        cur.forEach((a,idx)=>{ const put=v=>{const c=structuredClone(cur);c[idx]=v;cands.push(c);};
          if(typeof a==='number'){put(0);put(Math.trunc(a/2));put(a-Math.sign(a));}
          if(Array.isArray(a)){put([]);put(a.slice(0,Math.ceil(a.length/2)));a.forEach((_,j)=>put(a.filter((_,k)=>k!==j)));
            a.forEach((x,j)=>{if(typeof x==='number'){const b=[...a];b[j]=0;put(b);}});}
        });
        for(const c of cands) if(JSON.stringify(c)!==JSON.stringify(cur)&&fails(c)){cur=c;improved=true;break;}
        if(!improved)break; }
      let got; try{got=fn(...structuredClone(cur));}catch(e){got=`threw:${e.message}`;}
      return {caught:true,kind:'property',counterexample:cur,expected:spec.oracle(structuredClone(cur)),got,trials:i+1};
    } }
  return {caught:false,kind:'property',trials};
}

// Safety probes: each returns caught with named violation, or clear.
export const safety = {
  useAfterClose(make){ const h=make(); h.close(); try{ const v=h.read();
    return v===undefined||v===null?{caught:true,violation:'use-after-close silent'}:{caught:true,violation:'use-after-close returned data'};}
    catch{return {caught:false};} },
  mutateWhileView(makeView,src){ const before=JSON.stringify(src); const view=makeView(src);
    const snap=JSON.stringify(view); src.push('__mutate__');
    return JSON.stringify(view)!==snap?{caught:true,violation:'mutate-while-view: view aliases live source'}:{caught:false}; },
  undeclaredEffect(fn,declared){ const seen=[]; const effects=new Proxy({},{get:(_,k)=>()=>{seen.push(String(k));}});
    try{fn(effects);}catch{} const bad=seen.filter(e=>!declared.includes(e));
    return bad.length?{caught:true,violation:`undeclared effect: ${bad.join(',')}`,seen}:{caught:false,seen}; },
  oobSilent(read,arr){ try{ const v=read(arr,arr.length+5);
    return v===undefined?{caught:true,violation:'OOB silent undefined'}:{caught:true,violation:'OOB returned value'};}
    catch{return {caught:false};} },
  unsignedUnderflow(sub,a,b){ try{ const v=sub(a,b);
    return (typeof v==='number'&&v<0)?{caught:true,violation:'unsigned underflow negative'}:{caught:false};}
    catch{return {caught:false};} },
  swallowedError(fn){ // inject failing dependency; success-default = swallowed
    try{ const v=fn(()=>{throw new Error('dependency failed');});
      if(v&&typeof v==='object'&&('error' in v)) return {caught:false};
      return {caught:true,violation:'swallowed error returned as success',got:v}; }
    catch{return {caught:false};} },
};

// Adjudication organ (Plus laws): structured evidence, finder!=judge,
// THEORETICAL stays hypothesis, veto beats majority, load-bearing
// UNKNOWN blocks PASS, HOLD detains action without proof.
export function adjudicate(c){
  if(c.finder&&c.judge&&c.finder===c.judge) return {verdict:'FAIL',why:'finder==judge'};
  if(c.veto) return {verdict:'FAIL',why:'veto beats majority'};
  if((c.unknowns??[]).some(u=>u.loadBearing)) return {verdict:'UNKNOWN',why:'load-bearing UNKNOWN blocks PASS'};
  if(c.claimClass==='THEORETICAL'&&c.countedAs==='REAL') return {verdict:'FAIL',why:'THEORETICAL counted REAL'};
  const ev=c.evidence??[];
  if(!ev.length||ev.some(e=>typeof e!=='object'||e.ok!==true||!e.kind)) return {verdict:'FAIL',why:'no structured evidence'};
  return {verdict:'PASS',why:'structured evidence, no veto/unknown'};
}
export function guard(action, proof){ // HOLD
  if(!proof||proof.verdict!=='PASS') return {ran:false,verdict:'HELD',why:'held action does not run without proof'};
  return {ran:true,result:action()};
}
