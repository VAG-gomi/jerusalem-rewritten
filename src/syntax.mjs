// Syntax surface organ — human source text -> the SAME AST the
// interpreter and Wasm backend already execute. No new semantics,
// no eval, no host access. Bind token is over the parsed AST:
// whitespace/comments never change authorization; meaning does.
// Bounds: source <=256KiB, nesting <=200, nodes <=100000.
import { num, vr, bin, call, get, len, str, slen, sget, scat, seq,
         trap, let_, set, arr, push, setat, while_, if_, ret } from "./ast.mjs";
import { bindToken } from "./binding.mjs";
import { withStdlib } from "./stdlib.mjs";

export const SYNTAX_LIMITS={maxBytes:262144,maxDepth:200,maxNodes:100000};
const KEYWORDS=new Set("fn let array push while if else return true false".split(" "));
const BUILTINS=new Set(["len","slen","sget","scat","seq","trap"]);

function tokenize(text){
  const toks=[]; let i=0,line=1,col=1;
  const err=(m,l=line,c=col)=>new Error(`syntax:${m}@${l}:${c}`);
  const adv=n=>{ for(let k=0;k<n;k++){ if(text[i]==="\n"){line++;col=1;}
    else col++; i++; } };
  while(i<text.length){
    const c=text[i];
    if(" \t\r\n".includes(c)){ adv(1); continue; }
    if(c==="/"&&text[i+1]==="/"){ while(i<text.length&&text[i]!=="\n") adv(1); continue; }
    const l0=line,c0=col;
    if(/[0-9]/.test(c)){ let j=i; while(j<text.length&&/[0-9]/.test(text[j])) j++;
      const raw=text.slice(i,j);
      if(raw.length>1&&raw[0]==="0") throw err("leading_zero_number",l0,c0);
      if(j<text.length&&/[A-Za-z_]/.test(text[j])) throw err("bad_number",l0,c0);
      adv(j-i);
      const big=BigInt(raw);
      toks.push({k:"num",v:big<=9007199254740991n?Number(big):big,line:l0,col:c0});
      continue; }
    if(/[A-Za-z_]/.test(c)){ let j=i;
      while(j<text.length&&/[A-Za-z0-9_]/.test(text[j])) j++;
      const w=text.slice(i,j); adv(j-i);
      toks.push({k:"id",v:w,line:l0,col:c0}); continue; }
    if(c==='"'){ adv(1); let out="";
      for(;;){ if(i>=text.length||text[i]==="\n") throw err("unterminated_string",l0,c0);
        const ch=text[i];
        if(ch==='"'){ adv(1); break; }
        if(ch==="\\"){ const e=text[i+1];
          const map={'"':'"',"\\":"\\",n:"\n",r:"\r",t:"\t"};
          if(e==="u"){ const hex=text.slice(i+2,i+6);
            if(!/^[0-9a-fA-F]{4}$/.test(hex)) throw err("bad_unicode_escape");
            let cp=parseInt(hex,16); adv(6);
            if(cp>=0xD800&&cp<=0xDBFF){
              if(text.slice(i,i+2)!=="\\u") throw err("lone_surrogate_escape",l0,c0);
              const hex2=text.slice(i+2,i+6);
              if(!/^[0-9a-fA-F]{4}$/.test(hex2)) throw err("lone_surrogate_escape",l0,c0);
              const lo=parseInt(hex2,16);
              if(lo<0xDC00||lo>0xDFFF) throw err("lone_surrogate_escape",l0,c0);
              adv(6); cp=0x10000+((cp-0xD800)<<10)+(lo-0xDC00); }
            else if(cp>=0xDC00&&cp<=0xDFFF) throw err("lone_surrogate_escape",l0,c0);
            out+=String.fromCodePoint(cp); continue; }
          if(map[e]===undefined) throw err(`bad_escape:\\${e??""}`);
          out+=map[e]; adv(2); continue; }
        if(ch.charCodeAt(0)<0x20) throw err("control_char_in_string");
        if(ch.charCodeAt(0)>=0xD800&&ch.charCodeAt(0)<=0xDBFF){
          const d=text[i+1];
          if(!(d&&d.charCodeAt(0)>=0xDC00&&d.charCodeAt(0)<=0xDFFF))
            throw err("lone_surrogate",l0,c0);
          out+=ch+d; adv(2); continue; }
        if(ch.charCodeAt(0)>=0xDC00&&ch.charCodeAt(0)<=0xDFFF)
          throw err("lone_surrogate",l0,c0);
        out+=ch; adv(1); }
      toks.push({k:"str",v:out,line:l0,col:c0}); continue; }
    const two=text.slice(i,i+2);
    if(["==","!=","<=",">=","&&","||"].includes(two)){
      adv(2); toks.push({k:"punct",v:two,line:l0,col:c0}); continue; }
    if("+-*/%<>=!(){}[],;".includes(c)){
      adv(1); toks.push({k:"punct",v:c,line:l0,col:c0}); continue; }
    throw err(`bad_token:${c}`,l0,c0);
  }
  toks.push({k:"eof",v:"",line,col});
  return toks;
}

