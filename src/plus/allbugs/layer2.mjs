// Jerusalem Plus allbugs layer2 — composition (cycle 5 shape change)
// AST/dataflow primary for source; UI + claims + text-claims from cycle1-4
// layer; spec-oracle probes when host supplies a spec; regex source layer
// ONLY as labelled fallback when the subset parser cannot parse (UNKNOWN).
// Old allbugs.mjs untouched. Coverage by kind; never "all bugs proven".
import { huntAST, KINDS } from "./ast.mjs";
import { probeSpec } from "./oracle.mjs";
import { huntSource, huntUI, huntClaims } from "./allbugs.mjs";
export { KINDS };

const F = (kind, rule, line, evidence, cls="REAL") =>
  ({kind, rule, line:line||0, evidence:String(evidence??"").trim().slice(0,160), class:cls, layer:"text"});

// text-level checks AST cannot see: claims in prose/comments, spec comments,
// date/float-money shapes. Deliberately narrow (false-flag budget).
function huntText(src){
  const out=[]; const ls=String(src??"").split("\n"); const text=String(src??"");
  ls.forEach((l,i)=>{
    if ((/\ball bugs\b/i.test(l)&&!/not all bugs|never[^.]*all bugs|no claim/i.test(l))
        ||/\bno bugs\b|\bbug[- ]free\b/i.test(l))
      out.push(F("claims","unprovable-totality-claim",i+1,l));
    if (/THEORETICAL/i.test(l)&&/counted|as\s+(REAL|EDGE)|included in/i.test(l)
        &&!/not counted|never counted|not included|excluded|hypotheses only/i.test(l))
      out.push(F("claims","theoretical-counted",i+1,l));
    if (/UNKNOWN/i.test(l)&&/\b(pass|passed|ok|fine)\b/i.test(l)&&/counted|treated|as\b/i.test(l)
        &&!/not counted|never|not treated|not as/i.test(l))
      out.push(F("claims","unknown-as-pass",i+1,l));
    const vm=l.match(/(?:evidence|tested|verified)[^\d]*(\d+\.\d+\.\d+)[^\d]+(?:shipped|current|released)[^\d]*(\d+\.\d+\.\d+)/i)
          || l.match(/(?:shipped|current)[^\d]*(\d+\.\d+\.\d+)[^\d]+(?:evidence|tested)[^\d]*(\d+\.\d+\.\d+)/i);
    if (vm&&vm[1]!==vm[2]) out.push(F("claims","stale-version-evidence",i+1,l));
    else { const vers=[...l.matchAll(/\b(\d+\.\d+\.\d+)\b/g)].map(m=>m[1]);
      if(new Set(vers).size>=2&&/evidence|tested|verified|old|previous|earlier/i.test(l)
         &&/current|shipped|released|release|now|latest/i.test(l))
        out.push(F("claims","stale-version-evidence",i+1,l)); }
    if (/finder\s*[:=]\s*(\w+)[^.]*judge\s*[:=]\s*\1\b/i.test(l)
        || /finder\s*(and|&|\/)\s*judge\s*[:=]/i.test(l)
        || /\b(same|single)\s+(person|agent)\b[^.]*\b(finder|judge|found|judged)\b/i.test(l))
      out.push(F("claims","finder-equals-judge",i+1,l));
    if (/\b100%\s*(correct|safe|covered|bug[- ]free)\b|\bguaranteed\b[^.]*\b(no bugs|bug[- ]free|correct)\b/i.test(l))
      out.push(F("claims","unprovable-totality-claim",i+1,l));
    if (/\bPASS\b/i.test(l)&&(/\b(no|without|missing)\s+(evidence|tests?|proof)\b/i.test(l)
        ||/evidence\s*[:=]\s*(none|n\/a|-|empty)\b/i.test(l)))
      out.push(F("claims","bare-pass-no-evidence",i+1,l));
    if (/controls?\b[^.]*\b(failed|failing)\b[^.]*\b(pass|passed|ship|shipped)\b/i.test(l)
        || /\b(pass|passed|ship|shipped)\b[^.]*controls?\b[^.]*\b(failed|failing)\b/i.test(l))
      out.push(F("claims","controls-failed-but-pass",i+1,l));
    if (/new\s+Date\s*\(\s*["'`]\d{1,2}\/\d{1,2}\//.test(l))
      out.push(F("data","date-parse-ambiguous",i+1,l));
    if (/(price|money|amount|cost|balance)\w*\s*=\s*[\d.]+\s*[+\-*/]/i.test(l))
      out.push(F("data","float-money",i+1,l,"EDGE"));
    // spec-comment boundary: "// 18 and over" but code uses > 18
    const spec=l.match(/(\d+)\s*(and over|or older|or more|\+)/i)
      || l.match(/(?:at least|minimum|min\.?|>=)\s*(\d+)/i);
    if (spec && new RegExp(`>\\s*${spec[1]}\\b`).test(text) && !new RegExp(`>=\\s*${spec[1]}`).test(text))
      out.push(F("logic","boundary-spec-mismatch",i+1,l,"EDGE"));
    if (/getDay\s*\(\s*\)/.test(l)&&/===?\s*5\b/.test(l)&&!/===?\s*6\b/.test(text)&&/weekend/i.test(text))
      out.push(F("logic","weekend-day-wrong",i+1,l,"EDGE"));
  });
  // claims-vs-code: promised format/language/limit/threshold vs implementation
  const lower=text.toLowerCase();
  for(const fmt of ["pdf","csv","json","xml","xlsx"]){
    if(new RegExp(`\\b(export|download|report|file)[^.\\n]*\\b${fmt}\\b|\\b${fmt}\\b[^.\\n]*(export|download|report)`,"i").test(text)
       &&!new RegExp(`\\.${fmt}\\b|${fmt === "pdf" ? "application/pdf" : fmt}`,"i").test(text.replace(new RegExp(fmt,"gi"),""))
       &&/\.(csv|json|xml|txt|xlsx|pdf)\b|text\/csv|application\/(json|pdf)/i.test(text))
      out.push(F("claims","promised-format-mismatch",0,`promised ${fmt}, implementation produces another format`,"EDGE"));
  }
  for(const [lang,code] of [["bangla","bn"],["bengali","bn"],["spanish","es"],["french","fr"],["arabic","ar"],["hindi","hi"],["german","de"]]){
    if(new RegExp(`\\b${lang}\\b`,"i").test(text)&&new RegExp(`(lang|locale|language)\\s*[:=]\\s*["']en`,"i").test(text)
       &&!new RegExp(`["']${code}["']|\\b${code}[-_]`, "i").test(text))
      out.push(F("claims","promised-language-mismatch",0,`promised ${lang}, code language is en`,"EDGE"));
  }
  { const lim=text.match(/(?:up to|limit(?: of)?|max(?:imum)?(?: of)?|allows?)\s*(\d+)/i);
    const codeLim=text.match(/(?:limit|max|cap|slice\(0,)\s*[:=,]?\s*(\d+)/i);
    if(lim&&codeLim&&lim[1]!==codeLim[1])
      out.push(F("claims","promised-limit-mismatch",0,`promised limit ${lim[1]}, code limit ${codeLim[1]}`,"EDGE"));
    const thr=text.match(/(?:over|above|at least|orders? of)\s*\$?(\d+)/i);
    const codeThr=text.match(/(?:total|amount|order|price)\s*>\s*(\d+)/i);
    if(thr&&codeThr&&Number(codeThr[1])<Number(thr[1])&&/discount|free|shipping|offer/i.test(text))
      out.push(F("logic","threshold-weaker-than-spec",0,`spec threshold ${thr[1]}, code > ${codeThr[1]}`,"EDGE"));
  }
  return out;
}

// spec-text vs code mismatches (descriptive spec is evidence, code is claim)
function huntSpecText(source, specText, html=""){
  const out=[]; const src=String(source??""), spec=String(specText??"");
  const both=spec+"\n"+src;
  // arithmetic claims in spec/comments: 3 x $10 = $25 ; 50% of 200 = 150 ; 3*10=25
  for(const m of both.matchAll(/(\d+(?:\.\d+)?)\s*(?:x|\*|×)\s*\$?(\d+(?:\.\d+)?)\s*=\s*\$?(\d+(?:\.\d+)?)/gi))
    if(Math.abs(Number(m[1])*Number(m[2])-Number(m[3]))>0.001)
      out.push(F("claims","arithmetic-claim-false",0,`${m[1]} x ${m[2]} = ${m[3]} is false`));
  for(const m of both.matchAll(/(\d+(?:\.\d+)?)%\s*of\s*\$?(\d+(?:\.\d+)?)\s*(?:=|is)\s*\$?(\d+(?:\.\d+)?)/gi))
    if(Math.abs(Number(m[1])/100*Number(m[2])-Number(m[3]))>0.001)
      out.push(F("claims","arithmetic-claim-false",0,`${m[1]}% of ${m[2]} = ${m[3]} is false`));
  for(const m of both.matchAll(/(\w+)\s*:\s*(number|boolean)\b/g)){
    if(m[2]==="number"&&/\(\s*['"]\d+['"]\s*\)/.test(both)) out.push(F("type","string-arg-to-number",0,`param ${m[1]}: number called with string literal`,"EDGE"));
    if(m[2]==="boolean"&&/\(\s*['"](?:true|false)['"]\s*\)/.test(both)) out.push(F("type","string-arg-to-boolean",0,`param ${m[1]}: boolean called with string literal`,"EDGE"));
  }
  for(const m of both.matchAll(/(\d+(?:\.\d+)?)\s*(?:ms|s|sec|seconds?)?\s*(?:to|->|→)\s*(\d+(?:\.\d+)?)\s*(?:ms|s|sec|seconds?)?[^.\n]*?(\d+(?:\.\d+)?)%\s*(?:faster|less|reduction|improvement|lower)/gi)){
    const actual=Math.abs(Number(m[1])-Number(m[2]))/Number(m[1])*100;
    if(Math.abs(actual-Number(m[3]))>1) out.push(F("claims","percent-change-claim-false",0,`${m[1]} to ${m[2]} is ${actual.toFixed(1)}%, not ${m[3]}%`));
  }
  for(const m of both.matchAll(/(\d+(?:\.\d+)?)%\s*uptime[^.\n]*?(?:<|under|less than|max(?:imum)?)\s*(\d+(?:\.\d+)?)\s*(min|minute|hour)/gi)){
    const downtimeMin=(100-Number(m[1]))/100*365*24*60;
    const claimed=m[3].startsWith("hour")?Number(m[2])*60:Number(m[2]);
    if(downtimeMin>claimed) out.push(F("claims","uptime-downtime-claim-false",0,`${m[1]}% uptime allows ${downtimeMin.toFixed(1)} min/yr downtime, not <${claimed}`));
  }
  if(/O\(1\)|constant[- ]time/i.test(both)&&/\bfor\s*\(|\.includes\s*\(|\.find\s*\(|\.indexOf\s*\(|while\s*\(/.test(src))
    out.push(F("claims","complexity-claim-false",0,"O(1) claim, code linear scan"));
  if(/O\(log\s*n\)/i.test(both)&&/\.includes\s*\(|\.find\s*\(|\.indexOf\s*\(/.test(src))
    out.push(F("claims","complexity-claim-false",0,"O(log n) claim, code linear scan"));
  if(!spec) return out;
  const S=spec.toLowerCase();
  if(/largest|maximum|biggest|highest/.test(S)&&/Math\.min\b/.test(src)) out.push(F("logic","spec-max-code-min",0,"spec largest/maximum, code Math.min"));
  if(/smallest|minimum|lowest/.test(S)&&/Math\.max\b/.test(src)) out.push(F("logic","spec-min-code-max",0,"spec smallest/minimum, code Math.max"));
  if(/ceil|round up|pages? needed|page ?count/.test(S)&&/Math\.floor\b/.test(src)&&!/Math\.ceil\b/.test(src))
    out.push(F("logic","spec-ceil-code-floor",0,"spec ceil/pages, code Math.floor"));
  if(/\bfloor\b|round down/.test(S)&&/Math\.ceil\b/.test(src)&&!/Math\.floor\b/.test(src))
    out.push(F("logic","spec-floor-code-ceil",0,"spec floor, code Math.ceil"));
  { const kb=spec.match(/keyed by\s+(\w+)|by\s+(id|key|email|name)\b/i);
    const setKey=src.match(/\.set\s*\(\s*[\w.$]+\.(\w+)/) || src.match(/\[\s*[\w.$]+\.(\w+)\s*\]\s*=/);
    if(kb&&setKey&&(kb[1]||kb[2]).toLowerCase()!==setKey[1].toLowerCase())
      out.push(F("data","keyed-by-wrong-field",0,`spec keyed by ${kb[1]||kb[2]}, code keys by ${setKey[1]}`,"EDGE")); }
  if(/pure|no side effects?|deterministic/.test(S)&&/(\+\+|--|\+=)/.test(src)&&/counter|count|total|state|cache/i.test(src))
    out.push(F("effect","pure-spec-global-mutation",0,"pure spec, code mutates counter/state"));
  if(/csv/.test(S)&&/quot/.test(S)&&/\.join\s*\(\s*["'],["']\s*\)/.test(src)&&!/replace\([^)]*""|quote|escape/i.test(src))
    out.push(F("data","csv-unquoted-join",0,"spec CSV quoting, code joins unquoted","EDGE"));
  { const ttl=spec.match(/(?:ttl|expir\w*|valid for)\D*(\d+)\s*(second|minute|hour)/i);
    const codeMs=src.match(/(?:setTimeout|expires?|ttl)\D*(\d{3,})/i);
    if(ttl&&codeMs){ const want=Number(ttl[1])*(ttl[2].startsWith("hour")?3600000:ttl[2].startsWith("minute")?60000:1000);
      if(Number(codeMs[1])!==want) out.push(F("claims","ttl-mismatch",0,`spec TTL ${ttl[1]} ${ttl[2]}s (${want}ms), code ${codeMs[1]}`,"EDGE")); } }
  // dropped named field: spec mentions field, returned object lacks it
  for(const field of ["email","age","phone","address","name","id","title","price","createdAt","updatedAt"]){
    if(new RegExp(`\\b${field}\\b`,"i").test(spec)&&/return\s*\{/.test(src)
       &&!new RegExp(`\\b${field}\\s*[:}]`,"i").test(src)&&/serial|save|export|fields?|includes?/i.test(spec))
      out.push(F("data","serialization-drops-fields",0,`spec mentions ${field}, returned object omits it`,"EDGE"));
  }
  // typed signature vs literal call arg (TS-shaped spec/source)
  for(const m of both.matchAll(/(\w+)\s*:\s*(number|boolean|string)\b/g)){
    const call=new RegExp(`\\b\\w+\\s*\\(\\s*(['"])`,"").test(both);
    if(m[2]==="number"&&/\(\s*['"]\d+['"]\s*\)/.test(both)) out.push(F("type","string-arg-to-number",0,`param ${m[1]}: number called with string literal`,"EDGE"));
    if(m[2]==="boolean"&&/\(\s*['"](?:true|false)['"]\s*\)/.test(both)) out.push(F("type","string-arg-to-boolean",0,`param ${m[1]}: boolean called with string literal`,"EDGE"));
    break;
  }
  { const claimed=spec.match(/(?:shows?|returns?|displays?|first|top|limit(?: of)?|up to|max(?:imum)?(?: of)?)\s*(\d+)/i);
    const codeLim=src.match(/(?:LIMIT|limit|max|cap)\s*[:=]\s*(\d+)|slice\(0,\s*(\d+)\)/);
    const codeVal=codeLim&&(codeLim[1]||codeLim[2]);
    if(claimed&&codeVal&&claimed[1]!==codeVal)
      out.push(F("claims","promised-limit-mismatch",0,`claimed ${claimed[1]}, code limit ${codeVal}`,"EDGE")); }
  { const claimed=spec.match(/(\d+)\s+(features?|items?|options?|steps?|reasons?|benefits?)/i);
    const arr=src.match(/=\s*\[([^\]]*)\]/);
    if(claimed&&arr){ const count=arr[1].split(",").filter(x=>x.trim()).length;
      if(count&&count!==Number(claimed[1])) out.push(F("claims","list-count-mismatch",0,`claimed ${claimed[1]} ${claimed[2]}, list has ${count}`,"EDGE")); } }
  if(/enabled|clickable|available/.test(S)&&/disabled/.test(src+html))
    out.push(F("claims","promised-enabled-but-disabled",0,"spec enabled/clickable, code/html disabled","EDGE"));
  if(/inclusive|including the (last|end)/.test(S)&&/\.slice\s*\(/.test(src))
    out.push(F("logic","slice-end-exclusive",0,"spec inclusive end, slice end is exclusive","EDGE"));
  for(const [label,re] of [["retention",/(?:retention|keep|delete after|retain)\D*(\d+)\s*(day|week|month)/i],
      ["upload-size",/(?:upload|max(?:imum)? (?:file )?size|file size)\D*(\d+)\s*(mb|kb|gb)/i],
      ["price",/(?:price|cost|charge)\D*\$?(\d+(?:\.\d+)?)/i]]){
    const sm=spec.match(re); if(!sm) continue;
    const cm=src.match(new RegExp(`(?:${label.split("-")[0]}|days?|mb|kb|gb|price|cost|amount|limit|max)\\D*(\\d+(?:\\.\\d+)?)`,"i"));
    if(cm&&Number(cm[1])!==Number(sm[1]))
      out.push(F("claims","spec-number-mismatch",0,`spec ${label} ${sm[1]}, code ${cm[1]}`,"EDGE"));
  }
  for(const [cur,sym,code] of [["usd","$","EUR"],["eur","€","USD"],["gbp","£","USD"]]){
    if(new RegExp(`\\b${cur}\\b|\\${sym}`,"i").test(spec)&&new RegExp(`currency\\s*[:=]\\s*["']${code}["']|\\b${code}\\b`,"i").test(src)
       &&!new RegExp(`\\b${cur}\\b`,"i").test(src))
      out.push(F("claims","currency-mismatch",0,`spec ${cur.toUpperCase()}, code ${code}`,"EDGE"));
  }
  { const claimed=spec.match(/(?:supports?|handles?|up to|limit(?: of)?|max(?:imum)?(?: of)?|shows?|allows?)\s*(\d+)/i);
    const codeLim=src.match(/(?:LIMIT|limit|max|cap)\s*[:=]\s*(\d+)|slice\(0,\s*(\d+)\)/);
    const codeVal=codeLim&&(codeLim[1]||codeLim[2]);
    if(claimed&&codeVal&&claimed[1]!==codeVal)
      out.push(F("claims","promised-limit-mismatch",0,`claimed ${claimed[1]}, code limit ${codeVal}`,"EDGE")); }
  { const disc=spec.match(/(\d+(?:\.\d+)?)%\s*(?:discount|off)/i);
    if(disc){ const pct=Number(disc[1])/100;
      const mult=src.match(/\*\s*(0\.\d+)/);
      if(mult&&Math.abs(Number(mult[1])-pct)<0.001&&!/1\s*-/.test(src))
        out.push(F("logic","discount-percent-inverted",0,`${disc[1]}% discount should multiply by ${1-pct}, code by ${mult[1]}`,"EDGE")); } }
  if(/read[- ]only/.test(S)&&/DELETE|delete|remove|destroy/i.test(src))
    out.push(F("claims","readonly-vs-delete",0,"spec read-only, code deletes"));
  { const kb=spec.match(/(?:dedupe|unique|distinct)\w*\s+by\s+(\w+)/i);
    if(kb&&new RegExp(`\\.(?!${kb[1]}\\b)(name|title|label)\\b`).test(src)&&/Set|filter|Map/.test(src))
      out.push(F("data","dedupe-by-wrong-field",0,`spec dedupe by ${kb[1]}, code uses name/title`,"EDGE")); }
  if(/pure|format/.test(S)&&/addEventListener|localStorage|console\.log|document\./.test(src))
    out.push(F("effect","pure-formatter-side-effect",0,"pure/format spec, code has side effect","EDGE"));
  if(/\bstring\b/.test(S)&&/\w+\s*\+\s*\w+/.test(src)&&/add|total|sum|numeric/i.test(S+src))
    out.push(F("type","string-number-concat",0,"spec string input added numerically","EDGE"));
  if(/\bnumber\b/.test(S)&&/\(\s*['"]\d+['"]\s*\)/.test(src)) out.push(F("type","string-arg-to-number",0,"spec number, code passes string literal","EDGE"));
  if(/\bboolean\b/.test(S)&&/\(\s*['"](?:true|false)['"]\s*\)/.test(src)) out.push(F("type","string-arg-to-boolean",0,"spec boolean, code passes string literal","EDGE"));
  return out;
}

export function huntAll2({source="", html="", claims=[], spec=null, specText=""}={}) {
  const ast = huntAST(source);
  let findings, parseBound;
  if (ast.parsed || !String(source).trim()) {
    findings = [...ast.findings];
    parseBound = "AST parsed";
  } else {
    // subset parser failed: UNKNOWN abstain + labelled regex fallback
    findings = [...ast.findings,
      ...huntSource(source).map(f=>({...f, layer:"regex-fallback"}))];
    // parse failure is an UNKNOWN bound (parseBound below), not a bug finding
    parseBound = "PARSE UNKNOWN: regex fallback";
  }
  findings.push(...huntText(specText ? source+"\n// SPEC: "+specText.replace(/\n/g,"\n// SPEC: ") : source),
    ...huntSpecText(source, specText, html),
    ...huntUI(html).map(f=>({...f,layer:"ui"})),
    ...huntClaims(claims).map(f=>({...f,layer:"claims"})));
  let oracleBound = "no spec supplied: logic UNKNOWN, not clean";
  if (spec?.pure&&/Math\.random\s*\(|Date\.now\s*\(/.test(String(source)))
    findings.push(F("effect","nondeterminism-in-pure",0,`pure spec fn ${spec.fn||""} uses Math.random/Date.now`));
  if (spec) { const o=probeSpec(source,spec); findings.push(...o.findings); oracleBound=o.bound;
    if(o.findings.length&&(claims?.length||/\bPASS\b|claim/i.test(specText)))
      findings.push(F("claims","claim-vs-oracle",0,"PASS claim contradicted by spec-oracle probe"));
    if(o.findings.some(f=>f.kind==="logic"&&/probe|boundary/.test(f.rule))
       &&/cent|price|money|amount|parse|encode|decode|serialize|roundtrip|convert/i.test(String(spec.fn||"")))
      findings.push(F("data","oracle-lossy-conversion",0,`spec fn ${spec.fn} mismatch: lossy conversion`,"EDGE")); }
  // dedupe kind|rule|line (oracle line 0 keeps distinct evidence)
  const seen=new Set();
  findings=findings.filter(f=>{const k=f.line?`${f.kind}|${f.rule}|${f.line}`:`${f.kind}|${f.rule}|${f.evidence}`;
    if(seen.has(k))return false; seen.add(k); return true;});
  const byKind={}; for(const k of KINDS) byKind[k]=findings.filter(f=>f.kind===k);
  return {findings, byKind, parseBound, oracleBound,
    headline:`${findings.filter(f=>f.class==="REAL").length} REAL + ${findings.filter(f=>f.class==="EDGE").length} EDGE (hypotheses not counted)`,
    bound:"coverage by kind only; absence of findings is NOT proof of no bugs"};
}

// Controls: known-bad per kind (incl. alias/taint/oracle shapes the regex
// layer missed) + known-good lookalikes. Fail => hunt result UNKNOWN.
export function runControls2(){
  const bad = {
    logic:{source:"function clamp(v){ return v; }", spec:{fn:"clamp",cases:[{input:[5],expect:3}]}},
    safety:{source:"function f(items){ const first = items[0]; return first.name; }"},
    type:{source:"const total = \"5\" + count;"},
    effect:{source:"function f(list){ const copy = list; copy.push(1); return copy; }"},
    concurrency:{source:"let stock = 1;\nasync function buy(){ if (stock > 0) { await pay(); stock--; } }"},
    security:{source:"function show(userInput){ const html = \"<b>\" + userInput; el.innerHTML = html; }"},
    claims:{claims:[{claim:"all bugs found",verdict:"PASS"}]},
    ui:{html:'<img src="a.png">'},
    data:{source:"function save(m){ return JSON.stringify(m); }\nconst cache = new Map();\nconst text = JSON.stringify(cache);"},
    performance:{source:"function f(xs,ys){ for (const x of xs) { if (ys.includes(x)) use(x); } }"},
  };
  const good = {
    logic:{source:"function clamp(v){ return v; }", spec:{fn:"clamp",cases:[{input:[5],expect:5}],property:"(out,input)=>out===input[0]"}},
    safety:{source:"function f(items){ if (items.length === 0) return null; const first = items[0]; return first.name; }"},
    type:{source:"const total = 5 + count;"},
    effect:{source:"function f(list){ const copy = [...list]; copy.push(1); return copy; }"},
    concurrency:{source:"let stock = 1;\nasync function buy(){ stock--; await pay(); }"},
    security:{source:"function show(userInput){ el.innerHTML = DOMPurify.sanitize(userInput); }"},
    claims:{claims:[{claim:"bounded pass",verdict:"PASS",evidence:"run 1",evidenceKind:"test",finder:"a",judge:"b"}]},
    ui:{html:'<img src="a.png" alt="cat"><label for="n">Name</label><input id="n">'},
    data:{source:"function save(scene){ return JSON.stringify(scene); }"},
    performance:{source:"function f(xs,ys){ const set = new Set(ys); for (const x of xs) { if (set.has(x)) use(x); } }"},
  };
  let badFound=0, goodFlagged=0; const detail={};
  for(const k of KINDS){
    const b=huntAll2(bad[k]).byKind[k], g=huntAll2(good[k]);
    detail[k]={bad:b.length>0, goodClean:g.byKind[k].length===0, goodAny:g.findings.length};
    if(b.length)badFound++; if(g.byKind[k].length)goodFlagged++;
  }
  return {badFound,badTotal:KINDS.length,goodFlagged,goodTotal:KINDS.length,detail,
    pass:badFound===KINDS.length&&goodFlagged===0};
}
