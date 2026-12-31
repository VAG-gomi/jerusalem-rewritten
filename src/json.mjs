// R3 JSON organ — bounded parse/stringify. Jerusalem bounds: input
// bytes, depth, node count capped; duplicate keys refused (JSON.parse
// silently keeps last — refused here); unsafe integers refused named;
// trailing garbage / control chars / lone surrogates refused.
import { createHash } from "node:crypto";
export const JSON_LIMITS = { maxBytes:65536, maxDepth:32, maxNodes:100000 };
export function parseJSON(text, opts={}){
  const {maxBytes,maxDepth,maxNodes} = {...JSON_LIMITS,...opts};
  for(const [k,v] of Object.entries({maxBytes,maxDepth,maxNodes}))
    if(!Number.isFinite(v)||v<=0) throw new Error(`json_limit_invalid:${k}`);
  if(typeof text!=="string") throw new Error("json_type:not_string");
  if(new TextEncoder().encode(text).length>maxBytes) throw new Error(`json_too_large>${maxBytes}`);
  let i=0, nodes=0;
  const err=m=>new Error(`json_parse:${m}@${i}`);
  const ws=()=>{ while(i<text.length && " \t\n\r".includes(text[i])) i++; };
  function value(depth){
    if(depth>maxDepth) throw err("json_too_deep");
    if(++nodes>maxNodes) throw err("json_too_many_nodes");
    ws(); const c=text[i];
    if(c==="{"){ i++; const o={}; ws();
      if(text[i]==="}"){ i++; return o; }
      for(;;){ ws(); if(text[i]!=="\"") throw err("object_key_string");
        const k=string(); if(Object.hasOwn(o,k)) throw err(`duplicate_key:${k.slice(0,32)}`);
        ws(); if(text[i]!==":") throw err("object_colon"); i++;
        // __proto__ as own data property, never prototype pollution
        Object.defineProperty(o,k,{value:value(depth+1),enumerable:true,writable:true,configurable:true});
        ws(); if(text[i]===","){ i++; continue; }
        if(text[i]==="}"){ i++; return o; } throw err("object_sep"); } }
    if(c==="["){ i++; const a=[]; ws();
      if(text[i]==="]"){ i++; return a; }
      for(;;){ a.push(value(depth+1)); ws();
        if(text[i]===","){ i++; continue; }
        if(text[i]==="]"){ i++; return a; } throw err("array_sep"); } }
    if(c==="\"") return string();
    if(text.startsWith("true",i)){ i+=4; return true; }
    if(text.startsWith("false",i)){ i+=5; return false; }
    if(text.startsWith("null",i)){ i+=4; return null; }
    return number();
  }
  function string(){
    i++; let out="";
    for(;;){ if(i>=text.length) throw err("unterminated_string");
      const c=text[i++];
      if(c==="\"") return out;
      if(c==="\\"){ const e=text[i++];
        const map={"\"":"\"","\\":"\\","/":"/","b":"\b","f":"\f","n":"\n","r":"\r","t":"\t"};
        if(e==="u"){ const hex=text.slice(i,i+4);
          if(!/^[0-9a-fA-F]{4}$/.test(hex)) throw err("bad_unicode_escape");
          i+=4; let cp=parseInt(hex,16);
          if(cp>=0xD800&&cp<=0xDBFF){ // high surrogate must pair
            if(text.slice(i,i+2)!=="\\u") throw err("lone_surrogate");
            const hex2=text.slice(i+2,i+6);
            if(!/^[0-9a-fA-F]{4}$/.test(hex2)) throw err("lone_surrogate");
            const lo=parseInt(hex2,16);
            if(lo<0xDC00||lo>0xDFFF) throw err("lone_surrogate");
            i+=6; cp=0x10000+((cp-0xD800)<<10)+(lo-0xDC00); }
          else if(cp>=0xDC00&&cp<=0xDFFF) throw err("lone_surrogate");
          out+=String.fromCodePoint(cp); }
        else if(map[e]!==undefined) out+=map[e];
        else throw err(`bad_escape:\\${e}`); }
      else if(c.charCodeAt(0)<0x20) throw err("control_char_in_string");
      else if(c.charCodeAt(0)>=0xD800&&c.charCodeAt(0)<=0xDBFF){
        const d=text[i]; // raw high surrogate must pair (refute3 R-E)
        if(!(d&&d.charCodeAt(0)>=0xDC00&&d.charCodeAt(0)<=0xDFFF))
          throw err("lone_surrogate");
        out+=c+d; i++; }
      else if(c.charCodeAt(0)>=0xDC00&&c.charCodeAt(0)<=0xDFFF)
        throw err("lone_surrogate");
      else out+=c; }
  }
  function number(){
    const m=/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i));
    if(!m) throw err("bad_value");
    i+=m[0].length;
    const v=Number(m[0]);
    if(!Number.isFinite(v)) throw err("json_number_not_finite");
    if(v===0&&/[1-9]/.test(m[0].split(/[eE]/)[0]))
      throw err("json_number_out_of_range"); // 1e-999 underflow, 0e999 is 0
    // integer-valued numbers must be safe however written (1e21, x.0 bypass closed)
    if(Number.isInteger(v)&&!Number.isSafeInteger(v)) throw err("json_number_out_of_range");
    return v;
  }
  const v=value(0); ws();
  if(i!==text.length) throw err("trailing_garbage");
  return v;
}
export function stringifyJSON(v, opts={}){
  const {maxDepth,maxNodes,canonical=false} = {...JSON_LIMITS,...opts};
  for(const [k,val] of Object.entries({maxDepth,maxNodes}))
    if(!Number.isFinite(val)||val<=0) throw new Error(`json_limit_invalid:${k}`);
  let nodes=0; const seen=new Set();
  const encStr=x=>{ for(let j=0;j<x.length;j++){ const c=x.charCodeAt(j);
      if(c>=0xD800&&c<=0xDBFF){ const d=x.charCodeAt(j+1);
        if(!(d>=0xDC00&&d<=0xDFFF)) throw new Error("lone_surrogate"); j++; }
      else if(c>=0xDC00&&c<=0xDFFF) throw new Error("lone_surrogate"); }
    return JSON.stringify(x); };
  const enc=(x,depth)=>{
    if(depth>maxDepth) throw new Error("json_too_deep");
    if(++nodes>maxNodes) throw new Error("json_too_many_nodes");
    if(x===null) return "null";
    if(typeof x==="boolean") return String(x);
    if(typeof x==="number"){ if(!Number.isFinite(x)) throw new Error("json_number_not_finite");
      if(Number.isInteger(x)&&!Number.isSafeInteger(x)) throw new Error("json_number_out_of_range");
      return Object.is(x,-0)?"-0":String(x); }
    if(typeof x==="string") return encStr(x);
    if(Array.isArray(x)||(x&&typeof x==="object")){
      if(seen.has(x)) throw new Error("json_circular"); seen.add(x);
      try{
        if(Object.getOwnPropertySymbols(x).length) throw new Error("json_symbol_keys");
        if(Array.isArray(x)){ if(Object.keys(x).length!==x.length)
            throw new Error("json_sparse_or_extra_props");
          return "["+x.map(e=>enc(e,depth+1)).join(",")+"]"; }
        const proto=Object.getPrototypeOf(x);
        if(proto!==Object.prototype&&proto!==null) throw new Error("json_non_plain_object");
        const keys=Object.keys(x); if(canonical) keys.sort();
        return "{"+keys.map(k=>encStr(k)+":"+enc(x[k],depth+1)).join(",")+"}";
      } finally { seen.delete(x); } }
    throw new Error(`json_unstringifiable:${typeof x}`);
  };
  return enc(v,0);
}
// Bounded summary for proof trace: kind + node count + canonical hash.
// Never the value itself (unbounded summary = old O(n^2) bug shape).
export function jsonSummary(v){
  const canon=stringifyJSON(v,{canonical:true});
  let nodes=0; const walk=x=>{ nodes++;
    if(Array.isArray(x)) x.forEach(walk);
    else if(x&&typeof x==="object") Object.values(x).forEach(walk); };
  walk(v);
  const kind=Array.isArray(v)?"array":v===null?"null":typeof v;
  return { kind, nodes, bytes:new TextEncoder().encode(canon).length,
           hash:createHash("sha256").update(canon).digest("hex") };
}
export function recordJSON(trace,v){ const s=jsonSummary(v);
  trace.record("json",`${s.kind} nodes=${s.nodes} h=${s.hash.slice(0,12)}`); return s; }
