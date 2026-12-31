// O6 Wasm backend — AST -> real .wasm bytes emitted directly.
// No clang, no C detour, no constant-folding of loops (opaque structure
// stays a loop in the module). i64 compute + linear-memory arrays
// (bump-allocated, capacity-checked, bounds-trap on get/setat).
// Bounds: arrays are fixed-capacity, allocated once per letarr execution;
// no GC/free, no strings/JSON yet — named, not hidden.
const uleb=n=>{const b=[];do{let x=n&0x7f;n>>>=7;if(n)x|=0x80;b.push(x);}while(n);return b;};
const sleb=n=>{const b=[];let more=true;while(more){let x=Number(BigInt(n)&0x7fn);n=BigInt(n)>>7n;
  if((n===0n&&!(x&0x40))||(n===-1n&&(x&0x40)))more=false;else x|=0x80;b.push(x);}return b;};
const vec=items=>[].concat(...uleb(items.length),...items);
const name=s=>{const b=[...new TextEncoder().encode(s)];return [...uleb(b.length),...b];};
const section=(id,payload)=>[id,...uleb(payload.length),...payload];
const BIN={"+":0x7c,"-":0x7d,"*":0x7e,"/":0x7f,"%":0x81,"==":0x51,"!=":0x52,
  "<":0x53,">":0x55,"<=":0x57,">=":0x59,"&&":0x83,"||":0x84};
