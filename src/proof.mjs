// O2 proof organ — incremental hash chain. O(1) amortized per step:
// a step records only a bounded summary (kind + len + value-hash),
// NEVER a full-array serialization. This is the O(n^2) fix section.
import { createHash } from "node:crypto";
const h = s => createHash("sha256").update(s).digest("hex");
export class ProofTrace {
  constructor(mode="summary"){ if(!["summary","full","none"].includes(mode))
      throw new Error(`proof_mode_unknown:${mode}`); this.mode=mode; this.prev="GENESIS"; this.steps=0; this.bytes=0; this.entries=[]; }
  record(kind, summary=""){
    // summary must be a bounded STRING; type confusion (array/object
    // with small .length, huge toString) refused — old bug shape.
    if (typeof kind!=="string" || typeof summary!=="string")
      throw new Error("proof_summary_not_string");
    if (kind.length > 32) throw new Error(`proof_kind_unbounded:${kind.length}`);
    if (summary.length > 128) throw new Error(`proof_summary_unbounded:${summary.length}`);
    this.steps++;
    if (this.mode==="none") return this.prev;
    const line = `${this.steps}|${kind.length}:${kind}|${summary.length}:${summary}`; // length-prefixed: boundary bound
    this.bytes += line.length; this.prev = h(this.prev+"|"+line);
    if (this.mode==="full") this.entries.push({n:this.steps,kind,summary,hash:this.prev});
    return this.prev;
  }
  // array push: record length + hash of the single pushed value only
  recordPush(len, value){ return this.record("push", `len=${len} v=${typeof value}:${h(String(value)).slice(0,12)}`); }
  export(){ return { mode:this.mode, steps:this.steps, head:this.prev,
    entries:this.mode==="full"?this.entries.map(e=>({...e})):null }; }
  verdict(){ return { steps:this.steps, hash:this.prev, traceBytes:this.bytes,
    bytesPerStep: this.steps? +(this.bytes/this.steps).toFixed(2):0, mode:this.mode }; }
}
export function structuredEvidence(ev){
  // prose alone is not evidence (Jerusalem law, Plus-hardened)
  if (!Array.isArray(ev) || ev.length===0) return {ok:false, why:"no_evidence"};
  for (const e of ev){
    if (!e || typeof e!=="object" || typeof e.kind!=="string" || !e.kind.trim()) return {ok:false, why:"prose_only_evidence"};
    const pass = e.ok===true || e.result==="pass" || e.exitCode===0;
    const fail = e.ok===false || e.result==="fail" || (typeof e.exitCode==="number" && e.exitCode!==0);
    if (!pass && !fail) return {ok:false, why:"unstructured_evidence"};
    if (fail) return {ok:false, why:"evidence_failed", kind:e.kind};
  }
  return {ok:true};
}
