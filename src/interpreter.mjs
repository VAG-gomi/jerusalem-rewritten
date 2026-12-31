// O5 interpreter — O(n^2) fix: push is amortized O(1) and trace
// records bounded value summaries only (O2), never the whole array.
// Arrays are wrappers {__arr,cap,items}: cap travels with the array
// (callee same-name letarr cannot clobber caller cap; push-to-param
// mutates caller array, matching wasm pointer semantics).
import { ProofTrace } from "./proof.mjs";
import { checkedIndex } from "./effects.mjs";
import { normalizeStr, byteLen, byteAt, concatStr, strEq } from "./strings.mjs";
import { createHash } from "node:crypto";
const isArr=v=>!!v&&typeof v==="object"&&v.__arr===true;
export const I64_MIN=-(2n**63n), I64_MAX=2n**63n-1n;
export function toI64(v){ // literal -> BigInt i64, exact only
  if(typeof v==="bigint"){ if(v<I64_MIN||v>I64_MAX) throw new Error(`num_out_of_i64:${v}`); return v; }
  if(typeof v!=="number"||!Number.isInteger(v)) throw new Error(`non_integer_num:${v}`);
  if(!Number.isSafeInteger(v)) throw new Error(`non_exact_num:${v} use BigInt literal`);
  return BigInt(v); }
const chkI64=v=>{ if(v<I64_MIN||v>I64_MAX) throw new Error("integer_overflow_i64"); return v; };
const idxNum=v=>{ if(typeof v==="bigint"){ if(v>9007199254740991n||v<-9007199254740991n)
    throw new Error("bounds_check index out of range"); return Number(v); } return v; };
export const outVal=v=> typeof v==="bigint"
  ? (v<=9007199254740991n&&v>=-9007199254740991n ? Number(v) : v) : v;
const vh=v=> typeof v==="string"
  ? `s${createHash("sha256").update(v).digest("hex").slice(0,12)}`
  : isArr(v)?`a${v.items.length}/${v.cap}`:`n${v}`; // numbers exact, bounded
