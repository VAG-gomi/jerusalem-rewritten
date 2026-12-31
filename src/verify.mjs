// R6 proof verifier organ — INDEPENDENT recomputation of the hash
// chain from exported entries. Deliberately does not import
// ProofTrace: verifier and producer share only the format spec
// (genesis "GENESIS", line `${n}|${kind.length}:${kind}|${summary.length}:${summary}`,
// hash = sha256(prev + "|" + line) hex).
import { createHash } from "node:crypto";
const h=s=>createHash("sha256").update(s).digest("hex");
export function verifyProof(exported, {expectedHead, expectedSteps}={}){
  if(!exported||typeof exported!=="object")
    return {verdict:"REFUSED", why:"proof_not_object"};
  if(exported.mode!=="full"||!Array.isArray(exported.entries))
    return {verdict:"UNVERIFIABLE", why:"summary_mode_no_entries"};
  const {entries, head, steps}=exported;
  if(steps!==entries.length)
    return {verdict:"REFUSED", why:`steps_mismatch:${steps}!=${entries.length}`};
  if(expectedSteps!==undefined&&steps!==expectedSteps)
    return {verdict:"REFUSED", why:"expected_steps_mismatch"};
  let prev="GENESIS";
  for(let i=0;i<entries.length;i++){
    const e=entries[i];
    if(!e||typeof e!=="object") return {verdict:"REFUSED", why:`entry_not_object@${i}`};
    if(e.n!==i+1) return {verdict:"REFUSED", why:`step_gap@${i}:n=${e.n}`};
    if(typeof e.kind!=="string"||e.kind.length>32)
      return {verdict:"REFUSED", why:`kind_unbounded@${i}`};
    if(typeof e.summary!=="string"||e.summary.length>128)
      return {verdict:"REFUSED", why:`summary_unbounded@${i}`};
    if(typeof e.hash!=="string"||!/^[0-9a-f]{64}$/.test(e.hash))
      return {verdict:"REFUSED", why:`hash_shape@${i}`};
    const line=`${e.n}|${e.kind.length}:${e.kind}|${e.summary.length}:${e.summary}`;
    prev=h(prev+"|"+line);
    if(prev!==e.hash) return {verdict:"REFUSED", why:`hash_mismatch@${i}`};
  }
  if(prev!==head) return {verdict:"REFUSED", why:"head_mismatch_truncated_or_forged"};
  if(expectedHead!==undefined&&head!==expectedHead)
    return {verdict:"REFUSED", why:"expected_head_mismatch"};
  // Without an anchored expected head this proves only internal
  // consistency — a fabricated/truncated chain is also consistent.
  if(expectedHead===undefined)
    return {verdict:"CONSISTENT", steps, head, why:"no_anchor_internal_consistency_only"};
  return {verdict:"VERIFIED", steps, head};
}
