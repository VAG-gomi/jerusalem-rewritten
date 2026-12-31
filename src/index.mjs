// Jerusalem Wasm+Blood rewrite — v0.4.0 candidate (Plus organs bridged in; CARD-PLUS.md).
// Plus 0.15.0 organs live in src/plus/ (carried forward organ-by-organ,
// ledger rule); bridge seams only rewritten here.
// Organs bridged, not merged: laws judge, proof chains, ownership/
// effects refuse, interpreter + Wasm execute the same AST.
export * from "./laws.mjs"; export * from "./proof.mjs";
export * from "./ownership.mjs"; export * from "./effects.mjs";
export * from "./property.mjs"; export * from "./strings.mjs"; export * from "./json.mjs"; export * from "./stdlib.mjs"; export * from "./binding.mjs"; export * from "./verify.mjs"; export * from "./interpreter.mjs";
export * from "./wasm.mjs"; export * from "./syntax.mjs";
export * as ast from "./ast.mjs";
export * as plus from "./plus/index.mjs";
import { validateProgram, adjudicate } from "./laws.mjs";
import { checkBinding } from "./binding.mjs";
import { interpret } from "./interpreter.mjs";
import { runWasm } from "./wasm.mjs";
import { parseSource } from "./syntax.mjs";
import { createPlus, adjudicate as plusAdjudicate, VERSION as PLUS_VERSION } from "./plus/index.mjs";
export { PLUS_VERSION };
// Claim gate = intersection of both judges (refuter REAL-1): laws
// adjudicate AND Plus adjudicate on the projected claim must PASS, so
// Plus-only fields (claimClass/countedAs: THEORETICAL counted REAL)
// cannot slip past the bridge. Malformed/getter claim abstains
// ran:false, never throws into host (REAL-2).
function claimGate(claim){
  let snap; try{ snap=structuredClone(claim); }
  catch{ return {verdict:"UNKNOWN", why:"claim_not_plain_data"}; }
  const a=adjudicate(snap); if(a.verdict!=="PASS") return a;
  const proj={finder:snap.finder, judge:snap.judge, evidence:snap.evidence,
    ...(snap.veto!==undefined?{veto:!!snap.veto}:{}),
    ...(snap.claimClass!==undefined?{claimClass:snap.claimClass}:{}),
    ...(snap.countedAs!==undefined?{countedAs:snap.countedAs}:{}),
    ...(Array.isArray(snap.unknowns)?{unknowns:snap.unknowns.map(u=>
      ({loadBearing: typeof u==="string" ? u.trim().length>0 : !!u?.loadBearing}))}:{})};
  const b=plusAdjudicate(proj);
  return b.verdict==="PASS" ? a : {...b, why:`plus_judge:${b.why}`};
}
// Bridge: law text must PERMIT before compute runs; held ACT never runs.
export async function runGuarded(lawText, program, opts={}){
  let route, claim;
  try{ route=opts?.route??"wasm"; claim=opts?.claim; }
  catch{ return {ran:false, why:"malformed_options_abstain"}; }
  try{ program=structuredClone(program); } // plain data only: getter TOCTOU closed
  catch{ return {ran:false, why:"program_not_plain_data"}; }
  let law; try{ law=validateProgram(lawText); }
  catch{ return {ran:false, why:"law_not_plain_data"}; }
  if(law.verdict!=="PERMITTED") return {ran:false, law};
  if(!law.heads?.includes("ACT")) return {ran:false, law, why:"no_act_authorization"};
  if(!["wasm","interp"].includes(route))
    return {ran:false, law, why:`unknown_route:${typeof route==="string"?route:typeof route}`};
  if(claim!==undefined){ const a=claimGate(claim); if(a.verdict!=="PASS") return {ran:false, law, adjudication:a}; }
  let bind; try{ bind=checkBinding(law, program); } // law authorizes THIS program only
  catch(e){ return {ran:false, law, why:String(e?.message||e)}; }
  if(!bind.ok) return {ran:false, law, why:bind.why};
  try{
    const r = route==="wasm" ? await runWasm(program) : interpret(program);
    return {ran:true, law, route, bind:bind.bind, ...r};
  }catch(e){ return {ran:true, trapped:true, law, route, bind:bind.bind,
                     error:String(e?.message||e)}; }
}
// Syntax bridge: parse source to AST, then the same law+bind gate.
// A syntax error never runs; bind is over the parsed AST.
export async function runSyntax(lawText, source, opts={}){
  let route, claim, stdlib, program;
  try{ route=opts?.route??"wasm"; claim=opts?.claim; stdlib=opts?.stdlib??false; }
  catch{ return {ran:false, why:"malformed_options_abstain"}; }
  try{ program=parseSource(source,{stdlib}); }
  catch(e){ return {ran:false, why:String(e?.message||e)}; }
  return runGuarded(lawText, program, {route,claim});
}
export const VERSION="0.4.0-candidate";
// Plus bridge: one object carrying laws/Wasm compute + Plus organs.
// huntAll/guard delegate to the Plus instance so UNKNOWNs register in
// its leash and HOLD detention is the same cell the guard checks.
export function createBridge(arg={}){
  // Accessor/proxy arg: structured refusal, never raw getter throw (EDGE-3).
  try{ if(arg && typeof arg==="object" &&
      Object.values(Object.getOwnPropertyDescriptors(arg)).some(d=>d.get||d.set))
    throw new Error("createBridge arg accessor properties rejected (structured-only)"); }
  catch(e){ throw new Error(e?.message?.startsWith("createBridge") ? e.message
    : "createBridge malformed arg (structured-only {name})"); }
  let plus; try{ plus = createPlus(arg); }
  catch(e){ throw new Error(String(e?.message||"createBridge malformed arg")); }
  // Named-action detention over compute (EDGE-1): opts.action held in
  // Plus detention => compute does not run. Unnamed = law+bind only.
  const detained=(opts)=>{ try{ const a=opts?.action;
    return typeof a==="string" && plus.detention.isHeld(a) ? a : null; }
    catch{ return "malformed_action"; } };
  const guarded=async(lawText,program,opts={})=>{ const a=detained(opts);
    return a ? {ran:false, held:true, action:a, why:"action_detained_hold"}
             : runGuarded(lawText,program,opts); };
  const syntax=async(lawText,source,opts={})=>{ const a=detained(opts);
    return a ? {ran:false, held:true, action:a, why:"action_detained_hold"}
             : runSyntax(lawText,source,opts); };
  return { name: plus.name, version: VERSION, plusVersion: PLUS_VERSION,
    plus, runGuarded:guarded, runSyntax:syntax,
    huntAll: input => plus.huntAll(input),
    allBugsControls: () => plus.allBugsControls(),
    guard: (action, fn, proof) => plus.guard(action, fn, proof),
    nextPrompt: a => plus.nextPrompt(a) };
}