export const MAX_CALL_DEPTH=500;
const truthy=v=>{ if(typeof v!=="bigint") throw new Error("cond_type"); return v!==0n; };
export function interpret(program, {traceMode="summary"}={}){
  const trace=new ProofTrace(traceMode);
  const funcs=program.funcs||{};
  if(!Array.isArray(program.main)) throw new Error("program_main_required");
  for(const [n,f] of Object.entries(funcs)){
    if(n.startsWith("__")) throw new Error(`reserved_fn_name:${n}`);
    if(new Set(f.params).size!==f.params.length) throw new Error(`duplicate_param:${n}`);
    for(const pn of f.params) if(String(pn).startsWith("__"))
      throw new Error(`reserved_name:${pn}`); // match wasm (refute3 EDGE)
  }
  let depth=0;
  function ev(e,env){
    switch(e.t){
      case "num": return toI64(e.v);
      case "var": if(!env.has(e.n)) throw new Error(`unbound:${e.n}`); return env.get(e.n);
      case "str": return normalizeStr(e.v);
      case "slen": { const v=ev(e.e,env); if(typeof v!=="string") throw new Error("slen_type"); return BigInt(byteLen(v)); }
      case "sget": { const v=ev(e.e,env); if(typeof v!=="string") throw new Error("sget_type"); return BigInt(byteAt(v, idxNum(ev(e.i,env)))); }
      case "scat": { const a=ev(e.a,env), b=ev(e.b,env);
        if(typeof a!=="string"||typeof b!=="string") throw new Error("scat_type"); return concatStr(a,b); }
      case "seq": { const a=ev(e.a,env), b=ev(e.b,env);
        if(typeof a!=="string"||typeof b!=="string") throw new Error("seq_type"); return BigInt(strEq(a,b)); }
      case "trap": throw new Error(`trap:${e.why}`);
      case "len": { const a=env.get(e.arr); if(!isArr(a)) throw new Error(`len_type:${e.arr}`); return BigInt(a.items.length); }
      case "get": { const a=env.get(e.arr); if(!isArr(a)) throw new Error(`get_type:${e.arr}`);
        return a.items[checkedIndex(a.items.length, idxNum(ev(e.i,env)))]; }
      case "call": { if(String(e.n).startsWith("__")) throw new Error(`reserved_fn_name:${e.n}`);
        const f=Object.hasOwn(funcs,e.n)?funcs[e.n]:null;
        if(!f) throw new Error(`unknown_fn:${e.n}`);
        if(e.args.length!==f.params.length) throw new Error(`arity:${e.n}`);
        if(++depth>MAX_CALL_DEPTH){ depth--; throw new Error("recursion_depth"); }
        try{ const local=new Map(f.params.map((p,i)=>[p,ev(e.args[i],env)]));
          trace.record("call",String(e.n).slice(0,32));
          const r=exec(f.body,local); return r?.value ?? 0n;
        } finally { depth--; } }
      case "bin": { const a=ev(e.a,env), b=ev(e.b,env);
        if(typeof a!=="bigint"||typeof b!=="bigint") throw new Error("bin_type");
        switch(e.op){ case "+":return chkI64(a+b); case "-":return chkI64(a-b);
          case "*":return chkI64(a*b);
          case "/": if(b===0n) throw new Error("div_by_zero");
            if(a===I64_MIN&&b===-1n) throw new Error("integer_overflow_i64");
            return a/b;
          case "%": if(b===0n) throw new Error("div_by_zero"); return a%b;
          case "<":return a<b?1n:0n; case "<=":return a<=b?1n:0n;
          case ">":return a>b?1n:0n; case ">=":return a>=b?1n:0n;
          case "==":return a===b?1n:0n; case "!=":return a!==b?1n:0n;
          case "&&":return (a!==0n&&b!==0n)?1n:0n;
          case "||":return (a!==0n||b!==0n)?1n:0n;
          default: throw new Error(`bad_op:${e.op}`); } }
      default: throw new Error(`bad_expr:${e.t}`);
    } }
  function exec(body,env,isMain=false){
    for(const s of body){
      if(["let","set","letarr"].includes(s.t)&&String(s.n).startsWith("__"))
        throw new Error(`reserved_name:${s.n}`);
      switch(s.t){
        case "let": { const v=ev(s.e,env); env.set(s.n,v);
          trace.record("let",`${String(s.n).slice(0,24)}=${vh(v)}`); break; }
        case "letarr": { if(!Number.isInteger(s.cap)||s.cap<0||s.cap>400000)
            throw new Error(`array_cap_out_of_range:${s.cap}`);
          env.set(s.n,{__arr:true,cap:s.cap,items:[]});
          trace.record("letarr",`${String(s.n).slice(0,24)} cap=${s.cap}`); break; }
        case "set": { const v=ev(s.e,env); env.set(s.n,v);
          trace.record("set",`${String(s.n).slice(0,24)}=${vh(v)}`); break; }
        case "push": { const a=env.get(s.n); if(!isArr(a)) throw new Error(`push_type:${s.n}`);
          const v=ev(s.e,env); // evaluate first: re-entrant push cannot bypass cap
          if(a.items.length>=a.cap) throw new Error("array_capacity");
          a.items.push(v); trace.record("push",`len=${a.items.length} v=${vh(v)}`); break; }
        case "setat": { const a=env.get(s.n); if(!isArr(a)) throw new Error(`setat_type:${s.n}`);
          const iRaw=idxNum(ev(s.i,env)); const v=ev(s.e,env);
          const i=checkedIndex(a.items.length,iRaw);
          a.items[i]=v; trace.record("setat",`${String(s.n).slice(0,24)}[${i}]=${vh(v)}`); break; }
        case "while": while(truthy(ev(s.c,env))){ const r=exec(s.body,env); if(r) return r; } break;
        case "if": { const r=exec(truthy(ev(s.c,env))?s.then:s.els,env); if(r) return r; break; }
        case "return": { const v=ev(s.e,env);
          if(isMain&&typeof v!=="bigint") throw new Error("return_type:main_must_return_i64");
          trace.record("return",vh(v)); return {value:v}; }
        case "expr": ev(s.e,env); break;
        default: throw new Error(`bad_stmt:${s.t}`);
      } }
    return null;
  }
  const env=new Map(); const r=exec(program.main,env,true);
  const raw=r?.value ?? 0n;
  return { value:outVal(raw), valueStr:String(raw), proof:trace.verdict(), trace, env };
}
