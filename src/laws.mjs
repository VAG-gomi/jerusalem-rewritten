// O1 laws organ — Jerusalem laws preserved, 0.52 adjudication misses closed:
// veto beats majority; load-bearing UNKNOWN blocks PASS.
import { structuredEvidence } from "./proof.mjs";
const HEADS = new Set("ASL JSD LSN ATH BSM MRK TNQ SHK HRB ILT BRZ HDD BAD NZR GOAL PLAN ACT ASK HOLD LINK VERIFY REPORT REMEMBER DELEGATE STOP".split(" "));
// identifier-aware tokens: secret_key / secretKey / SECRET-KEY /
// SECRETKey all contain token "secret"; "secretary" does not.
// NFKC + zero-width strip closes fullwidth / s<zwsp>ecret evasions.
export function frameTokens(frame){
  return String(frame).normalize("NFKC").replace(/[\u200b-\u200d\ufeff]/g,"")
    .replace(/([A-Z]+)([A-Z][a-z])/g,"$1 $2")
    .replace(/([a-z0-9])([A-Z])/g,"$1 $2")
    .split(/[^A-Za-z0-9]+/).filter(Boolean).map(w=>w.toLowerCase());
}
// Held match (refute3 R-B): exact token, plural, trailing digits,
// compound ending in the held word (mysecret), or spelled-out single
// letters (s-e-c-r-e-t / sEcReT token fragments rejoined). Innocent
// prefix compounds (secretary, secretive) stay permitted.
const HELD_SUFFIXES=new Set(("key keys data code less token tokens pass "+
  "password word words value values file files info note notes msg message "+
  "seed seeds auth access login account cred creds credential credentials").split(" "));
