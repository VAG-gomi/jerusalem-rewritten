import { normalizeIdentity, normalizeKey, extraFields, containThenable, containData } from "./core.mjs";
// Internal token: only runBuiltinControls (index.mjs) holds it; a caller
// string "builtin-executed" passed to runControls is ignored -> "caller".
export const BUILTIN_CONTROLS = Symbol("builtin-controls");
// Bug-hunt organ: REAL/EDGE/THEORETICAL gate, finder != judge,
// seeded controls, funnel counting. Bare bug count is banned by design:
// headline() always returns the split, never a single number.

const extraArgKeys = extraFields;
export class BugHunt {
  constructor(ledger = null) {
    this.claims = new Map(); this.seenIds = new Set(); this.duplicates = 0; this.ledger = ledger;
    this.controls = null;
  }
  submit(arg = {}) { containData(arg); const { id, title = "", rootCause = "", finder = "" } = arg || {};
    const extraSubmit = extraArgKeys(arg, ["id","title","rootCause","finder"]);
    if (extraSubmit.length) throw new Error(`claim has unrecognized fields: ${extraSubmit.join(", ")} (structured-only)`);
    const fId = normalizeIdentity(finder), idKey = normalizeKey(id), rootKey = normalizeKey(rootCause);
    if (!idKey || !fId) throw new Error("claim needs non-empty string id + finder");
    if (!rootKey) throw new Error("claim needs non-empty rootCause (empty root defeats dedupe)");
    if (typeof title !== "string") throw new Error("claim title must be a string");
    if (this.seenIds.has(idKey)) throw new Error(`duplicate claim id: ${id}`); this.seenIds.add(idKey);
    const titleKey = normalizeKey(title);
    const dupeOf = [...this.claims.values()].find(c => !["refuted","reverified"].includes(c.state) && c.rootKey === rootKey);
    if (dupeOf) { this.duplicates++; this.ledger?.append("BUG_DEDUPED", { id, dupeOf: dupeOf.id });
      return { id, state: "deduped", dupeOf: dupeOf.id, why: "same root cause = 1 bug" }; }
    const claim = { id, title, rootCause, finder: fId, rootKey, titleKey, klass: "THEORETICAL", state: "claimed",
      reproducedBy: null, fixedBy: null, reverifiedBy: null };
    this.claims.set(id, claim);
    this.ledger?.append("BUG_CLAIMED", { id, finder });
    return { ...claim };
  }
  // Promotion THEORETICAL -> EDGE/REAL only by reproduction evidence, never vote.
  vote(id) { containData(id); containData(typeof arg!=='undefined'?arg:typeof seeds!=='undefined'?seeds:null); this.#get(id); return { id, promoted: false, why: "promotion by vote/argument rejected — new evidence of that class only" }; }
  reproduce(id, arg = {}) { containData(id); containData(typeof arg!=='undefined'?arg:typeof seeds!=='undefined'?seeds:null); let { by, ok, conditions = "normal", evidence = "", edgeCondition = "" } = arg || {};
    const c = this.#get(id);
    const extra = extraArgKeys(arg, ["by","ok","conditions","evidence","edgeCondition"]); if (extra.length) return { id, ok: false, why: `unrecognized fields: ${extra.join(", ")} (structured-only)` };
    by = normalizeIdentity(by);
    if (!by) return { id, ok: false, why: "reproducer identity (by) required — finder != judge cannot be checked without it" };
    if (typeof ok !== "boolean" || !["normal", "edge"].includes(conditions))
      return { id, ok: false, why: "ok must be boolean; conditions must be normal|edge" };
    if (!["claimed", "not-reproduced"].includes(c.state))
      return { id, ok: false, why: `cannot reproduce state=${c.state}; refuted/confirmed claims do not resurrect or downgrade` };
    if (by === c.finder) return { id, ok: false, why: "finder cannot reproduce-judge own claim (finder != judge)" };
    if (!ok) { c.state = "not-reproduced"; return { id, ok: false, klass: c.klass, why: "not reproduced — stays THEORETICAL hypothesis" }; }
    // Specialist S1: promotion is evidence-bound, never bare boolean.
    if (!normalizeKey(evidence))
      return { id, ok: false, why: "reproduce ok:true needs non-empty evidence (repro log/steps) — bare boolean does not promote to REAL/EDGE" };
    if (conditions === "edge" && !normalizeKey(edgeCondition))
      return { id, ok: false, why: "EDGE needs a named edgeCondition (the edge it lives on) — unnamed edge is not adjudicated" };
    c.klass = conditions === "edge" ? "EDGE" : "REAL";
    c.state = "confirmed"; c.reproducedBy = by; c.evidence = evidence;
    if (conditions === "edge") c.edgeCondition = edgeCondition;
    this.ledger?.append("BUG_CONFIRMED", { id, klass: c.klass, by, evidence, ...(conditions === "edge" ? { edgeCondition } : {}) });
    return { id, ok: true, klass: c.klass };
  }
  refute(id, arg = {}) { containData(id); containData(typeof arg!=='undefined'?arg:typeof seeds!=='undefined'?seeds:null); let { by, killed, reason = "" } = arg || {};
    const c = this.#get(id);
    const extra = extraArgKeys(arg, ["by","killed","reason"]); if (extra.length) return { id, killed: false, why: `unrecognized fields: ${extra.join(", ")} (structured-only)` };
    by = normalizeIdentity(by);
    if (!by || typeof killed !== "boolean")
      return { id, killed: false, why: "refuter identity (by) + boolean killed required" };
    if (["fixed", "reverified", "refuted"].includes(c.state))
      return { id, killed: false, why: `cannot refute state=${c.state}; fixed/reverified record stands` };
    if (by === c.finder) return { id, killed: false, why: "finder cannot refute-judge own claim" };
    if (killed && c.reproducedBy && by === c.reproducedBy)
      return { id, killed: false, why: "reproducer cannot alone refute own confirmation — second judge required" };
    if (killed && !normalizeKey(reason))
      return { id, killed: false, why: "refuting a claim needs a non-empty reason (audit record)" };
    if (killed) { c.state = "refuted"; c.refutation = reason; this.ledger?.append("BUG_REFUTED", { id, by, reason }); }
    return { id, killed: !!killed, reason };
  }
  fix(id, arg = {}) { containData(id); containData(arg); let { by, evidence = "" } = arg || {};
    const c = this.#get(id);
    const extra = extraArgKeys(arg, ["by","evidence"]); if (extra.length) return { id, fixed: false, why: `unrecognized fields: ${extra.join(", ")} (structured-only)` };
    by = normalizeIdentity(by);
    if (!by) return { id, fixed: false, why: "fixer identity (by) required" };
    if (c.state !== "confirmed") return { id, fixed: false, why: `cannot fix state=${c.state}; confirm first` };
    if (!normalizeKey(evidence))
      return { id, fixed: false, why: "fix needs non-empty evidence (what changed / regression test) — bare fixed claim rejected" };
    c.state = "fixed"; c.fixedBy = by; c.fixEvidence = evidence;
    this.ledger?.append("BUG_FIXED", { id, by, evidence });
    return { id, fixed: true };
  }
  reverify(id, arg = {}) { containData(id); containData(typeof arg!=='undefined'?arg:typeof seeds!=='undefined'?seeds:null); let { by, ok, evidence = "" } = arg || {}; // ok required, never default-true at settling gate
    const c = this.#get(id);
    const extra = extraArgKeys(arg, ["by","ok","evidence"]); if (extra.length) return { id, reverified: false, why: `unrecognized fields: ${extra.join(", ")} (structured-only)` };
    by = normalizeIdentity(by);
    if (!by || typeof ok !== "boolean")
      return { id, reverified: false, why: "verifier identity (by) + boolean ok required" };
    if (c.state !== "fixed") return { id, reverified: false, why: `cannot re-verify state=${c.state}` };
    if (by === c.fixedBy) return { id, reverified: false, why: "patcher cannot be sole verifier" };
    if (by === c.finder) return { id, reverified: false, why: "finder cannot re-verify own claim (finder != judge at final gate)" };
    if (!normalizeKey(evidence))
      return { id, reverified: false, why: ok
        ? "reverify ok:true needs non-empty evidence (repro now passes / test log) — bare boolean rejected"
        : "reopen (ok:false) needs non-empty evidence/reason — bug not silently reopened" };
    if (!ok) { c.state = "confirmed"; c.reopenedBy = by;
      this.ledger?.append("BUG_REOPENED", { id, by, evidence });
      return { id, reverified: false, why: "re-verify failed — bug reopened" }; }
    c.state = "reverified"; c.reverifiedBy = by; c.reverifyEvidence = evidence;
    this.ledger?.append("BUG_REVERIFIED", { id, by, evidence });
    return { id, reverified: true };
  }
  // Seeded controls: known-bad must be detected, known-good must be cleared.
  // Bar (Council): detect >= 4/5 bad, flag 0 good. Fail => hunt verdict UNKNOWN.
  runControls(seeds = [], source = "caller") { containData(seeds); containData(source);
    if (this.controlsRunning)
      return { badFound: 0, badTotal: 0, goodCleared: 0, goodTotal: 0, pass: false,
        source: "caller", rerunDenied: true,
        why: "controls already running — reentrant runControls refused, lock stands" };
    if (this.controls) return { ...this.controls, rerunDenied: true, why: "controls locked for this hunt — failed controls cannot be rerun into PASS; start a new hunt" };
    this.controlsRunning = true;
    try { return this.#runControls(seeds, source); }
    catch (e) { containThenable(e); // sparse/getter crash locks controls failed — no crash-and-retry into PASS
      this.controls = { badFound: 0, badTotal: 0, goodCleared: 0, goodTotal: 0, pass: false,
        source: source === BUILTIN_CONTROLS ? "builtin-executed" : "caller",
        detectError: `controls crashed: ${(() => { try { return String(e?.message ?? e); } catch { return "unprintable"; } })()}` };
      this.ledger?.append("CONTROLS", { ...this.controls });
      return { ...this.controls };
    } finally { this.controlsRunning = false; }
  }
  #runControls(seeds = [], source = "caller") {
    let badTotal = 0, badFound = 0, goodTotal = 0, goodFlagged = 0, detectError = null;
    const seenSeedIds = new Set(), seenSeedObjs = new Set(), seenDetect = new Set();
    if (Array.isArray(seeds) &&
        (Object.getOwnPropertyNames(seeds).some(k => k !== "length" && !/^\d+$/.test(k)) ||
         Object.getOwnPropertySymbols(seeds).length))
      detectError = detectError || "seeds container has unrecognized extra entries";
    const seedList = Array.isArray(seeds) && seeds.length <= 1000
      ? Array.from({ length: seeds.length }, (_, i) => seeds[i]) : [];
    if (Array.isArray(seeds) && seeds.length > 1000)
      detectError = detectError || "seeds length cap";
    for (const s of seedList) {
      if (s && typeof s === "object" && (Object.keys(s).length > 100 ||
          extraFields(s, ["id","kind","detect"]).length))
        detectError = detectError || "seed has unrecognized fields (structured-only)";
      // Same seed (object, id, or detect fn) counted repeatedly = fake controls.
      const sid = typeof s?.id === "string" && s.id.length <= 1000 ? normalizeKey(s.id) : null;
      if (!sid) detectError = detectError || "seed missing non-empty string id";
      else if (seenSeedIds.has(sid)) detectError = detectError || `duplicate seed id: ${s.id}`;
      else seenSeedIds.add(sid);
      if (s && typeof s === "object") {
        if (seenSeedObjs.has(s)) detectError = detectError || "same seed object reused";
        seenSeedObjs.add(s);
        if (typeof s.detect === "function") {
          if (seenDetect.has(s.detect)) detectError = detectError || "same detect() reused across seeds";
          seenDetect.add(s.detect);
        }
      }
      let flagged = false;
      try { const r = s && typeof s.detect === "function" ? s.detect() : null;
        containThenable(r);
        if (typeof r !== "boolean") detectError = detectError || "detect() must return boolean (async/truthy is not detection)";
        flagged = r === true; }
      catch (e) { containThenable(e); detectError = detectError || `detect threw: ${(() => { try { return String(e?.message ?? e) || "(empty)"; } catch { return "unprintable"; } })()}`; }
      if (!s || typeof s.detect !== "function") detectError = detectError || "seed missing detect()";
      if (s.kind === "bad") { badTotal++; if (flagged) badFound++; }
      else if (s.kind === "good") { goodTotal++; if (flagged) goodFlagged++; }
      else detectError = detectError || "seed kind must be bad|good";
    }
    const pass = !detectError && badTotal >= 5 && goodTotal >= 5 && badFound / badTotal >= 4 / 5 && goodFlagged === 0;
    // Source label persisted (return + funnel + ledger): caller-supplied
    // controls are never indistinguishable from builtin-executed ones.
    this.controls = { badFound, badTotal, goodCleared: goodTotal - goodFlagged, goodTotal, pass,
      source: source === BUILTIN_CONTROLS ? "builtin-executed" : "caller",
      order: (this.claims.size + this.duplicates) === 0 ? "baseline-first" : "after-claims",
      ...(detectError ? { detectError } : {}) };
    this.ledger?.append("CONTROLS", { ...this.controls });
    return { ...this.controls };
  }
  funnel() {
    const all = [...this.claims.values()];
    const confirmed = all.filter(c => ["confirmed", "fixed", "reverified"].includes(c.state));
    const f = {
      claimed: all.length + this.duplicates,
      deduped: this.duplicates,
      reproduced: all.filter(c => c.reproducedBy).length,
      confirmed: confirmed.length,
      fixed: all.filter(c => ["fixed", "reverified"].includes(c.state)).length,
      reverified: all.filter(c => c.state === "reverified").length,
      real: confirmed.filter(c => c.klass === "REAL").length,
      edge: confirmed.filter(c => c.klass === "EDGE").length,
      hypotheses: all.filter(c => c.klass === "THEORETICAL" && c.state !== "refuted").length,
      refuted: all.filter(c => c.state === "refuted").length,
      openReal: confirmed.filter(c => c.klass === "REAL" && c.state !== "reverified").length,
      openEdge: confirmed.filter(c => c.klass === "EDGE" && c.state !== "reverified").length,
      controls: this.controls ? { ...this.controls } : null,
    };
    // Reconcile: every claimed item is accounted for, no silent drops.
    f.reconciles = f.claimed === f.deduped + f.confirmed + f.hypotheses + f.refuted;
    f.headline = `${f.real} REAL + ${f.edge} EDGE + ${f.hypotheses} hypotheses`;
    f.verdict = (!f.reconciles || !this.controls?.pass || f.claimed === 0) ? "UNKNOWN"
      : (f.real + f.edge === 0 ? "WARN" : "PASS");
    if (f.claimed === 0) f.why = "zero findings claimed — no hunt evidence, verdict UNKNOWN (never PASS on empty)";
    else if (!this.controls) f.why = "controls not run — hunt verdict UNKNOWN until seeded controls pass";
    else if (!this.controls.pass) f.why = "controls failed — whole hunt verdict UNKNOWN, count discarded";
    else if (f.real + f.edge === 0) f.why = "controls pass but zero confirmed — WARN, never PASS beside 0 REAL + 0 EDGE";
    f.open = f.openReal + f.openEdge;
    f.settled = f.verdict === "PASS" && f.open === 0 && f.hypotheses === 0; // never settled beside UNKNOWN/WARN/empty
    if (f.verdict === "PASS") f.why = f.settled
      ? `hunt valid + settled: controls pass (source:${f.controls.source}, ${f.controls.order}), every confirmed bug reverified, no hypotheses open`
      : `hunt valid (controls pass source:${f.controls.source} ${f.controls.order}, funnel reconciles) but NOT settled: ${f.open} open confirmed + ${f.hypotheses} hypotheses — PASS judges the hunt, not that bugs are fixed`;
    return f;
  }
  #get(id) { const k = normalizeKey(id);
    const c = [...this.claims.values()].find(x => normalizeKey(x.id) === k);
    if (!c) throw new Error(`unknown claim: ${id}`); return c; }
}