export const HEAP_LIMIT=64*65536; // 64 pages, matches memory section
import { MAX_STR_BYTES } from "./strings.mjs";
import { toI64, outVal, I64_MIN, I64_MAX } from "./interpreter.mjs";
export function compileToWasm(program){
  const funcs=program.funcs||{};
  if(!Array.isArray(program.main)) throw new Error("program_main_required");
  for(const [n,f] of Object.entries(funcs)){
    if(n.startsWith("__")) throw new Error(`reserved_fn_name:${n}`);
    if(new Set(f.params).size!==f.params.length) throw new Error(`duplicate_param:${n}`);
  }
  // Compile only functions reachable from main: merged-but-unused
  // stdlib funcs have unprovable param kinds and must not refuse the
  // program (interp never executes them either).
  const reachable=new Set(); const scanCalls=stmts=>{ const wE=e=>{
      if(!e||typeof e!=="object") return;
      for(const k of ["a","b","e","i"]) if(e[k]) wE(e[k]);
      if(e.t==="call"){ (e.args||[]).forEach(wE);
        if(Object.hasOwn(funcs,e.n)&&!reachable.has(e.n)){
          reachable.add(e.n); scanCalls(funcs[e.n].body); } } };
    for(const st of stmts||[]){ if(st.e)wE(st.e); if(st.i)wE(st.i);
      if(st.c)wE(st.c); if(st.body)scanCalls(st.body);
      if(st.then)scanCalls(st.then); if(st.els)scanCalls(st.els); } };
  scanCalls(program.main);
  const fnNames=[...Object.keys(funcs).filter(n=>reachable.has(n)),"__main"];
  const arity=n=>n==="__main"?0:funcs[n].params.length;
  const types=[...new Set(fnNames.map(arity))].sort((a,b)=>a-b);
  const typeIdx=n=>types.indexOf(arity(n));
  // Kind inference — SOUND, flow-insensitive (refute3 R-A fix).
  // A variable's kind is the merge of EVERY assignment to it in its
  // function (branches/loops/aliasing cannot hide a string), params
  // merge every call site, returns merge every return, and array
  // element kind is one program-wide merge of every push/setat
  // (alias/callee-push cannot hide an element kind either). Fixpoint
  // until stable — no iteration cap a long call chain can outrun.
  // Guards then REQUIRE the proven kind: unknown/mixed is a compile
  // refusal, never silent pointer arithmetic. Over-refusal bound:
  // a program pushing both num and string elements anywhere loses
  // numeric use of get() in wasm (interp still runs) — named.
  const varKinds=new Map(fnNames.map(n=>[n,new Map()]));
  const retKinds=new Map();
  // No push/setat anywhere => every get traps OOB before producing a
  // value, so element kind "num" is vacuously sound (empty std_sum).
  let elemKind="num", elemSeen=false;
  const mergeInto=(map,k,v)=>{ if(!v) return false;
    const cur=map.get(k);
    if(cur===v||cur==="mixed") return false;
    map.set(k,cur?"mixed":v); return true; };
  const collect=(fname)=>{ const assigns=[],calls=[],returns=[],elems=[];
    const walkE=e=>{ if(!e||typeof e!=="object") return;
      for(const k of ["a","b","e","i"]) if(e[k]) walkE(e[k]);
      if(e.t==="call"){ (e.args||[]).forEach(walkE); calls.push(e); } };
    const walkS=stmts=>{ for(const st of stmts||[]){
      if(st.e) walkE(st.e); if(st.i) walkE(st.i); if(st.c) walkE(st.c);
      if(st.t==="let"||st.t==="set") assigns.push([st.n,st.e]);
      else if(st.t==="letarr") assigns.push([st.n,{t:"__array"}]);
      else if(st.t==="push"||st.t==="setat") elems.push(st.e);
      else if(st.t==="return") returns.push(st.e);
      if(st.body) walkS(st.body); if(st.then) walkS(st.then);
      if(st.els) walkS(st.els); } };
    walkS(fname==="__main"?program.main:funcs[fname].body);
    return {assigns,calls,returns,elems}; };
  const facts=new Map(fnNames.map(n=>[n,collect(n)]));
  // No return statement => fallthrough 0, kind num by construction.
  for(const n of fnNames) if(facts.get(n).returns.length===0) retKinds.set(n,"num");
  const ek=(fname,e)=> !e?undefined
    : e.t==="str"||e.t==="scat" ? "string"
    : e.t==="__array" ? "array"
    : ["num","bin","slen","sget","seq","len"].includes(e.t) ? "num"
    : e.t==="var" ? varKinds.get(fname).get(e.n)
    : e.t==="get" ? elemKind
    : e.t==="call" ? retKinds.get(e.n) : undefined;
  for(let iter=0;iter<10000;iter++){ let changed=false;
    for(const fname of fnNames){ const f=facts.get(fname), vk=varKinds.get(fname);
      for(const [n,e] of f.assigns) changed=mergeInto(vk,n,ek(fname,e))||changed;
      for(const e of f.returns) changed=mergeInto(retKinds,fname,ek(fname,e))||changed;
      for(const e of f.elems){ const k=ek(fname,e);
        if(k&&elemKind!==k&&elemKind!=="mixed"){
          elemKind=elemSeen?"mixed":k; elemSeen=true; changed=true; } }
      for(const c of f.calls){ if(!Object.hasOwn(funcs,c.n)) continue;
        const callee=funcs[c.n];
        callee.params.forEach((pn,i)=>{
          changed=mergeInto(varKinds.get(c.n),pn,ek(fname,c.args[i]))||changed; }); }
    }
    if(!changed) break;
  }
  function compileFn(fname){
    const params=fname==="__main"?[]:funcs[fname].params;
    const body=fname==="__main"?program.main:funcs[fname].body;
    for(const n of params) if(n.startsWith("__")) throw new Error(`reserved_name:${n}`);
    const locals=new Map(params.map((p,i)=>[p,i]));
    const declared=new Set(params); const caps=new Map();
    const kinds=varKinds.get(fname); let tempN=0;
    const local=n=>{ if(!locals.has(n)) locals.set(n,locals.size); return locals.get(n); };
    const temp=()=>local(`__t${tempN++}`); // unique per node: nested get/push cannot clobber
    const flags=new Map(); let flagN=0;
    const flagFor=n=>{ if(!flags.has(n)) flags.set(n,local(`__d${flagN++}`)); return flags.get(n); };
    const decl=n=>{ if(String(n).startsWith("__")) throw new Error(`reserved_name:${n}`);
      declared.add(n); flagFor(n); return local(n); };
    const definedNow=new Set(params); // definite-assignment: elide flag check when proven
    const use=n=>{ if(!declared.has(n)) throw new Error(`unbound:${n}`);
      // branch-declared var used before its let executes: trap, like interp unbound
      if(!definedNow.has(n)) emit(0x20,...uleb(flagFor(n)),0x50,0x04,0x40,0x00,0x0b);
      return local(n); };
    const setDefined=n=>emit(0x42,0x01,0x21,...uleb(flagFor(n)));
    const code=[];
    const emit=(...b)=>code.push(...b);
    const kindOf=e=> e.t==="str"||e.t==="scat" ? "string"
      : ["num","bin","slen","sget","seq","len"].includes(e.t) ? "num"
      : e.t==="var" ? kinds.get(e.n)
      : e.t==="get" ? elemKind
      : e.t==="call" ? retKinds.get(e.n) : undefined;
    const guardKind=(e,want,what)=>{ // numeric context: proven kind required
      if(e?.t==="var"&&!declared.has(e.n)) throw new Error(`unbound:${e.n}`);
      if(e?.t==="call"&&!Object.hasOwn(funcs,e.n))
        throw new Error(`unknown_fn:${e.n}`);
      const k=kindOf(e);
      if(k!==want) throw new Error(`type:${what}_on_${k??"unknown"}`); };
    // String ops ALSO require proven kind (finder v04 R1): the
    // runtime tag check does not save mixed kinds — a num equal to a
    // tagged allocation address (heap base is deterministic) passes
    // the tag and dereferences. Mixed string var = over-refusal.
    const guardArray=(n,what)=>{ const k=kinds.get(n);
      if(k!=="array") throw new Error(`type:${what}_on_${k??"unknown"}`); };
    const heapCheck=()=>{ // stack: alloc size i64 -> trap if heap+size>LIMIT, else heap+=size
      const t=temp(); emit(0x21,...uleb(t));
      emit(0x23,0x00,0x20,...uleb(t),0x7c,0x42,...sleb(BigInt(HEAP_LIMIT)),0x55,0x04,0x40,0x00,0x0b);
      emit(0x23,0x00,0x20,...uleb(t),0x7c,0x24,0x00); };
    const loadLen=t=>emit(0x20,...uleb(t),0xa7,0x29,0x03,0x08);
    const checkTag=(t,tag)=>emit(0x20,...uleb(t),0xa7,0x29,0x03,0x00,
      0x42,...sleb(BigInt(tag)),0x52,0x04,0x40,0x00,0x0b); // 1=array 2=string
    // pre-declare every let/set/letarr name: use-before-let in a loop
    // body is a runtime defined-flag trap, not a compile refusal.
    (function prescan(stmts){ for(const st of stmts||[]){
      if(["let","set","letarr"].includes(st.t)) decl(st.n);
      if(st.body) prescan(st.body); if(st.then) prescan(st.then); if(st.els) prescan(st.els);
    } })(body);
    function expr(e){
      switch(e.t){
        case "num": emit(0x42,...sleb(toI64(e.v))); break;
        case "var": emit(0x20,...uleb(use(e.n))); break;
        case "len": { guardArray(e.arr,"len");
          const t=temp(); emit(0x20,...uleb(use(e.arr)),0x21,...uleb(t)); checkTag(t,1); loadLen(t); break; }
        case "get": { guardArray(e.arr,"get");
          guardKind(e.i,"num","index"); const t0=temp(),t1=temp(); // bounds trap, then load
          emit(0x20,...uleb(use(e.arr)),0x21,...uleb(t0)); checkTag(t0,1);
          expr(e.i); emit(0x21,...uleb(t1));
          emit(0x20,...uleb(t1),0x42,0x00,0x53,0x20,...uleb(t1)); loadLen(t0);
          emit(0x59,0x72,0x04,0x40,0x00,0x0b);
          emit(0x20,...uleb(t0),0x42,0x18,0x7c,
               0x20,...uleb(t1),0x42,0x08,0x7e,0x7c,0xa7,0x29,0x03,0x00); break; }
        case "str": { if(typeof e.v!=="string") throw new Error("str_type");
          const bytes=new TextEncoder().encode(e.v);
          if(bytes.length>MAX_STR_BYTES) throw new Error(`str_capacity:${bytes.length}`);
          const base=temp(), alloc=16+Math.ceil(bytes.length/8)*8;
          emit(0x23,0x00,0x21,...uleb(base));
          emit(0x42,...sleb(BigInt(alloc))); heapCheck();
          emit(0x20,...uleb(base),0xa7,0x42,0x02,0x37,0x03,0x00);
          emit(0x20,...uleb(base),0xa7,0x42,...sleb(BigInt(bytes.length)),0x37,0x03,0x08);
          for(let o=0;o<bytes.length;o+=8){ let packed=0n;
            for(let j=0;j<8&&o+j<bytes.length;j++) packed|=BigInt(bytes[o+j])<<(8n*BigInt(j));
            if(packed>=2n**63n) packed-=2n**64n; // store bits as signed i64
            emit(0x20,...uleb(base),0xa7,0x42,...sleb(packed),0x37,0x03,...uleb(16+o)); }
          emit(0x20,...uleb(base)); break; }
        case "slen": { guardKind(e.e,"string","slen"); const t=temp();
          expr(e.e); emit(0x21,...uleb(t)); checkTag(t,2); loadLen(t); break; }
        case "sget": { guardKind(e.e,"string","sget"); guardKind(e.i,"num","index");
          const ts=temp(),ti=temp(); expr(e.e); emit(0x21,...uleb(ts)); checkTag(ts,2);
          expr(e.i); emit(0x21,...uleb(ti));
          emit(0x20,...uleb(ti),0x42,0x00,0x53,0x20,...uleb(ti)); loadLen(ts);
          emit(0x59,0x72,0x04,0x40,0x00,0x0b);
          emit(0x20,...uleb(ts),0x42,0x10,0x7c,0x20,...uleb(ti),0x7c,0xa7,0x2d,0x00,0x00,0xad); break; }
        case "scat": { guardKind(e.a,"string","scat"); guardKind(e.b,"string","scat");
          const ta=temp(),tb=temp(),la=temp(),lb=temp(),base=temp(),i=temp();
          expr(e.a); emit(0x21,...uleb(ta)); checkTag(ta,2);
          expr(e.b); emit(0x21,...uleb(tb)); checkTag(tb,2);
          loadLen(ta); emit(0x21,...uleb(la)); loadLen(tb); emit(0x21,...uleb(lb));
          emit(0x20,...uleb(la),0x20,...uleb(lb),0x7c,0x42,...sleb(BigInt(MAX_STR_BYTES)),0x55,
               0x04,0x40,0x00,0x0b); // capacity trap, matches interp
          emit(0x23,0x00,0x21,...uleb(base));
          emit(0x42,0x10,0x20,...uleb(la),0x7c,0x20,...uleb(lb),0x7c); heapCheck();
          emit(0x20,...uleb(base),0xa7,0x42,0x02,0x37,0x03,0x00);
          emit(0x20,...uleb(base),0xa7,0x20,...uleb(la),0x20,...uleb(lb),0x7c,0x37,0x03,0x08);
          const copy=(src,lenT,offT)=>{ emit(0x42,0x00,0x21,...uleb(i),0x02,0x40,0x03,0x40);
            emit(0x20,...uleb(i),0x20,...uleb(lenT),0x59,0x0d,0x01);
            emit(0x20,...uleb(base),0x42,0x10,0x7c,0x20,...uleb(offT),0x7c,0x20,...uleb(i),0x7c,0xa7);
            emit(0x20,...uleb(src),0x42,0x10,0x7c,0x20,...uleb(i),0x7c,0xa7,0x2d,0x00,0x00);
            emit(0x3a,0x00,0x00);
            emit(0x20,...uleb(i),0x42,0x01,0x7c,0x21,...uleb(i),0x0c,0x00,0x0b,0x0b); };
          const zero=temp(); emit(0x42,0x00,0x21,...uleb(zero));
          copy(ta,la,zero); copy(tb,lb,la);
          emit(0x20,...uleb(base)); break; }
        case "seq": { guardKind(e.a,"string","seq"); guardKind(e.b,"string","seq");
          const ta=temp(),tb=temp(),la=temp(),lb=temp(),i=temp(),res=temp();
          expr(e.a); emit(0x21,...uleb(ta)); checkTag(ta,2);
          expr(e.b); emit(0x21,...uleb(tb)); checkTag(tb,2);
          loadLen(ta); emit(0x21,...uleb(la)); loadLen(tb); emit(0x21,...uleb(lb));
          emit(0x42,0x01,0x21,...uleb(res));
          emit(0x20,...uleb(la),0x20,...uleb(lb),0x52,0x04,0x40,0x42,0x00,0x21,...uleb(res),0x0b);
          emit(0x42,0x00,0x21,...uleb(i),0x02,0x40,0x03,0x40);
          emit(0x20,...uleb(i),0x20,...uleb(la),0x59,0x20,...uleb(res),0x50,0x72,0x0d,0x01);
          emit(0x20,...uleb(ta),0x42,0x10,0x7c,0x20,...uleb(i),0x7c,0xa7,0x2d,0x00,0x00);
          emit(0x20,...uleb(tb),0x42,0x10,0x7c,0x20,...uleb(i),0x7c,0xa7,0x2d,0x00,0x00);
          emit(0x47,0x04,0x40,0x42,0x00,0x21,...uleb(res),0x0c,0x02,0x0b);
          emit(0x20,...uleb(i),0x42,0x01,0x7c,0x21,...uleb(i),0x0c,0x00,0x0b,0x0b);
          emit(0x20,...uleb(res)); break; }
        case "trap": emit(0x00); break;
        case "call": if(String(e.n).startsWith("__")) throw new Error(`reserved_fn_name:${e.n}`);
          if(!Object.hasOwn(funcs,e.n)) throw new Error(`unknown_fn:${e.n}`);
          if(e.args.length!==arity(e.n)) throw new Error(`arity:${e.n}`);
          e.args.forEach(expr); emit(0x10,...uleb(fnNames.indexOf(e.n))); break;
        case "bin": guardKind(e.a,"num","bin"); guardKind(e.b,"num","bin"); if(e.op==="&&"||e.op==="||"){ // boolean, not bitwise
            expr(e.a); emit(0x50,0x45,0xad); expr(e.b); emit(0x50,0x45,0xad); // i64.eqz: no i32 truncation
            emit(BIN[e.op]); break; }
          if(!(e.op in BIN)) throw new Error(`bad_op:${e.op}`);
          if(["+","-","*","/","%"].includes(e.op)){ // checked i64, traps like interp
            const ta=temp(),tb=temp(),tr=temp();
            expr(e.a); emit(0x21,...uleb(ta)); expr(e.b); emit(0x21,...uleb(tb));
            const C=v=>emit(0x42,...sleb(v)), L=t=>emit(0x20,...uleb(t));
            const trapIf=()=>emit(0x04,0x40,0x00,0x0b);
            if(e.op==="+"||e.op==="-"){ L(ta);L(tb);emit(BIN[e.op],0x21,...uleb(tr));
              if(e.op==="+"){ L(ta);L(tr);emit(0x85); L(tb);L(tr);emit(0x85,0x83); }
              else { L(ta);L(tb);emit(0x85); L(ta);L(tr);emit(0x85,0x83); }
              C(0n);emit(0x53); trapIf(); L(tr); break; }
            if(e.op==="*"){ L(ta);C(I64_MIN);emit(0x51); L(tb);C(-1n);emit(0x51,0x71);
              L(ta);C(-1n);emit(0x51); L(tb);C(I64_MIN);emit(0x51,0x71,0x72); trapIf();
              L(ta);L(tb);emit(0x7e,0x21,...uleb(tr));
              L(ta);emit(0x50,0x45,0x04,0x40); L(tr);L(ta);emit(0x7f);L(tb);emit(0x52); trapIf();
              emit(0x0b); L(tr); break; }
            if(e.op==="/"||e.op==="%"){ L(tb);emit(0x50); trapIf();
              if(e.op==="/"){ L(ta);C(I64_MIN);emit(0x51); L(tb);C(-1n);emit(0x51,0x71); trapIf(); } }
            L(ta);L(tb);emit(BIN[e.op]); break; }
          expr(e.a); expr(e.b); emit(BIN[e.op]);
          if(["==","!=","<",">","<=",">="].includes(e.op)) emit(0xad); break;
        default: throw new Error(`wasm_unsupported_expr:${e.t}`);
      } }
    function stmt(s){
      switch(s.t){
        case "let": case "set": { const idx=decl(s.n); expr(s.e);
          emit(0x21,...uleb(idx)); setDefined(s.n); definedNow.add(s.n); break; }
        case "letarr": { if(!Number.isInteger(s.cap)||s.cap<0||s.cap>400000)
            throw new Error(`array_cap_out_of_range:${s.cap}`);
          caps.set(s.n,s.cap); const idx=decl(s.n);
          emit(0x23,0x00,0x21,...uleb(idx)); // base = global heap
          emit(0x42,...sleb(BigInt(24+s.cap*8))); heapCheck();
          emit(0x20,...uleb(idx),0xa7,0x42,0x01,0x37,0x03,0x00); // tag=array
          emit(0x20,...uleb(idx),0xa7,0x42,0x00,0x37,0x03,0x08); // len=0
          emit(0x20,...uleb(idx),0xa7,0x42,...sleb(BigInt(s.cap)),0x37,0x03,0x10); // cap
          setDefined(s.n); definedNow.add(s.n);
          break; }
        case "push": { guardArray(s.n,"push");
          const t0=temp(), tv=temp(), base=use(s.n); checkTag(base,1);
          expr(s.e); emit(0x21,...uleb(tv)); // evaluate first: re-entrancy cannot bypass cap
          loadLen(base); emit(0x21,...uleb(t0));
          emit(0x20,...uleb(t0),0x20,...uleb(base),0xa7,0x29,0x03,0x10,0x59,0x04,0x40,0x00,0x0b);
          emit(0x20,...uleb(base),0x42,0x18,0x7c,0x20,...uleb(t0),0x42,0x08,0x7e,0x7c);
          emit(0xa7,0x20,...uleb(tv)); emit(0x37,0x03,0x00);
          emit(0x20,...uleb(base),0xa7,0x20,...uleb(t0),0x42,0x01,0x7c,0x37,0x03,0x08);
          break; }
        case "setat": { guardArray(s.n,"setat");
          guardKind(s.i,"num","index");
          const t0=temp(),t1=temp(),tv=temp();
          emit(0x20,...uleb(use(s.n)),0x21,...uleb(t0)); checkTag(t0,1);
          expr(s.i); emit(0x21,...uleb(t1));
          expr(s.e); emit(0x21,...uleb(tv)); // bounds after both evals (re-entrancy)
          emit(0x20,...uleb(t1),0x42,0x00,0x53,0x20,...uleb(t1)); loadLen(t0);
          emit(0x59,0x72,0x04,0x40,0x00,0x0b);
          emit(0x20,...uleb(t0),0x42,0x18,0x7c,0x20,...uleb(t1),0x42,0x08,0x7e,0x7c,0xa7);
          emit(0x20,...uleb(tv)); emit(0x37,0x03,0x00); break; }
        case "while": { guardKind(s.c,"num","cond");
          emit(0x02,0x40,0x03,0x40); expr(s.c);
          emit(0x50,0x0d,0x01);
          const before=new Set(definedNow);
          s.body.forEach(stmt);
          definedNow.clear(); before.forEach(x=>definedNow.add(x)); // body may run 0 times
          emit(0x0c,0x00,0x0b,0x0b); break; }
        case "if": { guardKind(s.c,"num","cond"); expr(s.c); emit(0x50,0x45,0x04,0x40);
          const before=new Set(definedNow);
          s.then.forEach(stmt);
          const thenDef=new Set(definedNow);
          definedNow.clear(); before.forEach(x=>definedNow.add(x));
          if(s.els?.length){ emit(0x05); s.els.forEach(stmt); }
          const after=new Set(before); // defined after = before + both-branch defs
          for(const x of thenDef) if(definedNow.has(x)) after.add(x);
          definedNow.clear(); after.forEach(x=>definedNow.add(x));
          emit(0x0b); break; }
        case "return": if(fname==="__main") guardKind(s.e,"num","return");
          expr(s.e); emit(0x0f); break;
        case "expr": expr(s.e); emit(0x1a); break;
        default: throw new Error(`wasm_unsupported_stmt:${s.t}`);
      } }
    if(fname==='__main') emit(0x42,...sleb(1024n),0x24,0x00); // heap reset once per run, not per callee
    for(const pn of params) setDefined(pn);
    body.forEach(stmt);
    emit(0x42,0x00); // fallthrough return 0
    const nLocals=locals.size-params.length;
    const localDecls=nLocals?vec([[...uleb(nLocals),0x7e]]):vec([]);
    const fnBody=[...localDecls,...code,0x0b];
    return [...uleb(fnBody.length),...fnBody];
  }
  const typeSec=section(1,vec(types.map(a=>[0x60,...vec(Array(a).fill([0x7e])),0x01,0x7e])));
  const funcSec=section(3,vec(fnNames.map(n=>[typeIdx(n)])));
  const memSec=section(5,vec([[0x00,...uleb(64)]])); // 64 pages = 4MiB
  const globSec=section(6,vec([[0x7e,0x01,0x42,...sleb(1024n),0x0b]]));
  const expSec=section(7,vec([[...name("memory"),0x02,0x00],
                              [...name("run"),0x00,...uleb(fnNames.indexOf("__main"))]]));
  const codeSec=section(10,vec(fnNames.map(compileFn)));
  return new Uint8Array([0x00,0x61,0x73,0x6d,0x01,0x00,0x00,0x00,
    ...typeSec,...funcSec,...memSec,...globSec,...expSec,...codeSec]);
}
export async function runWasm(program){
  const bytes=compileToWasm(program);
  const {instance}=await WebAssembly.instantiate(bytes,{});
  const raw=instance.exports.run(); // BigInt i64, exact
  return { value:outVal(raw), valueStr:String(raw), bytes:bytes.length,
           magic:[...bytes.slice(0,4)].map(x=>x.toString(16).padStart(2,"0")).join("") };
}
