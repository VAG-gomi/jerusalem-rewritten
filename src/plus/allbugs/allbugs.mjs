// Jerusalem Plus — all-kinds bug-hunt organ (v0.1.0, zero deps)
// Composition: Blood refuse/trap + Rust refuse-early + Plus claims/funnel.
// Honest bound: coverage by kind, measured blind. Never "all bugs proven".
export const KINDS = ["logic","safety","type","effect","concurrency","security","claims","ui","data","performance"];
const F = (kind, rule, line, evidence, cls="REAL") => ({kind, rule, line, evidence: String(evidence).trim().slice(0,160), class: cls});
const lines = s => String(s ?? "").split("\n");
const has = (s, re) => re.test(s);

// ---- static source detectors (JS/TS-shaped text) ----
const RULES = [
 // logic
 ["logic","assign-in-condition", /\b(if|while)\s*\([^)]*[^=!<>+\-*/%&|^]=(?!=)[^)]*\)/, l=>!has(l,/==|=>|<=|>=|!=/)],
 ["type","loose-equality-coercion", /[^=!<>]==[^=]|!=[^=]/, l=>!has(l,/==\s*null|!=\s*null/)],
 ["logic","off-by-one-length", /<=\s*[\w.$]+\.length\b/],
 ["logic","switch-fallthrough", /^\s*case\b[^:]*:/, null, "fallthrough"], // handled below
 ["logic","unreachable-after-return", /^\s*return\b/, null, "unreachable"],
 ["logic","negated-comparison-trap", /!\s*[\w.$]+\s*(===|!==|==|!=)/], // !x === y parses as (!x)===y
 ["logic","empty-branch", /\b(if|else|for|while)\b[^{;]*\{\s*\}/],
 // safety (Blood trap / Rust refuse)
 ["safety","div-by-literal-zero", /\/\s*0(?![\d.])|%\s*0(?![\d.])/],
 ["safety","ignored-result", /^\s*(save|write|send|commit|flush|persist|delete|remove|update)\w*\s*\([^)]*\)\s*;\s*$/, l=>!has(l,/await|return|=|if|throw|\.catch/)],
 ["safety","empty-catch-swallow", /catch\s*(\([^)]*\))?\s*\{\s*\}/],
 ["safety","unchecked-index-arith", /\[\s*[\w.$]+\s*-\s*1\s*\]/, null, null, "EDGE"],
 ["safety","parseint-no-radix", /parseInt\s*\([^,)]*\)/],
 // type (Rust refuse-early)
 ["type","const-reassign", null, null, "const-reassign"],
 ["type","implicit-string-number", /["'`][^"'`]*["'`]\s*-\s*\w|\w\s*-\s*["'`]/],
 ["type","typeof-null-trap", /typeof\s+[\w.$]+\s*===?\s*["']object["']/, l=>!has(l,/null/)],
 ["type","array-plus-coercion", /\[\s*\]\s*\+|\+\s*\[\s*\]/],
 ["type","non-exhaustive-switch", /switch\s*\(/, null, "no-default"],
 // effect
 ["effect","arg-mutation", null, null, "arg-mutation"],
 ["effect","global-assignment", /^\s*[A-Za-z_$][\w$]*\s*=[^=]/, null, "global-assign"],
 ["effect","unhandled-promise", /^\s*[\w.$]+\([^)]*\)\.then\s*\(/, l=>!has(l,/\.catch|await|return/)],
 ["effect","nondeterminism", /Math\.random\s*\(\)|Date\.now\s*\(\)/, l=>has(l,/pure|deterministic|seed|hash|id\b/i), null, "EDGE"],
 ["effect","swallowed-error", /catch\s*(\([^)]*\))?\s*\{\s*\}/],
 ["effect","delete-operator", /\bdelete\s+[\w.$]+\[/],
 // concurrency
 ["concurrency","shared-incr-across-await", null, null, "race"],
 ["concurrency","missing-await-async-call", /^\s*(?!await|return|const|let|var|if|throw)[\w.$]*(async|fetch|save|load|send|write)\w*\s*\([^)]*\)\s*;\s*$/i, l=>!has(l,/await|\.then|\.catch|=/)],
 ["concurrency","forEach-async", /\.forEach\s*\(\s*async\b/],
 ["concurrency","promise-all-shared-mutation", /Promise\.all/, null, "pall-mutate"],
 // security
 ["security","eval", /\beval\s*\(|new\s+Function\s*\(/],
 ["security","innerhtml-unsanitized", /\.innerHTML\s*=/, l=>!has(l,/sanitize|DOMPurify|escape/i)],
 ["security","sql-concat", /(SELECT|INSERT|UPDATE|DELETE)\b[^;]*(\+|\$\{)/i],
 ["security","proto-pollution", /__proto__\s*[:\]=]|constructor\s*\.\s*prototype\s*=/],
 ["security","path-traversal-concat", /(readFile|writeFile|createReadStream|sendFile|join|resolve)\s*\([^)]*(\+|\$\{)/, l=>!has(l,/basename|normalize|startsWith|sanitize/i)],
 ["security","weak-random-secret", /Math\.random\s*\(\)/, l=>has(l,/token|secret|password|session|otp|key/i)],
 ["security","shell-concat", /\b(exec|execSync|spawn)\s*\([^)]*(\+|\$\{)/, l=>!has(l,/execFile/)],
 // data
 ["data","unguarded-json-parse", /JSON\.parse\s*\(/, null, "json-unguarded"],
 ["data","lossy-number-bigint", /Number\s*\(\s*[\w.$]*(id|bigint|big|amount|total)/i],
 ["data","date-parse-ambiguous", /new\s+Date\s*\(\s*["'`]\d{1,2}\/\d{1,2}\//],
 ["data","float-money", /(price|money|amount|cost|balance)\w*\s*=\s*[\d.]+\s*[+\-*/]/i, null, null, "EDGE"],
 ["data","duplicate-object-key", null, null, "dup-key"],
 // performance
 ["performance","nested-loop-same", null, null, "nested"],
 ["performance","string-concat-in-loop", null, null, "concat-loop"],
 ["performance","sync-io-in-loop", null, null, "sync-loop"],
 ["performance","sort-in-loop", null, null, "sort-loop"],
 ["performance","exponential-recursion", null, null, "exp-rec"],
 ["performance","await-in-loop-nplus1", null, null, "await-loop"],
];

function structural(src, ls, out) {
  const text = src;
  // switch fallthrough + no default
  ls.forEach((l,i)=>{
    if (/^\s*case\b/.test(l)) {
      const body = ls.slice(i+1, i+8).join("\n");
      if (!/break|return|throw|continue|case\b|default\b/.test(body) && /=|\(/.test(body))
        out.push(F("logic","switch-fallthrough",i+1,l));
    }
    if (/^\s*return\b[^;]*;?\s*$/.test(l) && ls[i+1] && /^\s*[A-Za-z_$]/.test(ls[i+1]) && !/^\s*[})]/.test(ls[i+1]) && !/case|default|else/.test(ls[i+1]))
      out.push(F("logic","unreachable-after-return",i+2,ls[i+1]));
  });
  if (/switch\s*\(/.test(text) && !/default\s*:/.test(text)) {
    const i = ls.findIndex(l=>/switch\s*\(/.test(l));
    out.push(F("type","non-exhaustive-switch",i+1,ls[i],"EDGE"));
  }
  // const reassign (Rust immutable)
  const consts = new Set([...text.matchAll(/\bconst\s+([A-Za-z_$][\w$]*)/g)].map(m=>m[1])
    .filter(n => !new RegExp(`\\b(?:let|var)\\s+${n}\\b`).test(text)
      && ![...text.matchAll(/function\s*\w*\s*\(([^)]*)\)|\(([^)]*)\)\s*=>/g)]
        .some(m => (m[1]||m[2]||"").split(",").map(x=>x.trim().split("=")[0]).includes(n))));
  ls.forEach((l,i)=>{ const m=l.match(/^\s*([A-Za-z_$][\w$]*)\s*(?:[+\-*/%]?=)(?!=)/);
    if (m && consts.has(m[1]) && !/^\s*const\b/.test(l)) out.push(F("type","const-reassign",i+1,l)); });
  // arg mutation + global assign
  const params = new Set([...text.matchAll(/function\s*\w*\s*\(([^)]*)\)/g)].flatMap(m=>m[1].split(",").map(s=>s.trim().split("=")[0]).filter(Boolean)));
  const declared = new Set([...text.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g)].map(m=>m[1]));
  ls.forEach((l,i)=>{
    const m=l.match(/(?:^|[{\s;])([A-Za-z_$][\w$]*)\.[\w$]+\s*=[^=]/);
    if (m && params.has(m[1]) && !/\.(textContent|innerHTML|value|className|style|disabled|checked)\s*=/.test(l)) out.push(F("effect","arg-mutation",i+1,l,"EDGE"));
    const g=l.match(/^\s*([A-Za-z_$][\w$]*)\s*=[^=>]/);
    if (g && !declared.has(g[1]) && !params.has(g[1]) && !/^\s*(const|let|var|return|if|for|while)\b/.test(l)
        && !text.slice(0, text.indexOf(l)).includes("function")===false) {}
    if (g && !declared.has(g[1]) && !params.has(g[1]) && i>0 && !/^\s*(const|let|var|return|if|for|while|case)\b/.test(l)
        && !ls.slice(0,i).some(x=>new RegExp(`\\b(const|let|var)\\s+${g[1]}\\b`).test(x)))
      out.push(F("effect","global-assignment",i+1,l,"EDGE"));
  });
  // race: shared var read/incr, await, then write same var in same function-ish window
  ls.forEach((l,i)=>{
    const m=l.match(/\b([A-Za-z_$][\w$]*)\s*(\+\+|\+=)/);
    if (m && (/\bawait\b/.test(l.slice(0,l.indexOf(m[0]))) || ls.slice(Math.max(0,i-3),i).some(x=>/\bawait\b/.test(x)))
        && !ls.slice(0,i+1).some(x=>new RegExp(`\\b(const|let|var)\\s+${m[1]}\\b`).test(x)))
      out.push(F("concurrency","shared-incr-across-await",i+1,l));
  });
  if (/Promise\.all/.test(text) && /\.(push|splice)\s*\(|\+=/.test(text.slice(text.indexOf("Promise.all")))) {
    const i=ls.findIndex(l=>/Promise\.all/.test(l)); out.push(F("concurrency","promise-all-shared-mutation",i+1,ls[i],"EDGE"));
  }
  // unguarded JSON.parse (no try in preceding 3 lines)
  ls.forEach((l,i)=>{ if (/JSON\.parse\s*\(/.test(l) && !ls.slice(Math.max(0,i-3),i+1).some(x=>/\btry\b/.test(x)))
    out.push(F("data","unguarded-json-parse",i+1,l,"EDGE")); });
  // duplicate keys in one object literal line/block
  ls.forEach((l,i)=>{ const keys=[...l.matchAll(/[{,]\s*([A-Za-z_$][\w$]*)\s*:/g)].map(m=>m[1]);
    if (keys.length!==new Set(keys).size) out.push(F("data","duplicate-object-key",i+1,l)); });
  // performance shapes: brace-stack loop context (cycle1 false-fire fix)
  const stack=[]; // {loop:boolean}
  ls.forEach((l,i)=>{
    const inLoop=stack.some(x=>x.loop);
    const loopHere=/\b(for|while)\s*\(|\.(forEach|map|filter)\s*\(/.test(l);
    if (loopHere && inLoop) out.push(F("performance","nested-loop",i+1,l,"EDGE"));
    if (inLoop) {
      if (/\+=\s*["'`]|\w+\s*=\s*\w+\s*\+\s*["'`]/.test(l)) out.push(F("performance","string-concat-in-loop",i+1,l,"EDGE"));
      if (/\b(readFileSync|writeFileSync|execSync)\s*\(/.test(l)) out.push(F("performance","sync-io-in-loop",i+1,l));
      if (/\.sort\s*\(/.test(l)) out.push(F("performance","sort-in-loop",i+1,l,"EDGE"));
      if (/\bawait\b/.test(l) && !/Promise\.all/.test(l)) out.push(F("performance","await-in-loop-nplus1",i+1,l,"EDGE"));
    }
    // same-line loop body checks
    if (loopHere && /\{[^}]*\b(readFileSync|writeFileSync|execSync)\s*\(/.test(l)) out.push(F("performance","sync-io-in-loop",i+1,l));
    if ((l.match(/\b(for|while)\s*\(/g)||[]).length>=2) out.push(F("performance","nested-loop",i+1,l,"EDGE"));
    for (const ch of l) {
      if (ch==="{") stack.push({loop:loopHere && stack.filter(x=>x.pending).length===0 ? true : false, pending:false});
      else if (ch==="}") stack.pop();
    }
    // mark: brace opened on a loop line is a loop body (first brace only)
    // (handled above approximately; single-line loops have no lasting context)
  });
  // exponential recursion: fn calls itself >=2x in body, no memo
  for (const m of text.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{([\s\S]*?)(?:\n\}|$)/g)) {
    const calls=(m[2].match(new RegExp(`\\b${m[1]}\\s*\\(`,"g"))||[]).length;
    if (calls>=2 && !/memo|cache/i.test(m[2])) out.push(F("performance","exponential-recursion",ls.findIndex(l=>l.includes(m[1]))+1,m[1]+" calls itself "+calls+"x, no memo"));
  }

  // ---- cycle2 classes (generalised from burned cycle1 misses) ----
  ls.forEach((l,i)=>{
    if (/Math\.max\s*\(\s*\w*(max|hi|upper)\w*\s*,\s*Math\.min/i.test(l) || /Math\.min\s*\(\s*\w*(min|lo|lower)\w*\s*,\s*Math\.max/i.test(l))
      out.push(F("logic","clamp-bounds-swapped",i+1,l));
    if (/getDay\s*\(\s*\)/.test(l) && /===?\s*5\b/.test(l) && !/===?\s*6\b/.test(text))
      out.push(F("logic","weekend-day-wrong",i+1,l,"EDGE"));
    const dv=/^\s*\/\//.test(l)?null:l.match(/\b[\w.$]+\s*\/\s*([A-Za-z_$][\w$]*)\b/);
    if (dv && !ls.slice(Math.max(0,i-4),i+1).some(x=>new RegExp(`\\b${dv[1]}\\s*(===?|!==?|>=|<=|>|<)\\s*0|if\\s*\\(\\s*!?${dv[1]}\\b|${dv[1]}\\s*\\?`).test(x)))
      out.push(F("safety","div-by-unguarded-var",i+1,l,"EDGE"));
    const fd=l.match(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=.*\.(find|querySelector|getElementById)\s*\(/);
    if (fd && ls.slice(i+1).some(x=>new RegExp(`\\b${fd[1]}\\.\\w`).test(x) && !new RegExp(`\\b${fd[1]}\\?\\.`).test(x))
        && !ls.slice(i,i+4).some(x=>new RegExp(`if\\s*\\(\\s*!?${fd[1]}\\b|${fd[1]}\\s*&&`).test(x)))
      out.push(F("safety","unchecked-null-deref",i+1,l,"EDGE"));
    const el0=l.match(/\b([A-Za-z_$][\w$]*)\[0\]\.\w/);
    if (el0 && !ls.slice(Math.max(0,i-4),i+1).some(x=>new RegExp(`\\b${el0[1]}\\.length`).test(x)))
      out.push(F("safety","empty-list-index-deref",i+1,l,"EDGE"));
    if (/["']\d+(\.\d+)?["']\s*\+\s*\d|\d\s*\+\s*["']\d/.test(l))
      out.push(F("type","string-number-concat",i+1,l));
    const sm=l.match(/(?:^|[{\s;])([A-Za-z_$][\w$]*)\.sort\s*\(/);
    if (sm && params.has(sm[1])) out.push(F("effect","sort-mutates-caller-array",i+1,l));
    if (/parseInt\s*\([^)]*(price|amount|money|cost|total|\.\d)/i.test(l))
      out.push(F("data","parseint-truncates-decimal",i+1,l));
    if (/JSON\.stringify\s*\(\s*(new\s+(Map|Set)|[A-Za-z_$][\w$]*(Map|Set)\b)/.test(l))
      out.push(F("data","stringify-map-set-lossy",i+1,l));
  });
  // const in for-head reassigned in body
  for (const m of text.matchAll(/for\s*\(\s*const\s+([A-Za-z_$][\w$]*)\b/g)) {
    ls.forEach((l,i)=>{ if (new RegExp(`^\\s*${m[1]}\\s*(\\+\\+|--|[+\\-*/%]?=)(?!=)`).test(l))
      out.push(F("type","const-reassign",i+1,l)); });
  }
  // outer-scope mutation inside function (hidden effect)
  const outerVars=new Set([...text.matchAll(/^(?:let|var)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]));
  let inFn=false;
  ls.forEach((l,i)=>{ if(/function\b|=>\s*\{/.test(l)) inFn=true;
    const m=l.match(/^\s*([A-Za-z_$][\w$]*)\s*(\+\+|--|[+\-*/%]?=)(?!=)/);
    if (inFn && m && outerVars.has(m[1])) out.push(F("effect","hidden-outer-mutation",i+1,l,"EDGE")); });
  // check-then-await race + missing await on known-async
  const asyncFns=new Set([...text.matchAll(/async\s+function\s+([A-Za-z_$][\w$]*)/g)].map(m=>m[1]));
  ls.forEach((l,i)=>{
    if (/\bif\s*\([^)]*(>=|<=|>|<)/.test(l) && ls.slice(i,i+5).some(x=>/\bawait\b/.test(x))
        && ls.slice(i,i+7).some(x=>/-=|\+=/.test(x)))
      out.push(F("concurrency","check-then-await-race",i+1,l));
    const am=l.match(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*([A-Za-z_$][\w$]*)\s*\(/);
    if (am && asyncFns.has(am[2]) && !/\bawait\b/.test(l))
      out.push(F("concurrency","missing-await",i+1,l));
  });

  // ---- cycle3 classes (generalised from burned cycle2 misses) ----
  ls.forEach((l,i)=>{
    const sub=l.match(/else\s+if\s*\(\s*([A-Za-z_$][\w$]*)\s*>\s*(\d+)/);
    if (sub && ls.slice(Math.max(0,i-4),i).some(x=>{const m=x.match(new RegExp(`if\\s*\\(\\s*${sub[1]}\\s*>\\s*(\\d+)`)); return m && +m[1] < +sub[2];}))
      out.push(F("logic","unreachable-subsumed-branch",i+1,l));
    const spec=text.match(/(\d+)\s*(and over|or older|or more|\+)/i);
    if (spec && new RegExp(`>\\s*${spec[1]}\\b`).test(l) && !new RegExp(`>=\\s*${spec[1]}`).test(text))
      out.push(F("logic","boundary-spec-mismatch",i+1,l,"EDGE"));
    const pm=l.match(/(?:^|[{\s;])([A-Za-z_$][\w$]*)\.(push|splice|pop|shift|unshift|reverse)\s*\(/);
    if (pm && params.has(pm[1])) out.push(F("effect","arg-mutation-method",i+1,l,"EDGE"));
    if (/catch\s*(\([^)]*\))?\s*\{[^}]*return\s+(true|\{[^}]*ok\s*:\s*true|"success"|'success')/.test(l)
        || (/catch/.test(l) && ls.slice(i,i+3).some(x=>/return\s+(true|"success"|'success')/.test(x)) && !ls.slice(i,i+3).some(x=>/throw|log|error/i.test(x))))
      out.push(F("effect","swallowed-error-success",i+1,l));
    if (/Date\.now\s*\(\)|Math\.random\s*\(\)/.test(l)
        && ls.slice(Math.max(0,i-3),i+1).some(x=>/pure|deterministic|same input|reproducible/i.test(x)))
      out.push(F("effect","nondeterminism-in-pure",i+1,l));
    if (/Math\.random\s*\(\)/.test(l) && ls.slice(Math.max(0,i-2),i+2).some(x=>/token|secret|password|reset|session|otp|auth/i.test(x)))
      out.push(F("security","weak-random-secret",i+1,l));
    // schema drift: comment/spec camelCase vs code snake_case read
    for (const m of l.matchAll(/\.([a-z]+)_([a-z]+)\b/g)) {
      const camel=m[1]+m[2][0].toUpperCase()+m[2].slice(1);
      if (new RegExp(`\\b${camel}\\b`).test(text)) out.push(F("data","schema-name-drift",i+1,l,"EDGE"));
    }
  });
  // read-before-await / write-after race; check-await-decrement
  ls.forEach((l,i)=>{
    const rd=l.match(/\b(?:const|let|var)\s+\w+\s*=\s*([A-Za-z_$][\w$]*)\b/);
    if (rd && ls.slice(i,i+5).some(x=>/\bawait\b/.test(x))
        && ls.slice(i+1,i+7).some(x=>new RegExp(`^\\s*${rd[1]}\\s*=`).test(x)))
      out.push(F("concurrency","read-await-write-race",i+1,l));
    if (/\bif\s*\([^)]*(>|>=|!==?\s*0)/.test(l) && ls.slice(i,i+6).some(x=>/\bawait\b/.test(x))
        && ls.slice(i,i+8).some(x=>/--|\-=/.test(x)))
      out.push(F("concurrency","check-then-await-race",i+1,l));
  });
  // includes/find inside loop = quadratic
  { const st=[]; ls.forEach((l,i)=>{ const inL=st.some(x=>x);
      if (inL && /\.(includes|indexOf|find|findIndex)\s*\(/.test(l))
        out.push(F("performance","linear-search-in-loop",i+1,l,"EDGE"));
      const loopHere=/\b(for|while)\s*\(|\.(forEach|map|filter)\s*\(/.test(l);
      for (const ch of l){ if(ch==="{") st.push(loopHere); else if(ch==="}") st.pop(); }
      if (loopHere && /\{[^}]*\.(includes|indexOf|find)\s*\(/.test(l))
        out.push(F("performance","linear-search-in-loop",i+1,l,"EDGE"));
  }); }

  // ---- cycle4: claims-in-text + generalised variants ----
  ls.forEach((l,i)=>{
    if (/\ball bugs\b[^.]*\b(proven|found|fixed)\b|\bno bugs\b|\bbug[- ]free\b/i.test(l))
      out.push(F("claims","unprovable-totality-claim",i+1,l));
    if (/THEORETICAL/i.test(l) && /counted|as\s+(REAL|EDGE)|included in/i.test(l))
      out.push(F("claims","theoretical-counted",i+1,l));
    if (/UNKNOWN/i.test(l) && /\b(pass|passed|ok|fine)\b/i.test(l) && /counted|treated|as\b/i.test(l))
      out.push(F("claims","unknown-as-pass",i+1,l));
    const vm=l.match(/(?:evidence|tested|verified)[^\d]*(\d+\.\d+\.\d+)[^\d]+(?:shipped|current|released)[^\d]*(\d+\.\d+\.\d+)/i)
          || l.match(/(?:shipped|current)[^\d]*(\d+\.\d+\.\d+)[^\d]+(?:evidence|tested)[^\d]*(\d+\.\d+\.\d+)/i);
    if (vm && vm[1]!==vm[2]) out.push(F("claims","stale-version-evidence",i+1,l));
    if (/\bmax\w*\s*\([^)]*\)\s*\{?[^}]*\?\s*\w+\s*:\s*\w+/.test(l) && /(\w+)\s*<\s*(\w+)\s*\?\s*\1\s*:\s*\2/.test(l))
      out.push(F("logic","max-returns-min",i+1,l));
    if (/\bmin\w*\s*\([^)]*\)/.test(l) && /(\w+)\s*>\s*(\w+)\s*\?\s*\1\s*:\s*\2/.test(l))
      out.push(F("logic","min-returns-max",i+1,l));
    if (/["']\d+["']\s*\+\s*[A-Za-z_$]|\b[A-Za-z_$][\w$]*\s*\+\s*["']\d+["']/.test(l) && /add|sum|total|price|amount/i.test(text))
      out.push(F("type","string-number-concat",i+1,l,"EDGE"));
    if (/parseInt\s*\([^)]*(cents|price|amount|money|cost)/i.test(l))
      out.push(F("data","parseint-truncates-decimal",i+1,l));
  });
  // const reassign: any const name assigned later (incl. ++/--), not just line-start
  ls.forEach((l,i)=>{ for (const c of consts) {
    if (new RegExp(`(?:^|[{;\\s])${c}\\s*(\\+\\+|--|[+\\-*/%]?=)(?!=)`).test(l) && !new RegExp(`const\\s+${c}\\b`).test(l))
      out.push(F("type","const-reassign",i+1,l)); } });
  // first-element deref via variable: const first = xs[0]; first.prop
  ls.forEach((l,i)=>{ const m=l.match(/\b(?:const|let|var)\s+(\w+)\s*=\s*(\w+)\[0\]/);
    if (m && ls.slice(i+1).some(x=>new RegExp(`\\b${m[1]}\\.\\w`).test(x))
        && !ls.slice(Math.max(0,i-3),i+2).some(x=>new RegExp(`\\b${m[2]}\\.length`).test(x)))
      out.push(F("safety","empty-list-index-deref",i+1,l,"EDGE")); });
  // RMW across await: x read, await, x = x + ...
  ls.forEach((l,i)=>{ const m=l.match(/^\s*([A-Za-z_$][\w$]*)\s*=\s*\1\s*[+\-]/);
    if (m && ls.slice(Math.max(0,i-5),i).some(x=>/\bawait\b/.test(x)))
      out.push(F("concurrency","read-await-write-race",i+1,l)); });
  // async call then immediate success return, no await
  ls.forEach((l,i)=>{ if (/^\s*(save|send|write|persist|upload)\w*\s*\([^)]*\)\s*;/.test(l)
      && ls.slice(i,i+3).some(x=>/return\s+["'`](saved|sent|done|ok|success)/i.test(x)))
      out.push(F("concurrency","missing-await",i+1,l)); });
  // sort inside loop also performance (in addition to effect)
  { const st=[]; ls.forEach((l,i)=>{ const inL=st.some(x=>x);
      if (inL && /\.sort\s*\(/.test(l)) out.push(F("performance","sort-in-loop",i+1,l,"EDGE"));
      const loopHere=/\b(for|while)\s*\(|\.(forEach|map|filter)\s*\(/.test(l);
      if (loopHere && /\{[^}]*\.sort\s*\(/.test(l)) out.push(F("performance","sort-in-loop",i+1,l,"EDGE"));
      for (const ch of l){ if(ch==="{") st.push(loopHere); else if(ch==="}") st.pop(); } }); }
}

export function huntSource(src) {
  const ls = lines(src), out = [];
  for (const [kind, rule, re, guard, structuralOnly, cls] of RULES) {
    if (!re || structuralOnly) continue;
    ls.forEach((l,i)=>{ if (re.test(l) && (!guard || guard(l))) out.push(F(kind,rule,i+1,l,cls||"REAL")); });
  }
  structural(String(src??""), ls, out);
  // dedupe same kind+rule+line
  const seen=new Set(); return out.filter(f=>{const k=`${f.kind}|${f.rule}|${f.line}`; if(seen.has(k))return false; seen.add(k); return true;});
}

// ---- UI detectors (HTML text) ----
export function huntUI(html) {
  const ls=lines(html), out=[], ids=new Map(), text=String(html??"");
  ls.forEach((l,i)=>{
    if (/<img\b/i.test(l) && !/\balt\s*=/.test(l)) out.push(F("ui","img-no-alt",i+1,l));
    if (/<button\b/i.test(l) && !/aria-label/.test(l) && /<button[^>]*>\s*<\/button>/.test(l)) out.push(F("ui","button-no-label",i+1,l));
    if (/<input\b/i.test(l) && !/aria-label|id\s*=/.test(l)) out.push(F("ui","input-no-label",i+1,l,"EDGE"));
    if (/<div\b[^>]*onclick/i.test(l) && !/role\s*=/.test(l)) out.push(F("ui","click-div-no-role",i+1,l));
    if (/<a\b[^>]*href\s*=\s*["']#["']/i.test(l)) out.push(F("ui","dead-link",i+1,l,"EDGE"));
    if (/<a\b[^>]*href\s*=\s*["']\s*javascript:/i.test(l)) out.push(F("security","javascript-href",i+1,l));
    if (/<a\b[^>]*target\s*=\s*["']_blank["']/i.test(l) && !/rel\s*=\s*["'][^"']*noopener/i.test(l))
      out.push(F("security","target-blank-no-noopener",i+1,l,"EDGE"));
    if (/role\s*=\s*["']button["']/i.test(l) && !/tabindex/i.test(l))
      out.push(F("ui","role-button-no-keyboard",i+1,l,"EDGE"));
    if (/<button\b[^>]*>\s*[^<\w\s]\s*<\/button>/i.test(l) && !/aria-label/i.test(l))
      out.push(F("ui","button-no-label",i+1,l,"EDGE"));
    if (/\btabindex\s*=\s*["']?[1-9]/i.test(l)) out.push(F("ui","positive-tabindex",i+1,l,"EDGE"));
    for (const m of l.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)) {
      if (ids.has(m[1])) out.push(F("ui","duplicate-id",i+1,l)); ids.set(m[1],i+1);
    }
  });
  for (const m of text.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)) {
    const innerText=m[2].replace(/<[^>]+>/g,"").trim();
    if (!/[A-Za-z0-9]/.test(innerText) && !/aria-label|title\s*=/i.test(m[1]))
      out.push(F("ui","button-no-label",1,m[0].slice(0,80),"EDGE"));
  }
  for (const m of text.matchAll(/<input\b[^>]*type\s*=\s*["']image["'][^>]*>/gi))
    if (!/alt\s*=|aria-label/i.test(m[0])) out.push(F("ui","input-no-label",1,m[0].slice(0,80),"EDGE"));
  if (/<form\b/i.test(text))
    for (const m of text.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi))
      if (/type\s*=\s*["']button["']/i.test(m[1]) && /submit|save|place order|checkout|send|confirm/i.test(m[2])
          && !/onclick/i.test(m[1]))
        out.push(F("ui","submit-button-never-submits",1,m[0].slice(0,80),"EDGE"));
  if (/<form\b/i.test(text))
    for (const m of text.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi))
      if ((!/type\s*=/i.test(m[1])||/type\s*=\s*["']submit["']/i.test(m[1])) && /cancel|close|back|dismiss/i.test(m[2]))
        out.push(F("ui","cancel-button-submits",1,m[0].slice(0,80),"EDGE"));
  // input with id but no matching label anywhere
  for (const m of text.matchAll(/<input\b[^>]*\bid\s*=\s*["']([^"']+)["']/gi))
    if (!new RegExp(`<label[^>]*for\\s*=\\s*["']${m[1]}["']`).test(text) && !/aria-label/.test(m[0]))
      out.push(F("ui","input-unlabelled",1,m[0],"EDGE"));
  return out;
}

// ---- claims adjudication (Plus organ; prior blind misses now representable) ----
export function huntClaims(claims) {
  const out=[];
  for (const raw of (Array.isArray(claims)?claims:claims?[claims]:[])) {
    const c = {...raw, claim:raw.claim??raw.statement??raw.text??raw.name??"",
      verdict:String(raw.verdict??raw.result??raw.status??raw.outcome??"").toUpperCase(),
      evidence:raw.evidence??raw.proof??raw.support??""};
    const t = `${c.claim??""} ${c.evidence??""} ${c.verdict??""}`;
    if (/\ball bugs\b|\bno bugs\b|\bbug[- ]free\b|\b100%\s*(correct|safe|covered)/i.test(t))
      out.push(F("claims","unprovable-totality-claim",0,c.claim));
    if ((c.verdict==="PASS"||c.verdict==="REAL") && !c.evidence)
      out.push(F("claims","bare-pass-no-evidence",0,c.claim));
    if (c.unknowns?.length && c.loadBearingUnknown !== false && (c.verdict==="PASS"))
      out.push(F("claims","unknown-load-bearing-pass",0,c.claim));
    if (c.countedClass==="THEORETICAL" && c.countedAs && c.countedAs!=="hypothesis")
      out.push(F("claims","theoretical-counted",0,c.claim));
    if (c.evidenceVersion && c.currentVersion && c.evidenceVersion!==c.currentVersion)
      out.push(F("claims","stale-version-evidence",0,`${c.claim} evidence ${c.evidenceVersion} != current ${c.currentVersion}`));
    { const ev=Object.entries(c).find(([k,v])=>/evidence|tested|verified/i.test(k)&&/version/i.test(k)&&v);
      const cu=Object.entries(c).find(([k,v])=>/current|shipped|released|latest/i.test(k)&&/version/i.test(k)&&v);
      if(ev&&cu&&String(ev[1])!==String(cu[1])&&!c.evidenceVersion)
        out.push(F("claims","stale-version-evidence",0,`${c.claim} ${ev[0]} ${ev[1]} != ${cu[0]} ${cu[1]}`)); }
    if (c.finder && c.judge && c.finder===c.judge)
      out.push(F("claims","finder-equals-judge",0,c.claim));
    if (c.controls && (c.controls.badFound < c.controls.badTotal || c.controls.goodFlagged>0) && c.verdict==="PASS")
      out.push(F("claims","controls-failed-but-pass",0,c.claim));
  }
  return out;
}

// ---- dynamic probes (spec-oracle; Blood/Rust checked arithmetic) ----
export const checkedDiv=(a,b)=>{ if(b===0) throw new RangeError("div-zero trapped"); return a/b; };
export const checkedAdd=(a,b)=>{ const r=a+b; if(!Number.isSafeInteger(r)) throw new RangeError("overflow/precision trapped"); return r; };
export function probeFunction(fn, cases) { // cases: {input:[...], expect} or {input, property:(out,input)=>bool}
  const out=[];
  for (const c of cases??[]) {
    let got, err=null; try { got=fn(...c.input); } catch(e){ err=e; }
    if (c.expectThrow) { if(!err) out.push(F("safety","expected-trap-missing",0,JSON.stringify(c.input))); continue; }
    if (err) { out.push(F("logic","probe-threw",0,`${JSON.stringify(c.input)} -> ${err.message}`)); continue; }
    if ("expect" in c && JSON.stringify(got)!==JSON.stringify(c.expect))
      out.push(F("logic","probe-mismatch",0,`${JSON.stringify(c.input)} got ${JSON.stringify(got)} want ${JSON.stringify(c.expect)}`));
    if (c.property && !c.property(got,c.input))
      out.push(F("logic","probe-property-violated",0,JSON.stringify(c.input)));
  }
  return out;
}
export function probeRoundtrip(encode, decode, samples) {
  const out=[];
  for (const s of samples??[]) { let back; try{ back=decode(encode(s)); }catch(e){ out.push(F("data","roundtrip-threw",0,String(e.message))); continue; }
    if (JSON.stringify(back)!==JSON.stringify(s)) out.push(F("data","roundtrip-asymmetry",0,`${JSON.stringify(s)} -> ${JSON.stringify(back)}`)); }
  return out;
}
export async function probeRace(increment, n=20) { // increment: async () => value after incr; expect final = n
  const results = await Promise.all(Array.from({length:n},()=>increment()));
  const final = Math.max(...results);
  return final===n ? [] : [F("concurrency","race-lost-update",0,`final ${final} != ${n} concurrent increments`)];
}
export function probeScaling(fn, sizes=[200,400,800]) { // noisy: EDGE only, ratio test
  const times=sizes.map(n=>{ const a=Array.from({length:n},(_,i)=>i); const t=performance.now(); fn(a); return performance.now()-t; });
  const ratio = times[2]/Math.max(times[0],0.01);
  return ratio>10 ? [F("performance","superlinear-scaling",0,`t ${times.map(t=>t.toFixed(1)).join("/")}ms ratio ${ratio.toFixed(1)}x for 4x size`,"EDGE")] : [];
}

export function huntAll({source="", html="", claims=[]}={}) {
  const findings=[...huntSource(source), ...huntUI(html), ...huntClaims(claims)];
  const byKind={}; for (const k of KINDS) byKind[k]=findings.filter(f=>f.kind===k);
  return { findings, byKind,
    headline: `${findings.filter(f=>f.class==="REAL").length} REAL + ${findings.filter(f=>f.class==="EDGE").length} EDGE (hypotheses not counted)`,
    bound: "coverage by kind only; absence of findings is NOT proof of no bugs" };
}
// Builtin controls: known-bad per kind + known-good lookalikes
export function runControls() {
  const bad = {
    logic:"if (x = 5) go();", safety:"const y = a / 0;", type:"const n = 1;\nn = 2;",
    effect:"function f(o){ o.x = 1; }", concurrency:"async function g(){ await tick(); count++; }",
    security:"el.innerHTML = userInput;", claims:null, ui:'<img src="a.png">',
    data:"const v = JSON.parse(raw);", performance:"for (const a of xs) { for (const b of xs) { use(a,b); } }",
  };
  const good = {
    logic:"if (x === 5) go();", safety:"const y = b === 0 ? 0 : a / b;", type:"let n = 1;\nn = 2;",
    effect:"function f(o){ return {...o, x: 1}; }", concurrency:"async function g(){ count++; await tick(); }",
    security:"el.textContent = userInput;", claims:null, ui:'<img src="a.png" alt="cat">',
    data:"try { const v = JSON.parse(raw); } catch { fallback(); }",
    performance:"for (const a of xs) { use(a); }",
  };
  let badFound=0, goodFlagged=0; const detail={};
  for (const k of KINDS) {
    const b = k==="claims" ? huntClaims([{claim:"all bugs found",verdict:"PASS"}]) : huntAll({source:bad[k], html:k==="ui"?bad[k]:""}).byKind[k];
    const g = k==="claims" ? huntClaims([{claim:"bounded pass",verdict:"PASS",evidence:"run 1",evidenceKind:"test",finder:"a",judge:"b"}])
      : huntAll({source:k==="ui"?"":good[k], html:k==="ui"?good[k]:""}).byKind[k];
    detail[k]={bad:b.length>0, goodClean:g.length===0};
    if (b.length) badFound++; if (g.length) goodFlagged++;
  }
  return { badFound, badTotal:KINDS.length, goodFlagged, goodTotal:KINDS.length, detail,
    pass: badFound===KINDS.length && goodFlagged===0 };
}
