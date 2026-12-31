// Jerusalem Plus allbugs layer2 — AST + dataflow (zero deps)
// Tokenizer + JS-subset recursive-descent/Pratt parser, scope resolution,
// taint, alias, guard-dominance, type lattice, await-interleaving analyses.
// Honest bound: subset parser. Parse failure => UNKNOWN abstain (caller
// falls back to labelled regex), never "clean". Coverage by kind only.
export const KINDS = ["logic","safety","type","effect","concurrency","security","claims","ui","data","performance"];
const F = (kind, rule, line, evidence, cls="REAL") => ({kind, rule, line: line||0, evidence: String(evidence??"").trim().slice(0,160), class: cls, layer:"ast"});

// ---------------- tokenizer ----------------
const PUNCTS = ["...","**=","<<=",">>=","===","!==","&&=","||=","??=","**","<<",">>","<=",">=","==","!=","&&","||","??","?.","++","--","+=","-=","*=","/=","%=","&=","|=","^=","=>"];
const KEYWORDS = new Set("const let var function return if else for while do switch case default break continue try catch finally throw new typeof instanceof in of await async yield class extends delete void this true false null undefined import export from".split(" "));
export function tokenize(src) {
  const toks = []; let i = 0, line = 1;
  const push = (t, v, ln) => toks.push({t, v, line: ln ?? line});
  while (i < src.length) {
    const c = src[i];
    if (c === "\n") { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === "/" && src[i+1] === "/") { const s=i; while (i<src.length && src[i]!=="\n") i++; push("comment", src.slice(s,i)); continue; }
    if (c === "/" && src[i+1] === "*") { const s=i, ln=line; i+=2; while (i<src.length && !(src[i]==="*"&&src[i+1]==="/")) { if(src[i]==="\n")line++; i++; } i+=2; push("comment", src.slice(s,i), ln); continue; }
    if (/[0-9]/.test(c) || (c==="." && /[0-9]/.test(src[i+1]||""))) {
      const s=i; if (c==="0" && /[xXbBoO]/.test(src[i+1]||"")) { i+=2; while(/[0-9a-fA-F_]/.test(src[i]||"")) i++; }
      else { while(/[0-9_.eE+-]/.test(src[i]||"")) { if(/[eE]/.test(src[i]) && !/[0-9]/.test(src[i+1]||"") && !/[+-]/.test(src[i+1]||"")) break; if(/[+-]/.test(src[i]) && !/[eE]/.test(src[i-1])) break; i++; } }
      if (src[i]==="n") i++;
      push("num", src.slice(s,i)); continue;
    }
    if (c==='"' || c==="'") { const q=c, s=i; i++; while(i<src.length && src[i]!==q) { if(src[i]==="\\") i++; if(src[i]==="\n") line++; i++; } i++; push("str", src.slice(s+1,i-1)); continue; }
    if (c==="`") { // template: capture raw, note interpolations as expr sources
      const ln=line; i++; let raw="", exprs=[];
      while (i<src.length && src[i]!=="`") {
        if (src[i]==="\\" ) { raw+=src[i]+(src[i+1]||""); i+=2; continue; }
        if (src[i]==="$" && src[i+1]==="{") { let d=1, s=i+2; i+=2; while(i<src.length && d>0){ if(src[i]==="{")d++; else if(src[i]==="}"){d--; if(!d)break;} if(src[i]==="\n")line++; i++; } exprs.push(src.slice(s,i)); raw+="\x01"; i++; continue; }
        if (src[i]==="\n") line++; raw+=src[i]; i++;
      }
      i++; toks.push({t:"tpl", v:raw, exprs, line:ln}); continue;
    }
    if (c==="/" && regexAllowed(toks)) { // regex literal heuristic
      const s=i; i++; let inClass=false;
      while (i<src.length && src[i]!=="\n") { if(src[i]==="\\")i++; else if(src[i]==="[")inClass=true; else if(src[i]==="]")inClass=false; else if(src[i]==="/"&&!inClass)break; i++; }
      i++; while(/[a-z]/.test(src[i]||"")) i++; push("regex", src.slice(s,i)); continue;
    }
    if (/[A-Za-z_$]/.test(c)) { const s=i; while(/[A-Za-z0-9_$]/.test(src[i]||"")) i++; const w=src.slice(s,i); push(KEYWORDS.has(w)?"kw":"id", w); continue; }
    let matched=null; for (const p of PUNCTS) if (src.startsWith(p,i)) { matched=p; break; }
    if (matched) { push("punct", matched); i+=matched.length; continue; }
    push("punct", c); i++;
  }
  toks.push({t:"eof", v:"", line});
  return toks;
}
function regexAllowed(toks) {
  const p = toks.filter(t=>t.t!=="comment").at(-1);
  if (!p) return true;
  if (p.t==="num"||p.t==="str"||p.t==="tpl"||p.t==="regex") return false;
  if (p.t==="id") return false;
  if (p.t==="kw") return !["this","true","false","null","undefined"].includes(p.v);
  return ![")","]","}","++","--"].includes(p.v);
}

