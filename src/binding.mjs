// R5 binding organ — law text binds to the exact AST it authorizes.
// ACT frame must carry bind:<16 hex of sha256(canonical program)>.
// A law written for one program cannot authorize a different one.
import { createHash } from "node:crypto";
export function canonicalProgram(x, seen=new Set(), depth=0){
  if(depth>1000) throw new Error("bind_too_deep");
  // type-tagged encoding: {$bigint:"7"} can never collide with 7n,
  // "7" != 7 != 7n, -0 != 0, holes != missing, unhashable refused.
  if(typeof x==="bigint") return `B:${x}`;
  if(typeof x==="string") return `S:${JSON.stringify(x)}`;
  if(typeof x==="number"){ if(!Number.isFinite(x)) throw new Error("bind_unhashable:number");
    return `N:${Object.is(x,-0)?"-0":x}`; }
  if(typeof x==="boolean") return `T:${x}`;
  if(x===null) return "Z:null";
  if(Array.isArray(x)||(x&&typeof x==="object")){
    if(seen.has(x)) throw new Error("bind_circular"); seen.add(x);
    try{
      if(Array.isArray(x)){ const extra=Object.keys(x)
          .filter(k=>!/^(0|[1-9]\d*)$/.test(k)||+k>=x.length);
        return "A:["+Array.from({length:x.length},
          (_,i)=> i in x ? canonicalProgram(x[i],seen,depth+1) : "H:hole").join(",")+"]"
          +(extra.length?"+"+canonicalProgram(Object.fromEntries(
            extra.map(k=>[k,x[k]])),seen,depth+1):""); }
      const proto=Object.getPrototypeOf(x); // Date/Map/class != {} (refute3 EDGE)
      if(proto!==Object.prototype&&proto!==null)
        throw new Error("bind_unhashable:non_plain_object");
      if(Object.getOwnPropertySymbols(x).length)
        throw new Error("bind_unhashable:symbol_keys");
      return "O:{"+Object.keys(x).sort()
        .map(k=>`S:${JSON.stringify(k)}=${canonicalProgram(x[k],seen,depth+1)}`).join(",")+"}";
    } finally { seen.delete(x); } }
  throw new Error(`bind_unhashable:${typeof x}`);
}
export function bindToken(program){
  return createHash("sha256").update(canonicalProgram(program)).digest("hex").slice(0,16);
}
export function checkBinding(law, program){
  // EVERY ACT must carry exactly one bind, all naming this program
  // (refute3 R-D: a second unbound ACT must not ride along).
  const actBinds=law.actBinds ?? (law.binds?.length?[law.binds]:[]);
  if(actBinds.length===0 || actBinds.every(b=>b.length===0))
    return {ok:false, why:"bind_required"};
  if(actBinds.some(b=>b.length===0)) return {ok:false, why:"act_unbound"};
  if(actBinds.some(b=>b.length>1)) return {ok:false, why:"bind_ambiguous"};
  const distinct=[...new Set(actBinds.flat())];
  if(distinct.length>1) return {ok:false, why:"bind_ambiguous"};
  if(distinct[0]!==bindToken(program)) return {ok:false, why:"bind_mismatch"};
  return {ok:true, bind:distinct[0]};
}