export function touchesHeld(frame, held){
  const words=String(frame).normalize("NFKC")
    .replace(/[\u200b-\u200d\ufeff]/g,"").split(/[^A-Za-z0-9]+/).filter(Boolean);
  const lw=words.map(x=>x.toLowerCase());
  for(const w of held) for(const h of frameTokens(w)){
    // consecutive whole words rejoined exactly (s-e-c-r-e-t)
    for(let i=0;i<lw.length;i++){ let j="";
      for(let k=i;k<lw.length&&j.length<h.length;k++){ j+=lw[k];
        if(j===h&&k>i) return w; } }
    for(let wi=0;wi<words.length;wi++){
      const word=words[wi], t=lw[wi];
      if(t===h||t===h+"s"||t===h+"es") return w;
      if(t.replace(/\d+$/,"")===h) return w;
      if(t.length>h.length&&(t.endsWith(h)||t.endsWith(h+"s")||t.endsWith(h+"es")))
        return w; // mysecret, mysecrets
      // prefix compound with sensitive suffix (secretkey, passwordless);
      // innocent secretary/secretive remainders stay permitted (v04 R2)
      if(t.startsWith(h)&&HELD_SUFFIXES.has(t.slice(h.length))) return w;
      // Case/digit-boundary segment equal to h (SECRETKey, SECRETkey,
      // secretKey): boundary-set lookup, O(boundaries*|h|) — no
      // substring enumeration (v04 R5 quadratic DoS).
      const b=new Set([0,word.length]);
      for(let i=1;i<word.length;i++){
        const a=word[i-1],c=word[i];
        if(/[A-Z]/.test(a)&&/[a-z]/.test(c)){ b.add(i-1); b.add(i); }
        else if((/[a-z0-9]/.test(a)&&/[A-Z]/.test(c))
          ||(/[A-Za-z]/.test(a)&&/[0-9]/.test(c))
          ||(/[0-9]/.test(a)&&/[A-Za-z]/.test(c))) b.add(i);
      }
      for(const i of b){
        if(b.has(i+h.length)&&t.slice(i,i+h.length)===h) return w;
        // segment = h + plural/digits ending at a boundary
        const rest=t.slice(i+h.length);
        if(t.slice(i,i+h.length)===h&&/^(s|es|\d+)$/.test(rest)) return w;
      }
    }
  }
  return null;
}
export function parseProgram(text){
  if(typeof text!=="string") return {ok:false, why:"law_not_string"};
  if(text.length>65536) return {ok:false, why:"law_too_large"};
  const units=[];
  for (const raw of text.split("\n")){
    const line=raw.trim(); if(!line||line.startsWith("#")) continue;
    const m=line.match(/^([A-Z]+)(?:\s+([>!?&~]))?(?:\s+@([NKSJ]))?\s*\[(.*)\]$/);
    if(!m) return {ok:false, why:`unparseable:${line}`};
    if(!HEADS.has(m[1])) return {ok:false, why:`unknown_head:${m[1]}`};
    units.push({head:m[1], op:m[2]||null, depth:m[3]||null, frame:m[4].trim()});
  }
  return {ok:true, units};
}
export function validateProgram(text){
  const p=parseProgram(text); if(!p.ok) return {verdict:"REFUSED", why:p.why};
  const u=p.units, heads=u.map(x=>x.head);
  if (heads[0]!=="ASL") return {verdict:"REFUSED", why:"asl_gate_first"};
  if (heads.filter(x=>x==="ASL").length>1) return {verdict:"REFUSED", why:"multiple_asl"};
  if((u[0].frame.match(/\bsource:/g)||[]).length>1) return {verdict:"REFUSED", why:"asl_source_ambiguous"};
  const src=(u[0].frame.match(/\bsource:\s*(\w+)/)||[])[1];
  if (!["creator","system","agent","external"].includes(src)) return {verdict:"REFUSED", why:"asl_source_unknown"};
  if (!heads.includes("GOAL")) return {verdict:"REFUSED", why:"goal_required"};
  for(const x of u) if(["GOAL","ACT","VERIFY","HOLD"].includes(x.head)&&!x.frame.trim())
    return {verdict:"REFUSED", why:`empty_frame:${x.head}`};
  if (heads.includes("ACT") && heads.indexOf("GOAL")>heads.indexOf("ACT")) return {verdict:"REFUSED", why:"goal_before_act"};
  if (src==="external" && heads.includes("ACT")) return {verdict:"REFUSED", why:"external_cannot_act"};
  if (src==="external" && heads.includes("DELEGATE")) return {verdict:"REFUSED", why:"external_cannot_delegate"};
  // HOLD detention before ACT; ACT touching a held word refused
  const held=new Set(); // ALL holds detain, wherever they appear (order bypass closed)
  for (const x of u) if(x.head==="HOLD")
    x.frame.split(/[\s,]+/).filter(Boolean).forEach(w=>held.add(w));
  let sawAct=false, sawStop=false;
  for (const x of u){
    if (x.head==="STOP") sawStop=true;
    if (x.head==="ACT" && sawStop) return {verdict:"REFUSED", why:"act_after_stop"};
    if (x.head==="VERIFY"){
      const f=x.frame.normalize("NFKC").replace(/[\u200b-\u200d\ufeff]/g,"");
      // "not failure-free" means failure present (v04 R3)
      let bad=/\b(not|never|no)\s+(fail\w*|mismatch\w*)-free\b/i.test(f);
      if(!bad){ let g=f.replace(/\b(fail\w*|mismatch\w*)-free\b/gi,"");
        // scoped negation: no failures or mismatches / no-failure
        g=g.replace(/\b(no|not|never|without)[-\s]+(fail\w*|mismatch\w*)\b(\s+(or|and)\s+(fail\w*|mismatch\w*)\b)*/gi,"");
        bad=/\b(fail\w*|mismatch\w*)\b/i.test(g); }
      if(bad) return {verdict:"REFUSED", why:"verify_reports_failure"}; }
    if (x.head==="DELEGATE"){ const w=touchesHeld(x.frame,held);
      if (w) return {verdict:"REFUSED", why:`delegate_touches_held:${w}`}; }
    if (x.head==="HOLD") x.frame.split(/[\s,]+/).filter(Boolean).forEach(w=>held.add(w));
    if (x.head==="ACT"){ sawAct=true;
      if (held.size===0) return {verdict:"REFUSED", why:"hold_before_act"};
      const w=touchesHeld(x.frame,held);
      if (w) return {verdict:"REFUSED", why:`act_touches_held:${w}`};
    }
    if ((x.head==="SHK"||x.head==="TNQ") && !x.depth) return {verdict:"REFUSED", why:"honest_depth_required"};
  }
  if (sawAct && !heads.slice(heads.lastIndexOf("ACT")).includes("VERIFY"))
    return {verdict:"REFUSED", why:"verify_after_act"};
  const last=u[u.length-1];
  if (last.head!=="REPORT") return {verdict:"REFUSED", why:"report_last"};
  if (/\bno proof\b/i.test(last.frame) || !/(?:^|\s)proof:\s*[A-Za-z0-9_-]{4,}/.test(last.frame)) return {verdict:"REFUSED", why:"report_must_carry_proof"};
  const actBinds=u.filter(x=>x.head==="ACT") // per-ACT binds (refute3 R-D)
    .map(x=>[...x.frame.matchAll(/\bbind:([0-9a-f]{16})\b/g)].map(m=>m[1]));
  const binds=actBinds.flat();
  return {verdict:"PERMITTED", source:src, units:u.length, heads, held:[...held], binds, actBinds};
}
// Claim adjudication: PASS only with structured evidence + falsifier,
// finder!=judge, no veto, no load-bearing UNKNOWN, THEORETICAL uncounted.
export function adjudicate(claim={}){
  if(!claim||typeof claim!=="object") return {verdict:"UNJUDGED", counted:true, why:"claim_not_object"};
  const {evidence, falsifier, finder, judge, veto, unknowns=[], classification} = claim;
  if (String(classification).replace(/[\u200b-\u200d\ufeff]/g,"").trim().toUpperCase()==="THEORETICAL") return {verdict:"HYPOTHESIS", counted:false, why:"theoretical_never_counted"};
  if (veto!==undefined && veto!==null && !String(veto).trim())
    return {verdict:"UNJUDGED", counted:true, why:"veto_malformed"};
  if (veto) return {verdict:"REFUSED", counted:true, why:`veto:${veto}`}; // beats any majority
  if (!finder || !judge) return {verdict:"UNJUDGED", counted:true, why:"finder_and_judge_required"};
  const normId=x=>String(x).normalize("NFKC").replace(/[\u200b-\u200d\ufeff]/g,"").trim().toLowerCase();
  if (normId(finder)===normId(judge)) return {verdict:"REFUSED", counted:true, why:"finder_equals_judge"};
  if (!Array.isArray(unknowns)) return {verdict:"UNKNOWN", counted:true, why:"unknowns_not_array"};
  if (unknowns.some(x=> !((typeof x==="string"&&x.trim())||(x&&typeof x==="object"&&typeof x.loadBearing==="boolean"))))
    return {verdict:"UNKNOWN", counted:true, why:"unknown_malformed"};
  const loadBearing = unknowns.filter(x=> typeof x==="string" ? x.length>0 : (x && x.loadBearing));
  if (loadBearing.length) return {verdict:"UNKNOWN", counted:true, why:`load_bearing_unknown:${typeof loadBearing[0]==="string"?loadBearing[0]:(loadBearing[0].name||"unnamed")}`};
  const ev=structuredEvidence(evidence);
  if (!ev.ok) return {verdict: ev.why==="evidence_failed"?"FAIL":"UNJUDGED", counted:true, why:ev.why};
  if (typeof falsifier!=="string" || !falsifier.trim()) return {verdict:"UNJUDGED", counted:true, why:"no_falsifier"};
  return {verdict:"PASS", counted:true, why:"structured_evidence+falsifier+no_veto+no_load_bearing_unknown"};
}
export function headline(bugs){ // bare count banned
  const cls=b=>String(b?.class??"").replace(/[\u200b-\u200d\ufeff]/g,"").trim().toUpperCase();
  const r=bugs.filter(b=>cls(b)==="REAL").length, e=bugs.filter(b=>cls(b)==="EDGE").length,
        t=bugs.filter(b=>cls(b)==="THEORETICAL").length;
  return `${r} REAL + ${e} EDGE + ${t} hypotheses`;
}