// ---------------- parser (subset, error-recovering) ----------------
export function parse(src) {
  const toks = tokenize(String(src??"")).filter(t=>t.t!=="comment");
  const comments = tokenize(String(src??"")).filter(t=>t.t==="comment");
  let pos = 0; const errors = [];
  const peek = (k=0) => toks[Math.min(pos+k, toks.length-1)];
  const next = () => toks[pos++];
  const at = v => peek().v === v;
  const eat = v => { if (at(v)) { pos++; return true; } return false; };
  const expect = v => { if (!eat(v)) throw new Error(`expected ${v} got ${peek().v} @${peek().line}`); };
  const N = (type, props, tok) => ({type, line: (tok||peek()).line, ...props});

  function parseProgram() { const body=[]; while (peek().t!=="eof") { const before=pos; const s=parseStatementSafe(); if(s) body.push(s); if(pos===before) pos++; } return N("Program",{body}); }
  function parseStatementSafe() {
    try { return parseStatement(); }
    catch(e) { errors.push(String(e.message||e)); // recover to ; or }
      let d=0; while (peek().t!=="eof") { const v=peek().v; if(v==="{")d++; if(v==="}"){ if(d===0) break; d--; } pos++; if(v===";"&&d===0) break; }
      return null; }
  }
  function parseBlock() { const t=peek(); expect("{"); const body=[]; while(!at("}")&&peek().t!=="eof"){ const before=pos; const s=parseStatementSafe(); if(s)body.push(s); if(pos===before)pos++; } expect("}"); return N("Block",{body},t); }
  function parseParams() { expect("("); const ps=[]; while(!at(")")){ if(eat("...")){} const t=next(); if(t.t==="id"||t.t==="kw") ps.push(t.v); else if(t.v==="{"||t.v==="["){ let d=1; while(d>0&&peek().t!=="eof"){const v=next().v; if(v==="{"||v==="[")d++; if(v==="}"||v==="]")d--;} ps.push(null);} if(eat("=")) parseExpr(); if(!eat(","))break; } expect(")"); return ps; }
  function parseFunction(isDecl) {
    const t=peek(); const isAsync = eat("async"); expect("function"); eat("*");
    let name=null; if (peek().t==="id") name=next().v;
    const params=parseParams(); const body=parseBlock();
    return N(isDecl?"FunctionDecl":"FunctionExpr",{name,params,body,async:isAsync},t);
  }
  function parseVarDecl() {
    const t=next(); const decls=[];
    for(;;){ let name=null; if(peek().t==="id") name=next().v; else if(at("{")||at("[")){ const open=next().v, close=open==="{"?"}":"]"; let d=1; const names=[]; while(d>0&&peek().t!=="eof"){const tk=next(); if(tk.v===open)d++; else if(tk.v===close)d--; else if(tk.t==="id")names.push(tk.v);} decls.push({name:null,names,init:null,line:t.line}); if(eat("=")) decls.at(-1).init=parseAssign(); }
      else throw new Error("bad decl @"+peek().line);
      if (name!==null){ let init=null; if(eat("=")) init=parseAssign(); decls.push({name,init,line:t.line}); }
      if(!eat(",")) break; }
    return N("VarDecl",{kind:t.v,decls},t);
  }
  function parseStatement() {
    const t=peek();
    if (at("{")) return parseBlock();
    if (eat(";")) return N("Empty",{},t);
    if (t.v==="const"||t.v==="let"||t.v==="var") { const d=parseVarDecl(); eat(";"); return d; }
    if (t.v==="function" || (t.v==="async"&&peek(1).v==="function")) return parseFunction(true);
    if (t.v==="class") { next(); let name=null; if(peek().t==="id")name=next().v; if(eat("extends")) parseExpr(); const body=parseBlock(); return N("ClassDecl",{name,body},t); }
    if (eat("if")) { expect("("); const test=parseExpr(); expect(")"); const cons=parseStatement(); let alt=null; if(eat("else")) alt=parseStatement(); return N("If",{test,cons,alt},t); }
    if (eat("while")) { expect("("); const test=parseExpr(); expect(")"); return N("While",{test,body:parseStatement()},t); }
    if (eat("do")) { const body=parseStatement(); expect("while"); expect("("); const test=parseExpr(); expect(")"); eat(";"); return N("DoWhile",{test,body},t); }
    if (eat("for")) { expect("("); let init=null;
      if (!at(";")) { if (["const","let","var"].includes(peek().v)) init=parseVarDecl(); else init=parseExpr(); }
      if (eat("of")||eat("in")) { const right=parseExpr(); expect(")"); return N("ForOf",{init,right,body:parseStatement()},t); }
      expect(";"); let test=null; if(!at(";")) test=parseExpr(); expect(";"); let update=null; if(!at(")")) update=parseExpr(); expect(")");
      return N("For",{init,test,update,body:parseStatement()},t); }
    if (eat("switch")) { expect("("); const disc=parseExpr(); expect(")"); expect("{"); const cases=[];
      while(!at("}")&&peek().t!=="eof"){ let test=null; if(eat("case")) test=parseExpr(); else expect("default"); expect(":"); const body=[]; while(!at("case")&&!at("default")&&!at("}")&&peek().t!=="eof"){const before=pos; const s=parseStatementSafe(); if(s)body.push(s); if(pos===before)pos++;} cases.push({test,body,line:t.line}); }
      expect("}"); return N("Switch",{disc,cases},t); }
    if (eat("try")) { const block=parseBlock(); let handler=null, finalizer=null;
      if(eat("catch")){ let param=null; if(eat("(")){ if(peek().t==="id")param=next().v; expect(")"); } handler={param,body:parseBlock()}; }
      if(eat("finally")) finalizer=parseBlock();
      return N("Try",{block,handler,finalizer},t); }
    if (eat("return")) { let arg=null; if(!at(";")&&!at("}")&&peek().line===t.line) arg=parseExpr(); eat(";"); return N("Return",{arg},t); }
    if (eat("throw")) { const arg=parseExpr(); eat(";"); return N("Throw",{arg},t); }
    if (eat("break")||eat("continue")) { if(peek().t==="id"&&peek().line===t.line)next(); eat(";"); return N("Break",{},t); }
    if (t.v==="import"||t.v==="export") { // skip to ; or block end, keep inner decl if present
      next(); if (["const","let","var","function","class","async","default"].includes(peek().v) && peek().v!=="default") return parseStatement();
      eat("default"); let d=0; while(peek().t!=="eof"){const v=peek().v; if(v==="{")d++; if(v==="}"){if(d===0)break;d--;} pos++; if(v===";"&&d===0)break;} return N("Empty",{},t); }
    const e=parseExpr(); eat(";");
    return N("ExprStmt",{expr:e},t);
  }
  // expressions
  function parseExpr() { let e=parseAssign(); while(eat(",")) e=N("Sequence",{left:e,right:parseAssign()}); return e; }
  function parseAssign() {
    // arrow detection
    const save=pos;
    if (peek().t==="id" && peek(1).v==="=>") { const t=next(); next(); return parseArrowBody([t.v],t,false); }
    if (at("async") && peek(1).t==="id" && peek(2).v==="=>") { const t=next(); const p=next(); next(); return parseArrowBody([p.v],t,true); }
    if (at("(") || (at("async")&&peek(1).v==="(")) {
      const isAsync=at("async"); let p=pos+(isAsync?1:0), d=0, ok=false;
      for(;p<toks.length;p++){ if(toks[p].v==="(")d++; else if(toks[p].v===")"){d--; if(d===0){ok=toks[p+1]?.v==="=>";break;}} }
      if (ok) { const t=peek(); if(isAsync)next(); const params=parseParams(); expect("=>"); return parseArrowBody(params,t,isAsync); }
    }
    const left=parseTernary();
    if (["=","+=","-=","*=","/=","%=","&=","|=","^=","**=","<<=",">>=","&&=","||=","??="].includes(peek().v)) {
      const op=next().v; return N("Assign",{op,left,right:parseAssign()},left);
    }
    return left;
  }
  function parseArrowBody(params,t,isAsync){ const body=at("{")?parseBlock():parseAssign(); return N("Arrow",{name:null,params,body,async:isAsync},t); }
  function parseTernary(){ const c=parseBinary(1); if(eat("?")){ const cons=parseAssign(); expect(":"); const alt=parseAssign(); return N("Ternary",{test:c,cons,alt},c);} return c; }
  const BINP={"||":1,"??":1,"&&":2,"|":3,"^":4,"&":5,"==":6,"!=":6,"===":6,"!==":6,"<":7,">":7,"<=":7,">=":7,"instanceof":7,"in":7,"<<":8,">>":8,"+":9,"-":9,"*":10,"/":10,"%":10,"**":11};
  function parseBinary(min){ let left=parseUnary();
    for(;;){ const op=peek().v; const p=BINP[op]; if(!p||p<min)break; next(); const right=parseBinary(op==="**"?p:p+1); left=N("Binary",{op,left,right},left); }
    return left; }
  function parseUnary(){ const t=peek();
    if (["!","-","+","~","typeof","void","delete","await","yield"].includes(t.v)) { next(); return N("Unary",{op:t.v,arg:parseUnary()},t); }
    if (t.v==="++"||t.v==="--") { next(); return N("Update",{op:t.v,arg:parseUnary(),prefix:true},t); }
    return parsePostfix(); }
  function parsePostfix(){ let e=parseCallMember();
    if (peek().v==="++"||peek().v==="--") { const op=next().v; e=N("Update",{op,arg:e,prefix:false},e); } return e; }
  function parseCallMember(){ let e=parsePrimary();
    for(;;){
      if (eat(".")) { const p=next(); e=N("Member",{object:e,prop:p.v,computed:false,optional:false},e); continue; }
      if (eat("?.")) { if(at("(")){ next(); const args=parseArgs(); e=N("Call",{callee:e,args,optional:true},e); } else { const p=next(); e=N("Member",{object:e,prop:p.v,computed:false,optional:true},e);} continue; }
      if (eat("[")) { const idx=parseExpr(); expect("]"); e=N("Member",{object:e,prop:null,computed:true,index:idx,optional:false},e); continue; }
      if (at("(")) { next(); const args=parseArgs(); e=N("Call",{callee:e,args},e); continue; }
      if (peek().t==="tpl") { const tk=next(); e=N("TaggedTpl",{tag:e,raw:tk.v,exprs:tk.exprs},e); continue; }
      break; }
    return e; }
  function parseArgs(){ const args=[]; while(!at(")")){ eat("..."); args.push(parseAssign()); if(!eat(","))break; } expect(")"); return args; }
  function parsePrimary(){ const t=peek();
    if (t.t==="num"){ next(); return N("Literal",{value:Number(t.v.replace(/_/g,"").replace(/n$/,"")),raw:t.v,kind:"number"},t); }
    if (t.t==="str"){ next(); return N("Literal",{value:t.v,raw:t.v,kind:"string"},t); }
    if (t.t==="regex"){ next(); return N("Literal",{value:t.v,kind:"regex"},t); }
    if (t.t==="tpl"){ next(); const exprs=t.exprs.map(s=>{ try{ return parse(s).ast.body[0]?.expr||null; }catch{ return null; } }); return N("Template",{raw:t.v,exprs},t); }
    if (t.v==="true"||t.v==="false"){ next(); return N("Literal",{value:t.v==="true",kind:"boolean"},t); }
    if (t.v==="null"){ next(); return N("Literal",{value:null,kind:"null"},t); }
    if (t.v==="undefined"){ next(); return N("Literal",{value:undefined,kind:"undefined"},t); }
    if (t.v==="this"){ next(); return N("This",{},t); }
    if (t.v==="function"||(t.v==="async"&&peek(1).v==="function")) return parseFunction(false);
    if (t.v==="class"){ next(); let name=null; if(peek().t==="id")name=next().v; if(eat("extends"))parseExpr(); return N("ClassDecl",{name,body:parseBlock()},t); }
    if (eat("new")){ const callee=parseCallMember(); return N("New",{callee},t); }
    if (eat("(")){ const e=parseExpr(); expect(")"); return e; }
    if (eat("[")){ const els=[]; while(!at("]")){ if(eat(",")){els.push(null);continue;} eat("..."); els.push(parseAssign()); if(!eat(","))break; } expect("]"); return N("ArrayLit",{els},t); }
    if (eat("{")){ const props=[]; while(!at("}")){ eat("..."); const kt=next(); let key=kt.v, value=null;
        if (eat(":")) value=parseAssign();
        else if (at("(")) { const params=parseParams(); value=N("Arrow",{name:key,params,body:parseBlock(),async:false},kt); }
        else value=N("Ident",{name:key},kt);
        props.push({key,value,line:kt.line}); if(!eat(","))break; } expect("}"); return N("ObjectLit",{props},t); }
    if (t.t==="id"){ next(); return N("Ident",{name:t.v},t); }
    throw new Error(`unexpected ${t.v} @${t.line}`);
  }
  const ast = parseProgram();
  return {ast, errors, comments};
}

// ---------------- AST walk helpers ----------------
export function walk(node, fn, parent=null) {
  if (!node || typeof node!=="object") return;
  if (node.type) fn(node, parent);
  for (const k of Object.keys(node)) { const v=node[k];
    if (Array.isArray(v)) { for (const c of v) if (c&&typeof c==="object") walk(c,fn,node); }
    else if (v&&typeof v==="object") walk(v,fn,node); }
}
const nameOf = n => n?.type==="Ident" ? n.name : null;
const memberProp = n => n?.type==="Member" && !n.computed ? n.prop : null;
function rootIdent(n){ while(n?.type==="Member") n=n.object; return nameOf(n); }
function srcOf(n){ // short evidence rendering
  if(!n) return ""; switch(n.type){
    case "Ident": return n.name; case "Literal": return JSON.stringify(n.value);
    case "Member": return srcOf(n.object)+(n.computed?`[${srcOf(n.index)}]`:"."+n.prop);
    case "Call": return srcOf(n.callee)+"("+n.args.map(srcOf).join(",")+")";
    case "Binary": return srcOf(n.left)+" "+n.op+" "+srcOf(n.right);
    case "Assign": return srcOf(n.left)+" "+n.op+" "+srcOf(n.right);
    case "Unary": return n.op+" "+srcOf(n.arg); case "Update": return srcOf(n.arg)+n.op;
    case "Template": return "`"+String(n.raw).slice(0,40)+"`";
    case "Ternary": return srcOf(n.test)+" ? "+srcOf(n.cons)+" : "+srcOf(n.alt);
    default: return n.type; } }

// ---------------- analysis ----------------
const TAINT_SRC_NAME = /^(user|input|raw|req|request|query|body|params|name|title|comment|search|url|path|file|filename|token|password|secret|untrusted|external|argv|form|field|value|text|msg|message|html|code|cmd|command|sql|id)$/i;
const SANITIZER = /sanitize|escape|encodeURIComponent|encodeURI|DOMPurify|basename|normalizePath|quote|parameterize/i;
const MUST_USE = /^(save|write|send|commit|flush|persist|delete|remove|update|upload|store|insert)/i;
const ASYNC_NAME = /^(fetch|load|save|send|write|read|upload|download|request|get|post|put|delete|persist|store)/i;

