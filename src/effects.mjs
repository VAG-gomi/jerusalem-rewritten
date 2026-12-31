// O4 effects organ — Blood lessons: needs/fails declared, failure surfaces.
// fn: {name, needs:[], fails:[], body ops:[{do:'effect',needs}|{do:'fail',error}
//      |{do:'catch',error,surfaces:bool}|{do:'swallow',error}]}
export function checkEffects(fn){
  if(!fn||typeof fn!=="object") return {verdict:"REFUSED",why:"fn_not_object"};
  if((fn.needs!==undefined&&!Array.isArray(fn.needs))||
     (fn.fails!==undefined&&!Array.isArray(fn.fails))||
     (fn.body!==undefined&&!Array.isArray(fn.body)))
    return {verdict:"REFUSED",why:"effects_shape"}; // needs:"F" is not [F]
  const needs=new Set(fn.needs||[]), fails=new Set(fn.fails||[]);
  const walk=(ops,depth=0)=>{ if(depth>1000) return {verdict:"REFUSED",why:"effects_too_deep"};
    for (const o of ops||[]){
    if (!["effect","fail","swallow","catch","try"].includes(o.do))
      return {verdict:"REFUSED", why:`unknown_effect_op:${o.do}`};
    if (o.body){ const r=walk(o.body,depth+1); if(r) return r; }
    if (o.do==="effect" && !needs.has(o.needs))
      return {verdict:"REFUSED", why:`undeclared_effect:${o.needs}`};
    if (o.do==="fail" && !fails.has(o.error))
      return {verdict:"REFUSED", why:`unhandled_failure:${o.error}`};
    if (o.do==="swallow") // Blood S6 miss, closed here: ?? 0 shape refused
      return {verdict:"REFUSED", why:`swallowed_error:${o.error||"unnamed"}`};
    if (o.do!=="effect" && o.needs!==undefined)
      return {verdict:"REFUSED", why:`needs_on_non_effect:${o.do}`};
    if (o.do==="catch" && !fails.has(o.error))
      return {verdict:"REFUSED", why:`catch_undeclared_failure:${o.error}`};
    if (o.do==="catch" && o.surfaces!==true)
      return {verdict:"REFUSED", why:`catch_does_not_surface:${o.error||"unnamed"}`};
  } return null; };
  return walk(fn.body) || {verdict:"PERMITTED"};
}
// Named traps instead of silent wrap (Blood safety lesson)
export function checkedIndex(len, i){ if(!Number.isInteger(i)||i<0||i>=len) throw new Error(`bounds_check index ${i} out of bounds for len ${len}`); return i; }
export function checkedSubU(a,b){ if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0) throw new Error("integer_overflow unsigned domain"); if(a<b) throw new Error(`integer_overflow unsigned underflow ${a}-${b}`); return a-b; }