export function parseSource(text,{stdlib=false}={}){
  if(typeof text!=="string") throw new Error("syntax:source_not_string@1:1");
  if(new TextEncoder().encode(text).length>SYNTAX_LIMITS.maxBytes)
    throw new Error("syntax:source_too_large@1:1");
  const toks=tokenize(text.replace(/^\ufeff/,"")); let p=0,nodes=0;
  const peek=()=>toks[p], next=()=>toks[p++];
  const err=(m,t=peek())=>new Error(`syntax:${m}@${t.line}:${t.col}`);
  const node=()=>{ if(++nodes>SYNTAX_LIMITS.maxNodes) throw err("too_many_nodes"); };
  const isPunct=v=>peek().k==="punct"&&peek().v===v;
  const isKw=v=>peek().k==="id"&&peek().v===v;
  const expectPunct=v=>{ if(!isPunct(v)) throw err(`expected:${v}`); next(); };
  const expectName=(what="name")=>{ const t=next();
    if(t.k!=="id"||KEYWORDS.has(t.v)) throw err(`expected_${what}`,t);
    if(t.v.startsWith("__")) throw err(`reserved_name:${t.v}`,t);
    if(BUILTINS.has(t.v)) throw err(`builtin_name_reserved:${t.v}`,t);
    return t.v; };

  function parseBlock(depth){
    if(depth>SYNTAX_LIMITS.maxDepth) throw err("too_deep");
    expectPunct("{"); const body=[];
    while(!isPunct("}")){ if(peek().k==="eof") throw err("unterminated_block");
      body.push(parseStmt(depth+1)); }
    next(); return body;
  }
  function parseStmt(depth){
    node();
    if(isKw("let")){ next(); const n=expectName("variable");
      expectPunct("="); const e=parseExpr(depth); expectPunct(";");
      return let_(n,e); }
    if(isKw("array")){ next(); const n=expectName("array");
      expectPunct("("); const t=next();
      if(t.k!=="num"||typeof t.v!=="number") throw err("array_cap_integer",t);
      expectPunct(")"); expectPunct(";"); return arr(n,t.v); }
    if(isKw("push")){ next(); expectPunct("(");
      const n=expectName("array"); expectPunct(",");
      const e=parseExpr(depth); expectPunct(")"); expectPunct(";");
      return push(n,e); }
    if(isKw("while")){ next(); expectPunct("(");
      const c=parseExpr(depth); expectPunct(")");
      return while_(c,parseBlock(depth)); }
    if(isKw("if")){ next(); expectPunct("(");
      const c=parseExpr(depth); expectPunct(")");
      const then=parseBlock(depth); let els=[];
      if(isKw("else")){ next();
        els=isKw("if")?[parseStmt(depth+1)]:parseBlock(depth); } // else-if counts (v04 R4)
      return if_(c,then,els); }
    if(isKw("return")){ next(); const e=parseExpr(depth);
      expectPunct(";"); return ret(e); }
    if(peek().k==="id"&&!KEYWORDS.has(peek().v)){
      const save=p, n=next().v;
      if(n.startsWith("__")) throw err(`reserved_name:${n}`,toks[save]);
      if(isPunct("=")){ next(); const e=parseExpr(depth);
        expectPunct(";"); return set(n,e); }
      if(isPunct("[")){ next(); const idx=parseExpr(depth);
        expectPunct("]");
        if(isPunct("=")){ next(); const e=parseExpr(depth);
          expectPunct(";"); return setat(n,idx,e); }
        throw err("expected:=_after_index"); }
      p=save; // expression statement starting with a name/call
    }
    const e=parseExpr(depth); expectPunct(";");
    return {t:"expr",e};
  }
  const PRECEDENCE=[["||"],["&&"],["==","!="],["<","<=",">",">="],
                    ["+","-"],["*","/","%"]];
  function parseExpr(depth,level=0){
    if(depth>SYNTAX_LIMITS.maxDepth) throw err("too_deep");
    if(level>=PRECEDENCE.length) return parseUnary(depth);
    let left=parseExpr(depth,level+1), chain=0;
    while(peek().k==="punct"&&PRECEDENCE[level].includes(peek().v)){
      // left-assoc chain builds AST depth: counts toward cap (v04 R4)
      if(depth+(++chain)>SYNTAX_LIMITS.maxDepth) throw err("too_deep");
      const op=next().v; node();
      left=bin(op,left,parseExpr(depth+chain,level+1)); }
    return left;
  }
  function parseUnary(depth){
    if(isPunct("-")){ next(); const e=parseUnary(depth+1); node();
      if(e.t==="num") return num(typeof e.v==="bigint"?-e.v:-e.v);
      return bin("-",num(0),e); }
    if(isPunct("!")){ next(); node();
      return bin("==",parseUnary(depth+1),num(0)); }
    return parsePrimary(depth);
  }
  function parsePrimary(depth){
    node(); const t=next();
    if(t.k==="num") return num(t.v);
    if(t.k==="str") return str(t.v);
    if(t.k==="punct"&&t.v==="("){ const e=parseExpr(depth+1);
      expectPunct(")"); return e; }
    if(t.k==="id"){
      if(t.v==="true") return num(1);
      if(t.v==="false") return num(0);
      if(KEYWORDS.has(t.v)) throw err(`keyword_as_value:${t.v}`,t);
      if(t.v.startsWith("__")) throw err(`reserved_name:${t.v}`,t);
      if(isPunct("(")){ next(); const args=[];
        if(!isPunct(")")){ args.push(parseExpr(depth+1));
          while(isPunct(",")){ next(); args.push(parseExpr(depth+1)); } }
        expectPunct(")");
        if(BUILTINS.has(t.v)) return builtin(t,args);
        return call(t.v,...args); }
      if(isPunct("[")){ next(); const idx=parseExpr(depth+1);
        expectPunct("]"); return get(t.v,idx); }
      return vr(t.v);
    }
    throw err(`expected_expression`,t);
  }
  function builtin(t,args){
    const arity={len:1,slen:1,sget:2,scat:2,seq:2,trap:1}[t.v];
    if(args.length!==arity) throw err(`builtin_arity:${t.v}`,t);
    switch(t.v){
      case "len": if(args[0].t!=="var") throw err("len_needs_array_name",t);
        return len(args[0].n);
      case "slen": return slen(args[0]);
      case "sget": return sget(args[0],args[1]);
      case "scat": return scat(args[0],args[1]);
      case "seq": return seq(args[0],args[1]);
      case "trap": if(args[0].t!=="str") throw err("trap_needs_string",t);
        return trap(args[0].v);
    }
  }

  const funcs={}, main=[];
  while(peek().k!=="eof"){
    if(isKw("fn")){ next(); const name=expectName("function");
      if(BUILTINS.has(name)) throw err(`builtin_redefined:${name}`);
      if(Object.hasOwn(funcs,name)) throw err(`duplicate_fn:${name}`);
      expectPunct("("); const params=[];
      if(!isPunct(")")){ params.push(expectName("param"));
        while(isPunct(",")){ next(); params.push(expectName("param")); } }
      expectPunct(")");
      if(new Set(params).size!==params.length)
        throw err(`duplicate_param:${name}`);
      funcs[name]={params,body:parseBlock(0)}; }
    else main.push(parseStmt(0));
  }
  if(main.length===0) throw err("main_required",toks[0]);
  const program={funcs,main};
  return stdlib?withStdlib(program):program;
}
export function bindForSource(text,opts){ return bindToken(parseSource(text,opts)); }