export function huntAST(src) {
  const text = String(src??"")
    .replace(/\binterface\s+\w+\s*\{[^}]*\}/g,"")
    .replace(/\btype\s+\w+\s*=\s*[^;]+;/g,"")
    .replace(/(\b\w+)\s*:\s*(?:number|string|boolean|any|unknown|object|void)(\[\])?(?=\s*[,)=])/g,"$1")
    .replace(/\)\s*:\s*(?:number|string|boolean|any|unknown|object|void)(\[\])?\s*(?=\{|=>)/g,")")
    .replace(/\bas\s+(?:number|string|boolean|any|unknown|object)\b/g,"");
  if (!text.trim()) return {findings:[], parseErrors:[], parsed:true};
  const {ast, errors, comments} = parse(text);
  const out = [];
  const add = (k,r,n,ev,cls) => out.push(F(k,r,n?.line||0,ev??srcOf(n),cls));

  // scopes: stack of Map name->{kind,param,init,tainted,aliasOf,type,declLine}
  const fnStack = []; // {name, async, node, params:Set, outerWrites:[], readsBeforeAwait...}
  let scopeStack = [new Map()];
  const declare = (name, info) => { if(name) scopeStack.at(-1).set(name, info); };
  const lookup = name => { for(let i=scopeStack.length-1;i>=0;i--) if(scopeStack[i].has(name)) return scopeStack[i].get(name); return null; };
  const isOuter = name => { // declared outside current function scope depth
    const fnDepth = fnStack.length ? fnStack.at(-1).scopeDepth : 0;
    for(let i=scopeStack.length-1;i>=0;i--) if(scopeStack[i].has(name)) return i < fnDepth;
    return false; };

  // pre-collect async + plain function names (call graph / missing-await)
  const asyncFns = new Set(), allFns = new Map();
  walk(ast, n => { if((n.type==="FunctionDecl"||n.type==="FunctionExpr"||n.type==="Arrow")&&n.name){ allFns.set(n.name,n); if(n.async)asyncFns.add(n.name);} });
  walk(ast, n => { if(n.type==="VarDecl") for(const d of n.decls) if(d.name&&(d.init?.type==="Arrow"||d.init?.type==="FunctionExpr")){ allFns.set(d.name,d.init); if(d.init.async)asyncFns.add(d.name);} });
  for(const c of comments){ const m=String(c.v).match(/(\w+)\s*(?:is\s+)?async\b|async\s+(\w+)|(?:^|\s)(\w+)\s+returns?\s+a\s+promise/i);
    const nm=m&&(m[1]||m[2]||m[3]); if(nm&&allFns.has(nm)) asyncFns.add(nm); }

  // type inference (lattice-lite)
  function typeOf(n){
    if(!n) return "unknown";
    switch(n.type){
      case "Literal": return n.kind;
      case "Template": return "string";
      case "ArrayLit": return "array"; case "ObjectLit": return "object";
      case "Ident": { const d=lookup(n.name); return d?.type||"unknown"; }
      case "Binary": { if(n.op==="+"){ const a=typeOf(n.left),b=typeOf(n.right); if(a==="string"||b==="string")return "string"; if(a==="number"&&b==="number")return "number"; return "unknown"; }
        if(["-","*","/","%","**"].includes(n.op)) return "number";
        if(["===","!==","==","!=","<",">","<=",">=","instanceof","in"].includes(n.op)) return "boolean";
        if(n.op==="&&"||n.op==="||"||n.op==="??") return typeOf(n.right); return "unknown"; }
      case "Unary": return n.op==="typeof"?"string":n.op==="!"?"boolean":n.op==="delete"?"boolean":"number";
      case "Call": { const c=srcOf(n.callee); if(/^(Number|parseInt|parseFloat)$/.test(c))return "number"; if(/^String$/.test(c))return "string"; if(/\.length$/.test(c))return "number"; return "unknown"; }
      case "Member": return n.prop==="length"?"number"
        :n.prop==="value"&&/input|field|el|element|box|text/i.test(rootIdent(n)||"")?"string":"unknown";
      case "Ternary": { const a=typeOf(n.cons),b=typeOf(n.alt); return a===b?a:"unknown"; }
      default: return "unknown"; } }
  function tainted(n){
    if(!n) return false;
    switch(n.type){
      case "Ident": { const d=lookup(n.name); if(d) return !!d.tainted; return TAINT_SRC_NAME.test(n.name); }
      case "Member": { const s=srcOf(n); if(/location\.(search|hash|href)|document\.cookie|process\.argv|req\.|request\./.test(s)) return true; return tainted(n.object); }
      case "Call": { const c=srcOf(n.callee); if(SANITIZER.test(c)||/^(Number|parseInt|parseFloat|Boolean)$/.test(c)) return false;
        if(/^(prompt|readline|getInput|readFileSync|readFile)$/.test(c)) return true;
        return n.args.some(tainted) || tainted(n.callee?.object); }
      case "Binary": case "Assign": return tainted(n.left)||tainted(n.right);
      case "Template": return (n.exprs||[]).some(tainted);
      case "Unary": return tainted(n.arg);
      case "Ternary": return tainted(n.cons)||tainted(n.alt);
      case "ArrayLit": return n.els.some(tainted);
      case "ObjectLit": return n.props.some(p=>tainted(p.value));
      default: return false; } }
  const aliasRoot = name => { let cur=name, seen=new Set();
    while(cur && !seen.has(cur)){ seen.add(cur); const d=lookup(cur); if(d?.aliasOf) cur=d.aliasOf; else break; } return cur; };
  const isParamAlias = name => { const r=aliasRoot(name); const d=lookup(r); return !!(d?.param); };

  // guard context: sets of guarded names (nonzero / nonnull / nonempty) + try depth + loop depth
  let guards = new Set(), tryDepth=0, loopDepth=0; const loopVarStack=[];
  function guardNames(test, positive=true){ // names proven nonzero/nonnull when test has given polarity
    const s=new Set(); if(!test) return s;
    if(test.type==="Binary"){
      const {op,left,right}=test;
      const idNode = left.type==="Ident"?left:right.type==="Ident"?right:null;
      const other = idNode===left?right:left;
      if(idNode){
        if(positive && ((op==="!=="||op==="!=")&&(other.kind==="null"||other.kind==="undefined"||other.value===0))) s.add(idNode.name);
        if(positive && (op===">"&&other.value===0&&left===idNode)) s.add(idNode.name);
        if(positive && (op===">="&&other.value===1&&left===idNode)) s.add(idNode.name);
        if(!positive && ((op==="==="||op==="==")&&(other.kind==="null"||other.kind==="undefined"||other.value===0))) s.add(idNode.name);
        if(!positive && op==="<="&&other.value===0&&left===idNode) s.add(idNode.name);
      }
      if(left.type==="Member"&&left.prop==="length"&&positive&&((op===">"&&right.value===0)||(op===">="&&right.value===1))) s.add(rootIdent(left));
      if(right.type==="Member"&&right.prop==="length"&&positive&&(op==="<")) s.add(rootIdent(right));
      if(right.type==="Binary"&&right.op==="-"&&right.left.prop==="length"&&positive&&op==="<=") s.add(rootIdent(right.left));
      if(left.type==="Member"&&left.prop==="length"&&!positive&&op==="==="&&right.value===0) s.add(rootIdent(left));
    }
    if(test.type==="Ident"&&positive) s.add(test.name);
    if(test.type==="Member"&&positive) s.add(srcOf(test));
    if(test.type==="Call"&&memberProp(test.callee)==="has"&&positive) s.add("has:"+rootIdent(test.callee));
    if(test.type==="Binary"&&(test.op==="!=="||test.op==="!=")&&test.left.type==="Member"&&positive
       &&(test.right.kind==="null"||test.right.kind==="undefined")) s.add(srcOf(test.left));
    if(test.type==="Binary"&&(test.op==="==="||test.op==="==")&&test.left.type==="Member"&&!positive
       &&(test.right.kind==="null"||test.right.kind==="undefined")) s.add(srcOf(test.left));
    if(test.type==="Unary"&&test.op==="!"&&!positive&&test.arg.type==="Ident") s.add(test.arg.name);
    if(test.type==="Unary"&&test.op==="!"&&!positive&&test.arg.type==="Member"&&test.arg.prop==="length") s.add(rootIdent(test.arg));
    if(test.type==="Unary"&&test.op==="!"&&!positive&&test.arg.type==="Member") s.add(srcOf(test.arg));
    if(test.type==="Member"&&test.prop==="length"&&positive) s.add(rootIdent(test));
    if(test.type==="Binary"&&test.op==="&&"&&positive){ guardNames(test.left,true).forEach(x=>s.add(x)); guardNames(test.right,true).forEach(x=>s.add(x)); }
    if(test.type==="Binary"&&test.op==="||"&&!positive){ guardNames(test.left,false).forEach(x=>s.add(x)); guardNames(test.right,false).forEach(x=>s.add(x)); }
    return s; }
  const withGuards = (extra, fn) => { const old=guards; guards=new Set([...old,...extra]); try{return fn();} finally{guards=old;} };
  const exits = n => n && (n.type==="Return"||n.type==="Throw"||n.type==="Break"||
    (n.type==="Block"&&n.body.some(s=>s.type==="Return"||s.type==="Throw")));

  // per-function await tracking
  function newFnCtx(node,name){ return {node,name:name||node.name||"(anon)",async:!!node.async,
    scopeDepth:scopeStack.length, reads:new Set(), awaited:false, checks:[], writesAfterAwait:[], outerPending:new Set(), outerFlagged:new Set()}; }

  function visitBlockBody(body){
    // sequential >= thresholds with return: later higher threshold unreachable
    { let seen=null;
      for(const st of body){ if(st.type==="If"&&st.test.type==="Binary"&&[">=",">"].includes(st.test.op)
          &&st.test.right.type==="Literal"&&typeof st.test.right.value==="number"&&exits(st.cons)){
          const key=srcOf(st.test.left), val=st.test.right.value;
          if(seen&&seen.key===key&&val>seen.val) add("logic","unreachable-threshold-branch",st,`${key} >= ${val} after >= ${seen.val} return`);
          if(!seen||val<seen.val) seen={key,val};
        } } }
    let afterExit=false;
    for(const stmt of body){
      if(afterExit && stmt.type!=="Empty" && stmt.type!=="FunctionDecl")
        add("logic","unreachable-after-return",stmt,srcOf(stmt.expr||stmt));
      visit(stmt);
      if(stmt.type==="Return"||stmt.type==="Throw") afterExit=true;
      // early-exit guard: if (!x) return; => x guarded for rest of block
      if(stmt.type==="If"&&exits(stmt.cons)&&!stmt.alt)
        guardNames(stmt.test,false).forEach(g=>guards.add(g));
    }
  }
  function visitFunction(node,name){
    const ctx=newFnCtx(node,name); fnStack.push(ctx);
    scopeStack.push(new Map());
    for(const p of node.params||[]) if(p) declare(p,{kind:"param",param:true,tainted:TAINT_SRC_NAME.test(p)||/user|input|raw|untrusted|external/i.test(p),type:"unknown"});
    // hoist inner function decls
    if(node.body?.type==="Block") for(const s of node.body.body) if(s.type==="FunctionDecl"&&s.name) declare(s.name,{kind:"function",type:"function"});
    const savedGuards=guards; guards=new Set();
    if(node.body?.type==="Block") visitBlockBody(node.body.body); else if(node.body) visitExpr(node.body);
    guards=savedGuards;
    scopeStack.pop(); fnStack.pop();
    // exponential recursion: self-calls >=2, no memo/cache ident
    if(ctx.name&&ctx.name!=="(anon)"){
      let self=0, memo=false;
      walk(node.body,n=>{ if(n.type==="Call"&&nameOf(n.callee)===ctx.name)self++; if(n.type==="Ident"&&/memo|cache/i.test(n.name))memo=true; });
      if(self>=2&&!memo) add("performance","exponential-recursion",node,`${ctx.name} calls itself ${self}x, no memo`);
      // semantic-name inverted predicates / index off-by-one (name is spec)
      walk(node.body,n=>{ if(n.type!=="Return"||!n.arg) return; const a=n.arg, nm=ctx.name;
        const isBin=a.type==="Binary", L=isBin?srcOf(a.left):"", R=isBin?a.right:null;
        const inv=(re,cond,rule)=>{ if(re.test(nm)&&cond) add("logic",rule,n,`${nm}: ${srcOf(a)}`); };
        inv(/^(isEmpty|isBlank)$/, isBin&&(/\.length$/.test(L)&&[">",">=","!==","!="].includes(a.op)&&(R.value===0||R.value===1)||L&&a.op==="!=="&&R.value===""), "empty-predicate-inverted");
        inv(/^(hasItems|hasChildren|hasEntries)$/, isBin&&/\.length$/.test(L)&&a.op==="==="&&R.value===0, "has-predicate-inverted");
        inv(/^isPositive$/, isBin&&["<","<="].includes(a.op)&&R.value===0, "sign-predicate-inverted");
        inv(/^isNegative$/, isBin&&[">",">="].includes(a.op)&&R.value===0, "sign-predicate-inverted");
        inv(/^isZero$/, isBin&&a.op==="!=="&&R.value===0, "sign-predicate-inverted");
        inv(/^isEven$/, isBin&&a.left.type==="Binary"&&a.left.op==="%"&&((a.op==="==="&&R.value===1)||(a.op==="!=="&&R.value===0)), "parity-inverted");
        inv(/^isOdd$/, isBin&&a.left.type==="Binary"&&a.left.op==="%"&&a.op==="==="&&R.value===0, "parity-inverted");
        inv(/^(isAdult|canVote|isOfAge)$/, isBin&&/age/i.test(L)&&a.op==="<"&&R.value===18, "age-predicate-inverted");
        inv(/^isMinor$/, isBin&&/age/i.test(L)&&a.op===">="&&R.value===18, "age-predicate-inverted");
        inv(/^(canAfford|hasEnough|canPay)$/, isBin&&a.op==="<"&&/balance|money|funds|budget|cash/i.test(L)&&/price|cost|amount|total|fee/i.test(srcOf(R)), "afford-predicate-inverted");
        inv(/^isBefore$/, isBin&&a.op===">", "order-predicate-inverted");
        inv(/^isAfter$/, isBin&&a.op==="<", "order-predicate-inverted");
        inv(/^isFull$/, isBin&&/\.length$|count|size/i.test(L)&&a.op==="<"&&/cap|max|limit|size/i.test(srcOf(R)), "full-predicate-inverted");
        inv(/^(frameAt|indexAt|positionAt|offsetAt|frameIndex|indexFor|frameFor)$/,
            isBin&&a.op==="+"&&(R.value===1||a.left.value===1), "index-off-by-one");
        inv(/^(average|mean)$/, isBin&&a.op==="/"&&a.right.type==="Binary"&&a.right.op==="+"&&(a.right.right.value===1||a.right.left.value===1), "average-off-by-one");
        inv(/^(applyDiscount|discounted|priceAfterDiscount)$/,
            isBin&&a.op==="*"&&a.right.type==="Binary"&&a.right.op==="+"&&a.right.left.value===1, "discount-adds-instead");
        inv(/^(applyTax|priceWithTax|addTax)$/,
            isBin&&a.op==="*"&&a.right.type==="Binary"&&a.right.op==="-"&&a.right.left.value===1, "tax-subtracts-instead");
        inv(/freeShipping|qualifiesForFree|isFreeShipping/i,
            isBin&&a.op==="<"&&/threshold|minimum|min|over|limit|free/i.test(srcOf(R)), "free-shipping-inverted");
        if(/shipping/i.test(nm)&&a.type==="Ternary"&&a.test.type==="Binary"&&[">=",">"].includes(a.test.op)
           &&a.cons.type==="Literal"&&typeof a.cons.value==="number"&&a.cons.value>0
           &&a.alt.type==="Literal"&&a.alt.value===0)
          add("logic","free-shipping-inverted",n,srcOf(a));
        inv(/^(canCheckout|readyToCheckout)$/, isBin&&/\.length$/.test(L)&&a.op==="==="&&R.value===0, "checkout-predicate-inverted");
        if(/offset|page/i.test(nm)&&isBin&&a.op==="*"&&/page/i.test(srcOf(a.left)+srcOf(a.right))
           &&!/page\s*-\s*1|page-1/i.test(text))
          add("logic","page-offset-one-indexed",n,srcOf(a),"EDGE");
        if(/leap/i.test(nm)&&/%\s*4\b/.test(srcOf(a))&&!/%\s*(100|400)/.test(text))
          add("logic","leap-year-century-rule",n,srcOf(a),"EDGE");
        if(/median/i.test(nm)&&a.type==="Member"&&a.computed&&!/%\s*2/.test(text)
           &&!/of\d|three|fixed/i.test(nm)
           &&!(a.object?.type==="Call"&&a.object.callee?.object?.type==="ArrayLit"
               &&a.object.callee.object.els.length%2===1))
          add("logic","median-even-length",n,srcOf(a),"EDGE");
        if(/^(is|has|can|should)[A-Z]/.test(nm)&&((a.type==="Literal"&&a.kind==="string")
            ||(a.type==="Ternary"&&a.cons.kind==="string"&&a.alt.kind==="string")))
          add("type","predicate-returns-string",n,`${nm} returns ${JSON.stringify(a.value)}`);
        if(/dequeue|fifo|queue|firstIn|nextInLine|processNext/i.test(nm)&&a.type==="Call"&&memberProp(a.callee)==="pop")
          add("logic","queue-uses-pop-lifo",n,srcOf(a));
        if(/stack|lifo|undo/i.test(nm)&&a.type==="Call"&&memberProp(a.callee)==="shift")
          add("logic","stack-uses-shift-fifo",n,srcOf(a));
        if(/^(last|lastItem|getLast)$/.test(nm)&&a.type==="Member"&&a.computed&&a.index?.value===0)
          add("logic","last-returns-first",n,srcOf(a));
        if(/^(first|firstItem|getFirst)$/.test(nm)&&((a.type==="Member"&&a.computed&&a.index?.type==="Binary"&&a.index.op==="-")
            ||(a.type==="Call"&&memberProp(a.callee)==="at"&&srcOf(a.args[0]).includes("-"))))
          add("logic","first-returns-last",n,srcOf(a));
      });
      // max/min inverted ternary
      walk(node.body,n=>{ if(n.type==="Ternary"&&n.test.type==="Binary"){
        const t=n.test;
        if(/^max/i.test(ctx.name)&&t.op==="<"&&srcOf(n.cons)===srcOf(t.left)&&srcOf(n.alt)===srcOf(t.right))
          add("logic","max-returns-min",n,srcOf(n));
        if(/^min/i.test(ctx.name)&&t.op===">"&&srcOf(n.cons)===srcOf(t.left)&&srcOf(n.alt)===srcOf(t.right))
          add("logic","min-returns-max",n,srcOf(n)); }});
    }
  }
  function visit(stmt){
    if(!stmt) return;
    switch(stmt.type){
      case "Block": scopeStack.push(new Map()); visitBlockBody(stmt.body); scopeStack.pop(); return;
      case "VarDecl": for(const d of stmt.decls){
          if(d.init) visitExpr(d.init);
          const info={kind:stmt.kind,param:false,tainted:d.init?tainted(d.init):false,
            aliasOf:d.init?.type==="Ident"?d.init.name:null, type:d.init?typeOf(d.init):"unknown",
            initKind:d.init?.type==="New"?srcOf(d.init.callee):null,
            fromFind:d.init?.type==="Call"&&/\.(find|querySelector|getElementById)$/.test(srcOf(d.init.callee)),
            fromNullable:(d.init?.type==="Call"&&/\.(find|findLast|querySelector|getElementById|closest|pop|shift|at|get)$/.test(srcOf(d.init.callee)))
              ||(d.init?.type==="Call"&&/^(find|lookup|query|select|current|selected)/i.test(nameOf(d.init.callee)||""))
              ||(d.init?.type==="Call"&&/^(get|load|fetch)/i.test(nameOf(d.init.callee)||"")
                 &&/user|account|item|result|profile|record|node|selected|current|customer|order|scene/i.test(d.name||""))
              ||(d.init?.type==="Ternary"&&(d.init.cons.kind==="null"||d.init.alt.kind==="null"))
              ||(d.init?.type==="Member"&&/^(selected|current|active|address|profile|parent|owner)$/.test(d.init.prop||"")),
            stringDecimal:d.init?.type==="Literal"&&d.init.kind==="string"&&/^-?\d+\.\d+$/.test(d.init.value),
            stringFalse:d.init?.type==="Literal"&&d.init.value==="false",
            initRoot:d.init?rootIdent(d.init):null,
            initLiteralNonzero:d.init?.type==="Literal"&&typeof d.init.value==="number"&&d.init.value!==0,
            fromIndex0:d.init?.type==="Member"&&d.init.computed&&d.init.index?.value===0?rootIdent(d.init):null,
            decimal:d.init?.type==="Literal"&&typeof d.init.value==="number"&&!Number.isInteger(d.init.value)};
          if(d.name) declare(d.name,info);
          for(const nm of d.names||[]) declare(nm,{kind:stmt.kind,type:"unknown",tainted:info.tainted});
          // missing await: const x = asyncFn(); x used as value later handled at use site via flag
          if(d.name&&d.init?.type==="Call"&&asyncFns.has(nameOf(d.init.callee))) lookup(d.name).unawaitedAsync=true;
          if(d.name&&d.init?.type==="Call"&&/^(fetch|load|save|send|read|request|download|upload|getPrice|fetchPrice)/i.test(nameOf(d.init.callee)||"")
             &&!(allFns.has(nameOf(d.init.callee))&&!asyncFns.has(nameOf(d.init.callee))))
            lookup(d.name).unawaitedAsyncName=true;
        } return;
      case "FunctionDecl": declare(stmt.name,{kind:"function",type:"function"}); visitFunction(stmt,stmt.name); return;
      case "ClassDecl": if(stmt.body) visit(stmt.body); return;
      case "If": {
          visitExpr(stmt.test);
          if(stmt.test.type==="Assign") add("logic","assign-in-condition",stmt.test,srcOf(stmt.test));
          if(stmt.cons?.type==="Block"&&stmt.cons.body.length===0) add("logic","empty-branch",stmt,"if {} empty");
          // check-then-await-act: condition on outer/shared var, await+mutate inside
          const condVars=new Set(); walk(stmt.test,n=>{if(n.type==="Ident")condVars.add(n.name);});
          let hasAwait=false, mutatesShared=null;
          walk(stmt.cons,n=>{ if(n.type==="Unary"&&n.op==="await")hasAwait=true;
            if((n.type==="Assign"||n.type==="Update")){ const r=rootIdent(n.left||n.arg);
              if(r&&(condVars.has(r)||isOuter(r)||!lookup(r)||lookup(r)?.param
                     ||[...condVars].some(v=>lookup(v)?.initRoot===r))) mutatesShared=r; } });
          const condText=srcOf(stmt.test);
          if(hasAwait&&mutatesShared&&([...condVars].some(v=>isOuter(v)||!lookup(v)||v===mutatesShared||lookup(v)?.initRoot===mutatesShared)
              ||/balance|stock|inventory|seat|count|available|funds|credit|quota|remaining/i.test(condText+" "+mutatesShared)))
            add("concurrency","check-then-await-race",stmt,`check ${[...condVars].join(",")} then await then mutate ${mutatesShared}`);
          withGuards(guardNames(stmt.test,true),()=>visit(stmt.cons));
          if(stmt.alt){ // subsumed else-if interval check
            if(stmt.alt.type==="If") checkSubsumed(stmt,stmt.alt);
            withGuards(guardNames(stmt.test,false),()=>visit(stmt.alt)); }
        } return;
      case "While": case "DoWhile": visitExpr(stmt.test);
        if(stmt.test.type==="Assign") add("logic","assign-in-condition",stmt.test,srcOf(stmt.test));
        loopDepth++; visit(stmt.body); loopDepth--; return;
      case "For": if(stmt.init){ if(stmt.init.type==="VarDecl")visit(stmt.init); else visitExpr(stmt.init); }
        if(stmt.test)visitExpr(stmt.test); if(stmt.update)visitExpr(stmt.update);
        { const bounded=new Set(); walk(stmt.test,n=>{ if(n.type==="Binary"&&["<","<="].includes(n.op)
            &&n.right.type==="Member"&&n.right.prop==="length") bounded.add(rootIdent(n.right)); });
          const lv=stmt.init?.type==="VarDecl"?stmt.init.decls.map(d=>d.name).filter(Boolean):[];
          loopVarStack.push(...lv); loopDepth++;
          withGuards(bounded,()=>visit(stmt.body)); loopDepth--; lv.forEach(()=>loopVarStack.pop()); }
        return;
      case "ForOf": if(stmt.init){ if(stmt.init.type==="VarDecl")visit(stmt.init); else visitExpr(stmt.init); }
        visitExpr(stmt.right);
        { const lv=stmt.init?.type==="VarDecl"?stmt.init.decls.flatMap(d=>[d.name,...(d.names||[])]).filter(Boolean):[];
          loopVarStack.push(...lv); loopDepth++; visit(stmt.body); loopDepth--; lv.forEach(()=>loopVarStack.pop()); }
        return;
      case "Switch": { visitExpr(stmt.disc);
          if(!stmt.cases.some(c=>c.test===null)) add("type","non-exhaustive-switch",stmt,"switch without default","EDGE");
          stmt.cases.forEach((c,idx)=>{ if(c.test)visitExpr(c.test);
            const hasExit=c.body.some(s=>["Break","Return","Throw"].includes(s.type));
            if(c.body.length&&!hasExit&&idx<stmt.cases.length-1)
              add("logic","switch-fallthrough",c.body[0],"case falls through without break/return");
            c.body.forEach(visit); });
        } return;
      case "Try": tryDepth++; visit(stmt.block); tryDepth--;
        if(stmt.handler){ scopeStack.push(new Map()); if(stmt.handler.param)declare(stmt.handler.param,{kind:"param",type:"unknown"});
          if(stmt.handler.body.body.length===0) { add("safety","empty-catch-swallow",stmt,"catch {}"); add("effect","swallowed-error",stmt,"catch {}"); }
          walk(stmt.handler.body,n=>{ if(n.type==="Return"&&n.arg&&(n.arg.value===true||n.arg.value==="success"||n.arg.value==="ok"))
            add("effect","swallowed-error-success",n,"catch returns success"); });
          visitBlockBody(stmt.handler.body.body); scopeStack.pop(); }
        if(stmt.finalizer) visit(stmt.finalizer); return;
      case "Return": if(stmt.arg){ visitExpr(stmt.arg);
          const ctx2=fnStack.at(-1);
          if(stmt.arg.type==="Ident"&&isOuter(stmt.arg.name)&&ctx2
             &&/^(create|make|build|new|getQuote|quote|compute|calc)/i.test(ctx2.name)
             &&!/cache|singleton|registry|config|settings/i.test(stmt.arg.name))
            add("effect","shared-object-return",stmt,`${ctx2.name} returns shared ${stmt.arg.name}; callers not independent`,"EDGE");
        } return;
      case "Throw": visitExpr(stmt.arg); return;
      case "ExprStmt": visitExpr(stmt.expr,true); return;
      default: walk(stmt,n=>{ if(n!==stmt&&n.type&&/^(Call|Assign|Binary|Member)$/.test(n.type)){} }); return;
    }
  }
  function checkSubsumed(outer, inner){
    const iv = t => { if(t?.type!=="Binary")return null;
      const id=nameOf(t.left), lit=t.right?.type==="Literal"?t.right.value:null;
      if(!id||typeof lit!=="number")return null;
      if(t.op===">")return{id,lo:lit,loIncl:false}; if(t.op===">=")return{id,lo:lit,loIncl:true};
      if(t.op==="<")return{id,hi:lit,hiIncl:false}; if(t.op==="<=")return{id,hi:lit,hiIncl:true}; return null; };
    const a=iv(outer.test), b=iv(inner.test); if(!a||!b||a.id!==b.id)return;
    if(a.lo!==undefined&&b.lo!==undefined&&b.lo>=a.lo) add("logic","unreachable-subsumed-branch",inner,srcOf(inner.test));
    if(a.hi!==undefined&&b.hi!==undefined&&b.hi<=a.hi) add("logic","unreachable-subsumed-branch",inner,srcOf(inner.test));
  }
  function visitExpr(n, isStatement=false){
    if(!n||typeof n!=="object"||!n.type) return;
    const ctx=fnStack.at(-1);
    switch(n.type){
      case "Ident": { if(ctx) ctx.reads.add(n.name);
          if(ctx&&ctx.awaited&&ctx.outerPending.has(n.name)&&!ctx.outerFlagged.has(n.name)){
            ctx.outerFlagged.add(n.name);
            add("concurrency","shared-state-across-await",n,`${n.name} written before await, read after — concurrent call can overwrite`,"EDGE"); }
          const d=lookup(n.name);
          if(d?.unawaitedAsync && isStatement===false) { /* use site checked by parent */ }
        } return;
      case "Literal": case "This": return;
      case "Template": (n.exprs||[]).forEach(e=>visitExpr(e)); return;
      case "ArrayLit": n.els.forEach(e=>visitExpr(e)); return;
      case "ObjectLit": { const seen=new Set();
          for(const p of n.props){ if(seen.has(p.key)) add("data","duplicate-object-key",{line:p.line},p.key); seen.add(p.key); visitExpr(p.value); }
        } return;
      case "Arrow": case "FunctionExpr": visitFunction(n,n.name); return;
      case "Unary": {
          if(n.op==="await"){ if(ctx)ctx.awaited=true; visitExpr(n.arg); return; }
          if(n.op==="!"&&n.arg.type==="Binary"&&["===","!==","==","!="].includes(n.arg.op))
            add("logic","negated-comparison-trap",n,srcOf(n));
          if(n.op==="delete"&&n.arg.type==="Member"){ const r=rootIdent(n.arg); if(r&&isParamAlias(r)) add("effect","arg-mutation",n,srcOf(n),"EDGE"); }
          visitExpr(n.arg); return; }
      case "Update": { const r=rootIdent(n.arg); const d=r?lookup(r):null;
          if(r&&ctx?.awaited&&ctx.reads.has(r)&&(isOuter(r)||d?.param||n.arg.type==="Member"))
            add("concurrency","read-await-write-race",n,srcOf(n),"EDGE");
          if(d?.kind==="const") add("type","const-reassign",n,srcOf(n));
          if(r&&ctx&&ctx.awaited&&(isOuter(r)||!d)) add("concurrency","shared-incr-across-await",n,srcOf(n));
          if(r&&isOuter(r)&&ctx&&/pure|compute|get|calc|query|check|is[A-Z]|has[A-Z]/.test(ctx.name)) add("effect","hidden-outer-mutation",n,srcOf(n),"EDGE");
          visitExpr(n.arg); return; }
      case "Ternary": visitExpr(n.test);
          withGuards(guardNames(n.test,true),()=>visitExpr(n.cons));
          withGuards(guardNames(n.test,false),()=>visitExpr(n.alt)); return;
      case "Binary": {
          for(const side of [n.left,n.right]) if(side.type==="Ident"&&lookup(side.name)?.unawaitedAsyncName)
            add("concurrency","missing-await-var-use",n,`${side.name} is an unawaited promise used as a value`,"EDGE");
          // && guard: right side guarded by left
          if(n.op==="&&"){ visitExpr(n.left); withGuards(guardNames(n.left,true),()=>visitExpr(n.right)); return; }
          if(n.op==="||"){ visitExpr(n.left); withGuards(guardNames(n.left,false),()=>visitExpr(n.right)); return; }
          visitExpr(n.left); visitExpr(n.right);
          if((n.op==="=="||n.op==="!=")&&n.left.kind!=="null"&&n.right.kind!=="null"&&n.left.kind!=="undefined"&&n.right.kind!=="undefined"){
            const a=typeOf(n.left),b=typeOf(n.right);
            if(a!=="unknown"&&b!=="unknown"&&a!==b) add("type","loose-equality-coercion",n,srcOf(n));
            else if(a==="unknown"||b==="unknown") add("type","loose-equality-coercion",n,srcOf(n),"EDGE");
          }
          if(n.op==="<="&&n.right.type==="Member"&&n.right.prop==="length") add("logic","off-by-one-length",n,srcOf(n));
          if((n.op==="/"||n.op==="%")){
            if(n.right.type==="Literal"&&n.right.value===0) add("safety","div-by-literal-zero",n,srcOf(n));
            else if(n.right.type==="Ident"&&!guards.has(n.right.name)
                    &&!(lookup(n.right.name)?.initLiteralNonzero)
                    &&(/count|total|length|size|num|denom|divisor|qty|quantity|items|users|orders|days|hours|people|seats|units/i.test(n.right.name)
                        &&!/pageSize|perPage|batchSize|chunkSize/i.test(n.right.name)
                        ||(ctx&&/^(divide|division|quotient|ratio)/i.test(ctx.name))))
              add("safety","div-by-unguarded-var",n,srcOf(n),"EDGE");
            else if(n.right.type==="Member"&&/^(length|count|total|size|num|denominator|divisor|qty|quantity)$/.test(n.right.prop||"")&&!guards.has(rootIdent(n.right))&&!guards.has(srcOf(n.right)))
              add("safety","div-by-unguarded-var",n,srcOf(n),"EDGE");
          }
          if(n.op==="+"){
            const a=typeOf(n.left),b=typeOf(n.right);
            const strNum = (x,y)=>x.type==="Literal"&&x.kind==="string"&&/^-?\d+(\.\d+)?$/.test(x.value)&&(typeOf(y)==="number"||y.type==="Ident");
            if(strNum(n.left,n.right)||strNum(n.right,n.left)) add("type","string-number-concat",n,srcOf(n));
            else if((a==="array"||b==="array")) add("type","array-plus-coercion",n,srcOf(n));
            else if(((a==="string"&&n.right.type==="Ident")||(b==="string"&&n.left.type==="Ident"))
                    &&!/label|text|message|title|greeting|prefix|suffix|display/i.test(srcOf(n.left)+" "+srcOf(n.right))
                    &&(ctx&&/total|sum|add|price|amount|calc|count|qty/i.test(ctx.name)
                       ||/price|cost|amount|total|qty|count|num|value|rate|score|age/i.test(srcOf(n.left)+" "+srcOf(n.right))))
              add("type","string-number-concat",n,srcOf(n),"EDGE");
            else if(((a==="string"&&n.right.type==="Ident")||(b==="string"&&n.left.type==="Ident"))
                    &&/price|cost|amount|total|qty|count|num|value|rate/i.test(srcOf(n.left)+" "+srcOf(n.right))
                    &&!/label|text|message|title|name/i.test(srcOf(n.left)+" "+srcOf(n.right)))
              add("type","string-number-concat",n,srcOf(n),"EDGE");
            else if(a==="string"&&b==="string"&&ctx&&/^(total|sum|add|checkout|price|bill|calculate)/i.test(ctx.name))
              add("type","string-number-concat",n,srcOf(n),"EDGE");
            else { const sSide=a==="string"?n.left:b==="string"?n.right:null;
              const oSide=sSide===n.left?n.right:n.left;
              const sName=srcOf(sSide||{}), oName=srcOf(oSide||{});
              const labelish=/label|text|message|title|display|greeting|prefix|suffix|name$/i.test(sName)
                ||(sSide?.type==="Literal"&&/[\s:]/.test(String(sSide.value)));
              if(sSide&&!labelish&&((typeOf(oSide)==="number")
                  ||(/price|cost|amount|total|balance|qty|count|rate|fee|tax|sum/i.test(sName)
                     &&/qty|count|quantity|amount|total|price|cost|num|sum|balance|age|size/i.test(oName))
                  ||(ctx&&/^(total|sum|add|checkout|price|bill)/i.test(ctx.name)&&oSide.type==="Ident")))
                add("type","string-number-concat",n,srcOf(n),"EDGE"); }
          }
          if(["-","*"].includes(n.op)&&((typeOf(n.left)==="string"&&n.left.type==="Literal")||(typeOf(n.right)==="string"&&n.right.type==="Literal")))
            add("type","implicit-string-number",n,srcOf(n));
          if((n.op==="==="||n.op==="!==")&&((/\bid\b|Id$|_id/i.test(srcOf(n.left))&&n.right.kind==="number")
              ||(/\bid\b|Id$|_id/i.test(srcOf(n.right))&&n.left.kind==="number")
              ||(/\bid\b|Id$|_id/i.test(srcOf(n.left))&&n.right.kind==="string"&&/^\d+$/.test(n.right.value||""))))
            add("type","id-type-strict-equality",n,srcOf(n),"EDGE");
          if((n.op==="==="||n.op==="!==")&&(/\.dataset\./.test(srcOf(n.left))&&n.right.kind==="number"
              ||/\.dataset\./.test(srcOf(n.right))&&n.left.kind==="number"))
            add("type","dataset-string-vs-number",n,srcOf(n));
          if((n.op==="==="||n.op==="!==")&&((n.left.kind==="string"&&/^(true|false)$/.test(n.left.value||""))
              ||(n.right.kind==="string"&&/^(true|false)$/.test(n.right.value||""))))
            add("type","boolean-string-compare",n,srcOf(n),"EDGE");
          if(n.op==="*"&&n.right.value===100&&n.left.type==="Call"&&/^Math\.(round|floor|trunc)$/.test(srcOf(n.left.callee)))
            add("data","rounding-before-cents",n,srcOf(n));
          if(n.op==="==="&&n.left.type==="Unary"&&n.left.op==="typeof"&&n.right.value==="object")
            add("type","typeof-null-trap",n,srcOf(n),"EDGE");
          if((n.op==="==="||n.op==="!==")&&n.left.type==="Ident"&&n.right.type==="Ident"&&n.left.name===n.right.name&&n.op==="===")
            add("logic","self-comparison",n,srcOf(n),"EDGE");
          return; }
      case "Assign": {
          visitExpr(n.right);
          const left=n.left;
          if(left.type==="Ident"){
            const d=lookup(left.name);
            if(d?.kind==="const") add("type","const-reassign",n,srcOf(n));
            if(!d&&ctx) add("effect","global-assignment",n,srcOf(n),"EDGE");
            if(d&&isOuter(left.name)&&ctx&&n.op!=="="&&/pure|compute|get|calc|query|check|is[A-Z]|has[A-Z]/.test(ctx.name)) add("effect","hidden-outer-mutation",n,srcOf(n),"EDGE");
            if(d&&isOuter(left.name)&&ctx&&n.op==="="&&ctx.awaited&&ctx.reads.has(left.name))
              add("concurrency","read-await-write-race",n,srcOf(n));
            if(d&&isOuter(left.name)&&ctx?.async&&!ctx.awaited
               &&(/current|active|selected|shared|global|session|scene|state|context|cache|pending|latest/i.test(left.name)
                   ||[...(function*(){let q=[n.right];while(q.length){const m=q.pop();if(m?.type==="Ident")yield m.name;for(const k in m||{}){const v=m[k];if(Array.isArray(v))q.push(...v);else if(v&&typeof v==="object"&&v.type)q.push(v);}}})()].some(x=>lookup(x)?.param)))
              ctx.outerPending.add(left.name);
            if(d){ d.tainted=tainted(n.right); d.type=typeOf(n.right); d.aliasOf=n.right.type==="Ident"?n.right.name:null; }
          } else if(left.type==="Member"){
            visitExpr(left.object); if(left.computed)visitExpr(left.index);
            const r=rootIdent(left);
            if((left.prop==="innerHTML"||left.prop==="outerHTML")&&tainted(n.right)) add("security","innerhtml-unsanitized",n,srcOf(n));
            else if((left.prop==="innerHTML"||left.prop==="outerHTML")&&n.right.type!=="Literal"
                    &&!/sanitize|escape|DOMPurify/i.test(srcOf(n.right))
                    &&!/escapeHtml|sanitize|DOMPurify/i.test(text.split("\n")[n.line-1]||"")
                    &&!/^(icon|svg|template|staticHtml|safeHtml|trustedHtml)$/i.test(srcOf(n.right)))
              add("security","innerhtml-unsanitized",n,srcOf(n),"EDGE");
            if(left.prop==="__proto__") add("security","proto-pollution",n,srcOf(n));
            if(r&&isParamAlias(r)&&!["textContent","value","className","disabled","checked","style","src","href","alt","title","tabIndex","innerHTML"].includes(left.prop)
               &&!/^(el|element|node|canvas|ctx|context|target|dom|button|input|event|e)$/.test(r)
               &&!(ctx&&/^(set|update|rename|apply|mutate|assign|move|resize|rotate|scale|toggle|mark|clear|reset|init|configure|attach|detach|render|draw|mount|add|append|insert|push|remove|delete|increment|decrement|register|record|store|save|load|open|close|select|deselect)/i.test(ctx.name)))
              add("effect","arg-mutation",n,srcOf(n),"EDGE");
            if(left.prop==="href"&&tainted(n.right)) add("security","href-tainted",n,srcOf(n),"EDGE");
            if(ctx&&/^(update|patch|edit|modify)/i.test(ctx.name)&&n.right.type==="ObjectLit"
               &&!n.right.props.some(pr=>pr.key==="...")&&left.type==="Member")
              add("data","partial-replace-wipes-record",n,srcOf(n),"EDGE");
            if(r&&ctx?.awaited&&ctx.reads.has(r)
               &&/balance|stock|count|available|funds|seats|inventory|remaining|quota|total|cache|loaded|initialized|ready|instance|singleton|data|value/i.test(left.prop||""))
              add("concurrency","read-await-write-race",n,srcOf(n),"EDGE");
            if(r&&isOuter(r)&&ctx&&/^(get|compute|calc|quote|price|pure|create|make|build|new)/i.test(ctx.name)
               &&!/cache|singleton|registry/i.test(r))
              add("effect","shared-global-mutation",n,srcOf(n),"EDGE");
            if(left.prop==="innerHTML"&&n.op==="+="&&loopDepth>0) add("performance","innerhtml-in-loop",n,srcOf(n),"EDGE");
            if(left.computed&&left.index?.type==="Ident"&&(loopDepth>0||(ctx&&/merge|extend|copy|assign|clone|defaults/i.test(ctx.name)))
               &&!/__proto__|prototype|constructor/.test(text))
              add("security","proto-pollution-copy",n,srcOf(n),"EDGE");
            { const rr=rootIdent(left); if(rr&&ctx?.async&&!ctx.awaited&&isOuter(rr)
               &&/current|active|selected|shared|global|session|scene|state|context|cache|pending|latest/i.test(rr)) ctx.outerPending.add(rr); }
            if(n.op==="+="&&loopDepth>0&&typeOf(n.right)==="string") add("performance","string-concat-in-loop",n,srcOf(n),"EDGE");
          }
          return; }
      case "Member": { visitExpr(n.object); if(n.computed)visitExpr(n.index);
          const r=rootIdent(n);
          if(n.computed&&n.index?.type==="Binary"&&n.index.op==="-"&&n.index.right.value===1
             &&!(n.index.left.type==="Member"&&n.index.left.prop==="length"))
            add("safety","unchecked-index-arith",n,srcOf(n),"EDGE");
          if(n.computed&&n.index?.type==="Member"&&n.index.prop==="length"
             &&rootIdent(n.index)===rootIdent(n))
            add("safety","index-at-length",n,srcOf(n));
          if(n.computed&&n.index?.type==="Binary"&&n.index.op==="+"&&n.index.left.prop==="length")
            add("safety","index-past-length",n,srcOf(n));
          if(n.object.type==="Member"&&n.object.computed&&n.object.index?.value===0&&!n.optional){
            const arr=rootIdent(n.object); if(arr&&!guards.has(arr)) add("safety","empty-list-index-deref",n,srcOf(n),"EDGE"); }
          if(n.object.type==="Ident"&&lookup(n.object.name)?.unawaitedAsyncName&&n.prop!=="then"&&n.prop!=="catch")
            add("concurrency","missing-await-var-use",n,`${n.object.name} is an unawaited promise dereferenced`,"EDGE");
          if(n.object.type==="Ident"&&!n.optional){ const d=lookup(n.object.name);
            if((d?.fromFind||d?.fromNullable)&&!guards.has(n.object.name)) add("safety","unchecked-null-deref",n,srcOf(n),"EDGE");
            if(d?.fromIndex0&&!guards.has(d.fromIndex0)&&!guards.has(n.object.name)) add("safety","empty-list-index-deref",n,srcOf(n),"EDGE"); }
          if(!n.optional&&n.object.type==="Member"&&!n.object.computed&&n.object.prop
             &&/^(selected|current|active|focused|chosen|picked|hovered|first|last|head|tail|parent|owner|found|result|item|entry|child|prev|next|previous|primary|main|address|profile|account|customer|details|metadata|settings|config|info|data|record|node|target|source|origin|destination|billing|shipping|contact|author|editor|manager|leader|winner|champion|theme|preferences|appearance|options|locale|database|connection|auth|session)$/.test(n.object.prop)
             ||(!n.optional&&n.object.type==="Member"&&/^(current|active|selected|focused|chosen)[A-Z]/.test(n.object.prop||""))){
            if(!guards.has(srcOf(n.object))&&!guards.has(rootIdent(n.object)))
              add("safety","unchecked-nullable-deref",n,srcOf(n),"EDGE"); }
          if(!n.optional&&n.object.type==="Member"&&n.object.computed&&n.object.index?.type!=="Literal"){
            const arr=rootIdent(n.object);
            if(arr&&!guards.has(arr)&&!guards.has(srcOf(n.object)))
              add("safety","unchecked-index-deref",n,srcOf(n),"EDGE"); }
          if(!n.optional&&n.object.type==="Ident"&&/may be null|can be null|possibly null|nullable|might be undefined|may be undefined|may be missing|possibly undefined|or null\b/i.test(text)
             &&!guards.has(n.object.name)&&n.prop!=="length")
            add("safety","unchecked-null-deref",n,srcOf(n),"EDGE");
          if(!n.optional&&n.object.type==="Call"&&/^(find|findLast|querySelector|getElementById|closest|pop|shift|at|get)$/.test(memberProp(n.object.callee)||"")){
            const recv=rootIdent(n.object.callee);
            if(!guards.has("has:"+recv)) add("safety","unchecked-null-deref",n,srcOf(n),"EDGE"); }
          return; }
      case "New": visitExpr(n.callee); (n.args||[]).forEach(a=>visitExpr(a));
          if(/^Date(\(|$)/.test(srcOf(n.callee))&&ctx&&/key|hash|cache|pure|determin|stable|fingerprint/i.test(ctx.name))
            add("effect","nondeterminism-in-pure",n,"new Date() in "+ctx.name);
          if(/^RegExp(\(|$)/.test(srcOf(n.callee))&&loopDepth>0) add("performance","regex-in-loop",n,srcOf(n),"EDGE");
          return;
      case "Call": {
          const calleeName=nameOf(n.callee), calleeSrc=srcOf(n.callee), prop=memberProp(n.callee);
          n.args.forEach(a=>visitExpr(a));
          if(n.callee.type==="Member") visitExpr(n.callee);
          // security sinks (taint)
          if(calleeName==="eval"||calleeSrc==="Function") add("security","eval",n,srcOf(n));
          if(prop==="write"&&rootIdent(n.callee)==="document"&&n.args.some(tainted)) add("security","document-write-tainted",n,srcOf(n));
          if(prop==="insertAdjacentHTML"&&n.args[1]&&(tainted(n.args[1])||n.args[1].type!=="Literal")
             &&!/sanitize|escape|DOMPurify/i.test(srcOf(n.args[1])))
            add("security","innerhtml-unsanitized",n,srcOf(n),"EDGE");
          if(/^(exec|execSync|spawn)$/.test(prop||calleeName||"")&&n.args.some(tainted)
             &&n.callee.object?.kind!=="regex"&&!/regex|pattern/i.test(rootIdent(n.callee)||"")) add("security","shell-concat",n,srcOf(n));
          if(/^(query|execute|execSQL)$/.test(prop||"")&&n.args.some(a=>tainted(a)&&(a.type==="Binary"||a.type==="Template")))
            add("security","sql-concat",n,srcOf(n));
          if(/^(readFile|writeFile|createReadStream|createWriteStream|sendFile|unlink|open|readFileSync|writeFileSync|join|resolve|openFile|loadFile)$/.test(prop||calleeName||"")
             &&n.args.some(a=>tainted(a))&&!n.args.some(a=>/basename|sanitize/i.test(srcOf(a)))
             &&!/startsWith/.test(text))
            add("security","path-traversal-concat",n,srcOf(n));
          if(calleeSrc==="Math.random"&&ctx&&/token|secret|password|session|otp|reset|auth/i.test(ctx.name+" "+text.slice(Math.max(0,(n.line-3)*40))))
            { /* name-context only below */ }
          if(calleeSrc==="Math.random"||calleeSrc==="Date.now"){
            const near=text.split("\n").slice(Math.max(0,n.line-3),n.line+1).join(" ");
            const fnPure=ctx&&/key|hash|fingerprint|checksum|cache|pure|determin|stable|signature/i.test(ctx.name)
              &&!/random|shuffle|uuid|jitter|sample|dice/i.test(ctx.name);
            if(calleeSrc==="Math.random"&&/token|secret|password|session|otp|reset|auth|key/i.test(near)) add("security","weak-random-secret",n,srcOf(n));
            if(fnPure||/pure|deterministic|same input|reproducible|seed|cacheKey|fingerprint|checksum/i.test(near)
               ||/\b(cacheKey|key|hash|fingerprint|checksum)\w*\s*=/.test(near))
              add("effect","nondeterminism-in-pure",n,srcOf(n));
          }
          if(calleeSrc==="Math.max"&&n.args[1]?.type==="Call"&&srcOf(n.args[1].callee)==="Math.min"
             &&n.args[0]?.type==="Ident"&&/max|hi|upper/i.test(n.args[0].name))
            add("logic","clamp-bounds-swapped",n,srcOf(n));
          if(calleeSrc==="Math.min"&&n.args[1]?.type==="Call"&&srcOf(n.args[1].callee)==="Math.max"
             &&n.args[0]?.type==="Ident"&&/min|lo|lower/i.test(n.args[0].name))
            add("logic","clamp-bounds-swapped",n,srcOf(n));
          // data
          if(calleeSrc==="JSON.parse"&&tryDepth===0){ add("data","unguarded-json-parse",n,srcOf(n),"EDGE");
            add("safety","unguarded-json-parse-crash",n,srcOf(n),"EDGE"); }
          if(calleeSrc==="JSON.stringify"&&n.args[0]){ const a=n.args[0];
            if(a.type==="New"&&/Map|Set/.test(srcOf(a.callee))) add("data","stringify-map-set-lossy",n,srcOf(n));
            else if(a.type==="Ident"&&/Map|Set/.test(lookup(a.name)?.initKind||"")) add("data","stringify-map-set-lossy",n,srcOf(n)); }
          if(calleeName==="parseInt"){
            const a=n.args[0]; if(a&&(lookup(nameOf(a))?.decimal||lookup(nameOf(a))?.stringDecimal
                ||(a.type==="Literal"&&a.kind==="string"&&/^-?\d+\.\d+$/.test(a.value))
                ||/price|amount|money|cost|total|cents/i.test(srcOf(a))
                ||(ctx&&/cent|price|money|amount|total|parsePrice|toCents/i.test(ctx.name))
                ||/cents|price|money/i.test(text.split("\n")[n.line-1]||"")))
              add("data","parseint-truncates-decimal",n,srcOf(n)); }
          if(calleeName==="Boolean"&&(n.args[0]?.value==="false"||lookup(nameOf(n.args[0]))?.stringFalse))
            add("type","boolean-string-false",n,srcOf(n));
          if((calleeSrc==="Math.floor"||calleeSrc==="Math.trunc")
             &&(/price|amount|money|cost|total|cents/i.test(srcOf(n.args[0]||{}))||(ctx&&/\bcents?\b|toCents|price|money/i.test(ctx.name))))
            add("data","floor-truncates-money",n,srcOf(n),"EDGE");
          if(prop==="sort"&&n.args[0]&&(n.args[0].type==="Arrow"||n.args[0].type==="FunctionExpr")){
            let boolCmp=false; walk(n.args[0].body,m=>{ if(m.type==="Binary"&&[">","<",">=","<=","==="].includes(m.op)) boolCmp=true;
              if(m.type==="Return"&&m.arg?.type==="Binary"&&[">","<"].includes(m.arg.op)) boolCmp=true; });
            const bodySrc=srcOf(n.args[0].body);
            if(boolCmp&&!/[-]/.test(bodySrc)) add("logic","sort-comparator-boolean",n,srcOf(n),"EDGE"); }
          if(prop&&/^(toFixed|toPrecision|toExponential)$/.test(prop)){
            const recv=n.callee.object, rt=typeOf(recv);
            if(rt==="string"||/text|str|label|name|title/i.test(srcOf(recv)))
              add("type","number-method-on-string",n,srcOf(n)); }
          if(prop&&/^(trim|toUpperCase|toLowerCase|split|replace|startsWith|endsWith)$/.test(prop)
             &&typeOf(n.callee.object)==="number")
            add("type","string-method-on-number",n,srcOf(n));
          if(ctx&&/delete|remove/i.test(ctx.name)&&/user|account|record|admin|handle|route|api/i.test(ctx.name)
             &&/^(delete|remove|destroy|splice)$/.test(prop||calleeName||"")
             &&!/auth|session|permission|role|isAdmin|owner|token|login/i.test(text))
            add("security","missing-auth-delete",n,srcOf(n),"EDGE");
          if(calleeSrc==="Promise.all"){ let writes=false;
            walk(n.args[0],m=>{ if(m.type==="Call"&&/append|write|save|insert|update/i.test(memberProp(m.callee)||nameOf(m.callee)||"")) writes=true; });
            if(writes) add("concurrency","parallel-writes-unordered",n,srcOf(n),"EDGE"); }
          if((prop==="includes"||prop==="indexOf"||prop==="has")&&n.args[0]
             &&((n.args[0].type==="Call"&&srcOf(n.args[0].callee)==="String")
                ||(n.args[0].type==="Literal"&&n.args[0].kind==="string"&&/^\d+$/.test(n.args[0].value)))
             &&/ids|numbers|counts|ages/i.test(srcOf(n.callee.object)))
            add("type","stringified-id-lookup",n,srcOf(n),"EDGE");
          if((prop==="map"||prop==="filter"||prop==="forEach")&&n.args[0]
             &&(n.args[0].type==="Arrow"||n.args[0].type==="FunctionExpr")){
            let reparse=null; walk(n.args[0].body,m=>{ if(m.type==="Call"&&(srcOf(m.callee)==="JSON.parse"||/^(query|fetch|load)$/.test(memberProp(m.callee)||""))) reparse=m; });
            if(reparse) add("performance","reparse-per-item",reparse,srcOf(reparse),"EDGE"); }
          if(prop==="addEventListener"&&ctx&&!/removeEventListener|once\s*:\s*true/.test(text))
            add("effect","listener-accumulation",n,srcOf(n),"EDGE");
          if(prop==="setItem"&&/password|token|secret/i.test(srcOf(n.args[0]||{})))
            add("security","secret-in-storage",n,srcOf(n),"EDGE");
          if(prop==="postMessage"&&n.args[1]?.value==="*") add("security","postmessage-wildcard",n,srcOf(n),"EDGE");
          if(calleeName==="Number"&&n.args[0]&&/id|bigint|big|amount|total/i.test(srcOf(n.args[0])))
            add("data","lossy-number-bigint",n,srcOf(n),"EDGE");
          // effect: mutating methods on param alias
          if(prop&&["push","splice","pop","shift","unshift","reverse","sort","fill"].includes(prop)){
            const r=rootIdent(n.callee); if(r&&isParamAlias(r)&&!(ctx&&/^(shuffle|add|append|insert|push|remove|delete|clear|set|update|register|record|collect|gather|undo|dequeue|pop|shift|next|process|consume|drain)/i.test(ctx.name))) add("effect",prop==="sort"?"sort-mutates-caller-array":"arg-mutation-method",n,srcOf(n),"EDGE"); }
          // concurrency
          if(prop==="forEach"&&n.args[0]?.async) add("concurrency","forEach-async",n,srcOf(n));
          if(calleeSrc==="Promise.all"){ let mut=null; walk(n.args[0],m=>{ if(m.type==="Call"&&["push","splice"].includes(memberProp(m.callee)||"")){const r=rootIdent(m.callee); if(r)mut=r;} });
            if(mut) add("concurrency","promise-all-shared-mutation",n,`Promise.all mutates shared ${mut}`,"EDGE"); }
          if(isStatement&&calleeName&&asyncFns.has(calleeName)){ add("concurrency","missing-await",n,srcOf(n)); add("effect","unhandled-async-effect",n,srcOf(n),"EDGE"); }
          else if(isStatement&&ctx?.async&&!["then","catch","finally"].includes(prop||"")
              &&((calleeName&&/^(save|send|write|upload|persist|store|sync|submit|delete|remove|update|create|post|put|patch)/i.test(calleeName)
                   &&!(allFns.has(calleeName)&&!asyncFns.has(calleeName)))
                  ||(prop&&/^(save|load|fetch|send|write|delete|update|upload|download|persist|store|sync|submit|create|remove)$/.test(prop))))
            { add("concurrency","missing-await-async-name",n,srcOf(n),"EDGE"); add("effect","unhandled-async-effect",n,srcOf(n),"EDGE"); }
          if(isStatement&&(prop==="map"||prop==="filter")&&n.args[0]?.async)
            add("concurrency","async-map-unawaited",n,srcOf(n));
          if(isStatement&&calleeName&&MUST_USE.test(calleeName)&&!asyncFns.has(calleeName))
            add("safety","ignored-result",n,srcOf(n),"EDGE");
          if(isStatement&&prop==="then") add("effect","unhandled-promise",n,srcOf(n),"EDGE");
          if(prop==="slice"&&n.args[1]?.type==="Binary"&&n.args[1].op==="-"&&n.args[1].right.value===1
             &&ctx&&/all|complete|copy|full|every/i.test(ctx.name))
            add("logic","slice-drops-last",n,srcOf(n),"EDGE");
          if(prop==="split"&&n.args[0]?.value===","&&ctx&&/csv|parse|import|row/i.test(ctx.name+" "+srcOf(n.callee.object))
             &&!/quote|parseCsv|csvParse/i.test(text.replace(/parseCsv/g,"")))
            add("data","csv-split-quoted",n,srcOf(n),"EDGE");
          if(calleeName==="parseInt"&&n.args[0]&&/\b(id|code|zip|postal|sku|account|phone|pin)\b/i.test(srcOf(n.args[0])))
            add("data","parseint-leading-zero",n,srcOf(n),"EDGE");
          if(/^(writeFile|writeFileSync)$/.test(prop||calleeName||"")
             &&((ctx&&/append|log|history|journal/i.test(ctx.name))||loopDepth>0)
             &&!/flag\s*:\s*["']a["']|appendFile/.test(text))
            add("data","overwrite-not-append",n,srcOf(n),"EDGE");
          if(prop==="join"&&n.args[0]?.value===","
             &&(/fields|row|cells|columns|values|record|csv/i.test(srcOf(n.callee))||(ctx&&/csv|export|serialize|writeRow|toRow/i.test(ctx.name)))
             &&!/quote|escape/i.test(text)&&!/replace\([^)]*""|'"'\s*\+|\\"\s*\+/.test(text))
            add("data","csv-unquoted-join",n,srcOf(n),"EDGE");
          if(prop==="reduce"&&n.args[0]?.async) add("performance","async-reduce-serial",n,srcOf(n),"EDGE");
          if((prop==="filter"||prop==="map"||prop==="forEach")&&n.args[0]
             &&(n.args[0].type==="Arrow"||n.args[0].type==="FunctionExpr")){
            let quad=null; walk(n.args[0].body,m=>{ if(m.type==="Call"&&/^(includes|indexOf|find|findIndex)$/.test(memberProp(m.callee)||"")
                &&(m.callee.object.type==="Ident"||m.callee.object.type==="Member")) quad=m; });
            if(quad) add("performance","linear-search-in-filter",quad,srcOf(quad),"EDGE"); }
          // performance in loop
          if(loopDepth>0){
            if(prop&&["includes","indexOf","find","findIndex"].includes(prop)
               &&(n.callee.object.type==="Ident"||n.callee.object.type==="Member")) add("performance","linear-search-in-loop",n,srcOf(n),"EDGE");
            if(prop==="sort") add("performance","sort-in-loop",n,srcOf(n),"EDGE");
            if(/Sync$/.test(prop||calleeName||"")) add("performance","sync-io-in-loop",n,srcOf(n));
            const recv=rootIdent(n.callee);
            const argUsesLoop=n.args.some(a=>{let hit=false;walk(a,m=>{if(m.type==="Ident"&&loopVarStack.includes(m.name))hit=true;});return hit;});
            if((prop&&/^(query|fetch|load|request|execute|get|find|save|update|delete|insert|read|write)$/.test(prop)
                 &&/^(db|api|client|repo|repository|store|server|http|remote|database)$/i.test(recv||""))
                ||(argUsesLoop&&((prop&&/^(query|fetch|load|request|execute|getById|findById|get|find)$/.test(prop))
                    ||(calleeName&&/^(query|fetch|load|request)/i.test(calleeName)))))
              add("performance","nplus1-query-in-loop",n,srcOf(n),"EDGE");
            if(prop&&/^(querySelector|querySelectorAll|getElementById)$/.test(prop))
              add("performance","dom-query-in-loop",n,srcOf(n),"EDGE");
            if((calleeSrc==="JSON.parse"||calleeSrc==="JSON.stringify")&&argUsesLoop)
              add("performance","json-in-loop",n,srcOf(n),"EDGE");
          }
          return; }
      case "Sequence": visitExpr(n.left); visitExpr(n.right); return;
      default: walk(n,m=>{ if(m!==n) visitExpr(m); }); return;
    }
  }
  // loop nesting: second pass with AST depth (visitExpr loopDepth covers calls;
  // nested-loop itself needs statement-level depth)
  (function loopScan(node,collections){
    if(!node||typeof node!=="object")return;
    const isLoop=["For","ForOf","While","DoWhile"].includes(node.type);
    let coll=null;
    if(node.type==="ForOf") coll=rootIdent(node.right);
    if(node.type==="For"){ walk(node.test,m=>{ if(m.type==="Member"&&m.prop==="length") coll=rootIdent(m); }); }
    let compares=false; walk(node.body,m=>{ if(m.type==="Binary"&&["===","=="].includes(m.op)) compares=true; });
    let constBound=false; if(node.type==="For") walk(node.test,m=>{ if(m.type==="Binary"&&(m.right?.type==="Literal"&&typeof m.right.value==="number")) constBound=true; });
    if(isLoop&&collections.length&&!constBound&&(coll===null||collections.includes(coll)||compares))
      add("performance","nested-loop",node,"loop inside loop over "+(coll||"same/unknown collection"),"EDGE");
    const next=isLoop?[...collections,coll]:collections;
    for(const k of Object.keys(node)){const v=node[k];
      if(Array.isArray(v))v.forEach(c=>loopScan(c,next));
      else if(v&&typeof v==="object"&&v.type)loopScan(v,next);}
  })(ast,[]);
  // schema drift: snake_case read where camelCase twin exists in source
  walk(ast,n=>{ if(n.type==="Member"&&n.prop&&/^[a-z]+_[a-z]+$/.test(n.prop)){
    const camel=n.prop.replace(/_([a-z])/g,(_,c)=>c.toUpperCase());
    if(new RegExp(`\\b${camel}\\b`).test(text)) add("data","schema-name-drift",n,`${n.prop} vs ${camel}`,"EDGE"); }});
  // await-in-loop (statement scan)
  walk(ast,n=>{ if(["For","ForOf","While"].includes(n.type)){
    let hasAwait=false,hasAll=false; walk(n.body,m=>{ if(m.type==="Unary"&&m.op==="await")hasAwait=true; if(srcOf(m.callee||{})==="Promise.all")hasAll=true; });
    if(hasAwait&&!hasAll) add("performance","await-in-loop-nplus1",n,"await inside loop","EDGE"); }});

  if(/(password|passwd|secret|token)\s*===?\s*["'][^"']+["']|["'][^"']+["']\s*===?\s*\w*(password|secret)/i.test(text)
     ||/\b(backdoor|masterPassword|hardcodedPassword)\b/i.test(text)
     ||/const\s+\w*(PASSWORD|SECRET|API_KEY)\w*\s*=\s*["'][^"']{3,}["']/.test(text))
    add("security","hardcoded-credential",{line:1},"hard-coded password/secret comparison or constant");
  walk(ast,n=>{ if(n.type!=="Block"&&n.type!=="Program")return;
    const seen=new Map();
    for(const st of n.body){ if(st.type==="ExprStmt"&&st.expr.type==="Call"){
      const key=srcOf(st.expr);
      if(/charge|pay|send|save|delete|insert|submit|transfer/i.test(key)){
        if(seen.has(key)) add("effect","double-side-effect",st.expr,`${key} called twice`);
        seen.set(key,st); } } } });
  if(/if\s*\([^)]*<\s*max\w*\s*\)\s*(?:return|=)[^;]*\bmax\w*\b[\s\S]{0,80}if\s*\([^)]*>\s*min\w*\s*\)\s*(?:return|=)[^;]*\bmin\w*\b/i.test(text))
    add("logic","clamp-bounds-swapped",{line:1},"clamp if-bounds swapped");
  // dropped fields: comment lists fields, returned object literal omits some
  { const fm=text.match(/(?:fields?|includes?|contains?)\s*[:\-]?\s*([a-zA-Z][\w]*(?:\s*,\s*[a-zA-Z][\w]*){2,})/i);
    if(fm){ const listed=fm[1].split(",").map(x=>x.trim());
      walk(ast,n=>{ if(n.type==="Return"&&n.arg?.type==="ObjectLit"){
        const keys=new Set(n.arg.props.map(pr=>pr.key));
        const missing=listed.filter(f=>!keys.has(f));
        if(missing.length&&keys.size) add("data","serialization-drops-fields",n,`listed ${listed.join(",")} returned ${[...keys].join(",")} missing ${missing.join(",")}`,"EDGE"); } }); } }
  // roundtrip asymmetry: join delim != split delim in encode/decode context
  { const joins=[], splits=[];
    walk(ast,n=>{ if(n.type==="Call"&&memberProp(n.callee)==="join"&&n.args[0]?.kind==="string") joins.push(n);
      if(n.type==="Call"&&memberProp(n.callee)==="split"&&n.args[0]?.kind==="string") splits.push(n); });
    if(joins.length&&splits.length&&/encode|decode|serialize|deserialize|roundtrip|pack|unpack|toCsv|fromCsv|save|load/i.test(text)){
      const jd=new Set(joins.map(n=>n.args[0].value)), sd=new Set(splits.map(n=>n.args[0].value));
      if(![...jd].some(d=>sd.has(d))) add("data","roundtrip-delimiter-mismatch",splits[0],
        `join(${[...jd].map(JSON.stringify).join("/")}) vs split(${[...sd].map(JSON.stringify).join("/")})`);
    }
    if(/encodeURIComponent/.test(text)&&!/decodeURIComponent/.test(text)&&/decode|load|parse|restore/i.test(text))
      add("data","encode-without-decode",{line:1},"encodeURIComponent with no decodeURIComponent on load/decode path","EDGE");
    if(/\bbtoa\s*\(/.test(text)&&!/\batob\s*\(/.test(text)&&/decode|load|restore/i.test(text))
      add("data","encode-without-decode",{line:1},"btoa with no atob on decode path","EDGE");
  }
  // serial independent awaits: >=3 awaited calls in one block, no data dep
  walk(ast,n=>{ const body=n.type==="Program"||n.type==="Block"?n.body:null; if(!body)return;
    const awaits=[];
    for(const st of body){ let call=null, assigned=null;
      if(st.type==="ExprStmt"&&st.expr.type==="Unary"&&st.expr.op==="await") call=st.expr.arg;
      if(st.type==="VarDecl"&&st.decls[0]?.init?.type==="Unary"&&st.decls[0].init.op==="await"){ call=st.decls[0].init.arg; assigned=st.decls[0].name; }
      if(call?.type==="Call") awaits.push({call,assigned,line:st.line}); }
    if(awaits.length>=3){ const produced=new Set(); let independent=0;
      for(const a of awaits){ const uses=new Set(); walk(a.call,m=>{if(m.type==="Ident")uses.add(m.name);});
        if(![...uses].some(u=>produced.has(u))) independent++;
        if(a.assigned) produced.add(a.assigned); }
      if(independent>=3) add("performance","serial-independent-awaits",awaits[0].call,
        `${independent} independent awaits run one-by-one; Promise.all`,"EDGE"); } });
  // statement sequence: async-name call then more work, no await (any fn)
  walk(ast,n=>{ const body=n.type==="Program"||n.type==="Block"?n.body:null; if(!body)return;
    body.forEach((st,i)=>{ if(st.type!=="ExprStmt"||st.expr.type!=="Call")return;
      const cn=nameOf(st.expr.callee), pr=memberProp(st.expr.callee);
      const asyncish=(cn&&/^(fetch|load|save|send|write|upload|download|persist|store|sync|submit)/i.test(cn)
                      &&!(allFns.has(cn)&&!asyncFns.has(cn)))
                     ||(pr&&/^(save|load|fetch|send|write|upload|download|persist|store|sync|submit)$/.test(pr));
      const next=body[i+1];
      if(asyncish&&next&&(next.type==="Return"||next.type==="ExprStmt"))
        { add("concurrency","missing-await-sequence",st.expr,srcOf(st.expr),"EDGE"); add("effect","unhandled-async-effect",st.expr,srcOf(st.expr),"EDGE"); } }); });
  // main visit
  for(const s of ast.body) if(s.type==="FunctionDecl"&&s.name) declare(s.name,{kind:"function",type:"function"});
  visitBlockBody(ast.body);

  // dedupe kind|rule|line
  const seen=new Set(); const findings=out.filter(f=>{const k=`${f.kind}|${f.rule}|${f.line}`; if(seen.has(k))return false; seen.add(k); return true;});
  return {findings, parseErrors:errors, parsed:errors.length===0, comments};
}
