// O7 property organ — seeded trials + shrinking (Blood lesson).
export function rng(seed){ let s=seed>>>0; if(s===0) s=0x9e3779b9; return ()=>{ s=(s*1664525+1013904223)>>>0; return s/2**32; }; }
export function checkProperty({seed=1, trials=500, gen, prop}={}){
  if(typeof gen!=="function"||typeof prop!=="function")
    return {verdict:"UNKNOWN", why:"gen_and_prop_required", trials, seed};
  if(!Number.isInteger(trials)||trials<=0)
    return {verdict:"UNKNOWN", why:"trials_must_be_positive", trials, seed};
  const r=rng(seed);
  for(let i=0;i<trials;i++){ const x=gen(r);
    if(!prop(x)){ let cur=x; // shrink integers toward 0 while still failing
      if(Number.isInteger(x)){ let step=Math.max(1,Math.floor(Math.abs(x)/2));
        while(step>=1){ const cand=cur-Math.sign(cur)*step;
          if(cand!==cur && !prop(cand)) cur=cand; else step=Math.floor(step/2); } }
      return {verdict:"FAIL", counterexample:cur, original:x, trial:i, seed};
    } }
  return {verdict:"PASS", trials, seed};
}
