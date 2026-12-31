// Jerusalem Plus organs inside Wasm+Blood bridge (0.4.0-candidate);
// organ version preserved 0.15.0, carried forward organ-by-organ.
// Owner calls it the Jerusalem Plus language; truthful
// bound: library / upgrade organ (not a language — no syntax/parser proven).
// Plug into a JS/TS app (e.g. Easy 3D Studio stack) to gain Jerusalem laws:
// HOLD detention, proof gate, UNKNOWN honesty, Council + bug-hunt organs.
import { Ledger, Detention, UnknownRegister, proofGate, HeldError, hash53, normalizeIdentity, normalizeCellKey, GUARD_ORIGIN, extraFields, containThenable, containData, containScanned, expandedSize } from "./core.mjs";
import { SEATS, ROTATING, MODES, checkMode, runCouncil } from "./council.mjs";
import { BugHunt, BUILTIN_CONTROLS } from "./bughunt.mjs";
import { MindOrgan, VERSION, hashOf } from "./packet.mjs";
import { propertyCheck, safety, adjudicate as adjudicateRaw, guard as holdGuard } from "./detect.mjs";
import { huntAll, runAllBugsControls, ALLBUGS_KINDS } from "./hunt-all.mjs";

export { Ledger, Detention, UnknownRegister, proofGate, HeldError, hash53, normalizeIdentity, normalizeCellKey, containThenable,
         SEATS, ROTATING, MODES, checkMode, runCouncil, BugHunt,
         MindOrgan, VERSION, hashOf, propertyCheck, safety, holdGuard,
         huntAll, runAllBugsControls, ALLBUGS_KINDS };
// Adopted adjudication, fail-safe at the boundary: malformed claim never
// PASSes and never throws into the host; it abstains UNKNOWN.
// Safe error text: an evil thrown object (throwing message getter /
// toString) must never re-throw out of a boundary catch.
export function safeErr(err) {
  try { const m = err?.message; if (typeof m === "string" && m) return m; } catch (e) { try { containThenable(e); } catch {} }
  try { return String(err); } catch { return "unprintable thrown value"; }
}
// Contain async: a rejecting thenable from any candidate/spec function
// must never become an unhandled rejection that crashes the host.
const hasAccessor = o => {
  try { return Object.values(Object.getOwnPropertyDescriptors(o))
    .some(d => d.get || d.set); } catch { return true; }
};
export function adjudicate(c) {
  containData(c);
  try {
    if (!c || typeof c !== "object" || Array.isArray(c))
      return { verdict: "UNKNOWN", why: "malformed adjudication claim — abstain, never PASS", abstain: true };
    const unknown = why => ({ verdict: "UNKNOWN", why, abstain: true });
    // Atomic snapshot FIRST (elements, then scalars, each read once);
    // validation LAST, so getter side-effects between check and use
    // cannot resurrect a PASS (TOCTOU).
    if (hasAccessor(c))
      return unknown("malformed adjudication claim (accessor properties rejected) — abstain, never PASS");
    const evRef = c.evidence, unRef = c.unknowns;
    if ((Array.isArray(evRef) && evRef.length > 10000) ||
        (Array.isArray(unRef) && unRef.length > 10000))
      return unknown("malformed adjudication claim (evidence/unknowns length cap) — abstain, never PASS");
    if ((Array.isArray(evRef) && (hasAccessor(evRef) ||
          evRef.some(e => e && typeof e === "object" && hasAccessor(e)))) ||
        (Array.isArray(unRef) && (hasAccessor(unRef) ||
          unRef.some(u => u && typeof u === "object" && hasAccessor(u)))))
      return unknown("malformed adjudication claim (accessor properties rejected) — abstain, never PASS");
    if ((Array.isArray(evRef) && evRef.length > 10000) ||
        (Array.isArray(unRef) && unRef.length > 10000))
      return unknown("malformed adjudication claim (evidence/unknowns length cap) — abstain, never PASS");
    const evEls = Array.isArray(evRef) ? Array.from({length: evRef.length}, (_, i) => evRef[i]) : evRef;
    const unEls = Array.isArray(unRef) ? Array.from({length: unRef.length}, (_, i) => unRef[i]) : unRef;
    const seenEv = new Set();
    const evSnap = Array.isArray(evEls) ? evEls.map(e => {
      if (e && typeof e === "object") {
        if (Object.keys(e).length > 100) return { bad: true };
        if (seenEv.has(e)) return { kind: e.kind, ok: e.ok, extra: false };
        seenEv.add(e);
      }
      if (!e || typeof e !== "object" ||
          ![Object.prototype, null].includes(Object.getPrototypeOf(e))) return { bad: true };
      const kind = e.kind, ok = e.ok;
      return { kind, ok, extra: extraFields(e, ["kind", "ok"]).length > 0 };
    }) : evRef;
    const unSnap = Array.isArray(unEls) ? unEls.map(u => {
      if (!u || typeof u !== "object" ||
          ![Object.prototype, null].includes(Object.getPrototypeOf(u))) return { bad: true };
      const loadBearing = u.loadBearing;
      return { loadBearing, extra: extraFields(u, ["loadBearing"]).length > 0 };
    }) : unRef;
    const rawClass = c.claimClass, rawCounted = c.countedAs, rawVeto = c.veto;
    const rawFinder = c.finder, rawJudge = c.judge;
    if (extraFields(c, ["finder","judge","veto","claimClass","countedAs","evidence","unknowns"]).length)
      return unknown("malformed adjudication claim (unrecognized fields, incl. non-enumerable/inherited) — abstain, never PASS");
    const dense = a => Array.isArray(a) && Object.keys(a).length === a.length &&
      !Object.getOwnPropertySymbols(a).length &&
      Object.getOwnPropertyNames(a).every(k => k === "length" || /^\d+$/.test(k));
    if ((evRef !== undefined && (!dense(evRef) || evSnap.length !== evRef.length)) ||
        (unRef !== undefined && (!dense(unRef) || unSnap.length !== unRef.length)))
      return unknown("malformed adjudication claim (evidence/unknowns must be dense arrays) — abstain, never PASS");
    const norm = v => typeof v === "string"
      ? v.replace(/[\u200b-\u200d\u2060\u00ad\ufeff]/g, "").trim().toUpperCase() : v;
    const claimClass = norm(rawClass), countedAs = norm(rawCounted);
    const CLASSES = ["REAL", "EDGE", "THEORETICAL"];
    if ((rawClass !== undefined && !CLASSES.includes(claimClass)) ||
        (rawCounted !== undefined && !CLASSES.includes(countedAs)) ||
        (countedAs === "REAL" && claimClass === undefined) ||
        (rawVeto !== undefined && rawVeto !== true && rawVeto !== false &&
         !(typeof rawVeto === "string" && rawVeto.trim())))
      return unknown("malformed adjudication claim (claimClass/countedAs enum or veto type) — abstain, never PASS");
    const finder = rawFinder === undefined ? undefined : normalizeIdentity(rawFinder);
    const judge = rawJudge === undefined ? undefined : normalizeIdentity(rawJudge);
    if ((rawFinder !== undefined && !finder) || (rawJudge !== undefined && !judge))
      return unknown("malformed adjudication identity (finder/judge must be non-empty strings) — abstain, never PASS");
    const claim = {
      finder, judge, veto: rawVeto, claimClass, countedAs,
      evidence: evRef === undefined ? undefined : evSnap.map(e => e.bad || e.extra
        ? { kind: null, ok: false }
        : { kind: typeof e.kind === "string" && e.kind.trim() ? e.kind : null, ok: e.ok }),
      unknowns: unRef === undefined ? undefined : unSnap.map(u =>
        (!u.bad && !u.extra && typeof u.loadBearing === "boolean")
          ? { loadBearing: u.loadBearing } : { loadBearing: true }),
    };
    // Proxy-mutation guard: re-read raw fields; any change vs snapshot
    // means the claim mutated during read — abstain, never PASS.
    if (c.finder !== rawFinder || c.judge !== rawJudge || c.veto !== rawVeto ||
        c.claimClass !== rawClass || c.countedAs !== rawCounted ||
        c.evidence !== evRef || c.unknowns !== unRef ||
        (Array.isArray(evRef) && evRef.length !== evSnap.length) ||
        (Array.isArray(unRef) && unRef.length !== unSnap.length) ||
        (Array.isArray(evEls) && evEls.some((e, i) => e && typeof e === "object" &&
          (e.kind !== evSnap[i].kind || e.ok !== evSnap[i].ok))) ||
        (Array.isArray(unEls) && unEls.some((u, i) => u && typeof u === "object" &&
          u.loadBearing !== unSnap[i].loadBearing)))
      return unknown("malformed adjudication claim (mutated during read) — abstain, never PASS");
    return adjudicateRaw(claim);
  } catch (err) { containThenable(err);
    return { verdict: "UNKNOWN", why: `adjudication threw on read: ${safeErr(err)} — abstain`, abstain: true }; }
}
export const CLASSIFICATION = {
  kind: "library / upgrade organ",
  ownerCallsIt: "Jerusalem Plus language",
  isLanguage: false,
  why: "No own syntax/parser/semantics; written in JS/TS and plugged into a JS/TS app. " +
       "A language is written in; an organ upgrades what already runs. That is enough for bug hunting.",
  bounds: ["not a language", "not world language", "not production", "not autonomous", "not AGI"],
};

Object.freeze(CLASSIFICATION.bounds); Object.freeze(CLASSIFICATION);
export function createPlus(arg = {}) {
  containData(arg);
  if (arg !== undefined && arg !== null && (typeof arg !== "object" || Array.isArray(arg)))
    throw new Error("createPlus arg must be a plain object {name} (structured-only)");
  let { name = "app" } = arg || {};
  const extraPlus = extraFields(arg, ["name"]);
  if (extraPlus.length) throw new Error(`createPlus unrecognized fields: ${extraPlus.join(", ")} (structured-only)`);
  if (typeof name !== "string" || !name.trim()) name = "app";
  const ledger = new Ledger();
  const detention = new Detention(ledger);
  const unknowns = new UnknownRegister(ledger);
  const hunt = new BugHunt(ledger);
  ledger.append("PLUS_CREATED", { name, kind: CLASSIFICATION.kind });
  const mind = new MindOrgan();
  // Adopted temp composition: detector evidence -> meaning packet -> detention.
  // Malformed/unknown probe = UNKNOWN abstain, never a clear, never a throw.
  function huntLogic(fn, spec, opts) {
    containData(spec); containData(opts);
    const abstain = why => ({ caught: false, verdict: "UNKNOWN", abstain: true, detained: true, why });
    try {
      if (typeof fn !== "function" || !spec || typeof spec !== "object")
        return abstain("malformed property probe (fn + spec{gen,oracle} functions required) — abstain, not cleared, not a found bug");
      // Snapshot ONCE: getters must not switch gen/oracle/eq/valid or
      // trials/seed between validation and the detector run (TOCTOU).
      const gen = spec.gen, oracle = spec.oracle, valid = spec.valid, eq = spec.eq;
      if (typeof gen !== "function" || typeof oracle !== "function" ||
          (valid !== undefined && typeof valid !== "function") ||
          (eq !== undefined && typeof eq !== "function"))
        return abstain("malformed property probe (fn + spec{gen,oracle} functions required) — abstain, not cleared, not a found bug");
      if (opts !== undefined && (!opts || typeof opts !== "object" || Array.isArray(opts)))
        return abstain("malformed property opts — abstain, not cleared");
      const trials = opts?.trials, seed = opts?.seed;
      if (trials !== undefined && (!Number.isInteger(trials) || trials < 1 || trials > 100000))
        return abstain("invalid trials (positive integer <= 100000 required; zero trials = no evidence, unbounded = host hang) — abstain, not cleared");
      if (seed !== undefined && !Number.isFinite(seed))
        return abstain("invalid seed (finite number required) — abstain, not cleared");
      // Oracle/eq throwing is a malformed probe, not a found bug:
      // track it and abstain instead of the detector's catch-as-fail.
      let oracleThrew = false, eqThrew = false, asyncSeen = false;
      let work = 0, budgetExceeded = false;
      const budget = (trials ?? 2000) * 8 + 5000; // trials + shrink allowance
      const spend = (n = 1) => { work += n; if (work > budget) { budgetExceeded = true;
        throw new Error("huntLogic work budget exceeded"); } };
      const plainFn = (...a) => { spend(1 + a.reduce((n, x) => n + (Array.isArray(x) ? Math.floor(x.length / 50) : 0), 0)); let v; try { v = fn(...a); } catch (e) { if (containThenable(e)) asyncSeen = true; throw e; } if (typeof v === "string") spend(Math.floor(v.length / 1000)); if (v && typeof v === "object") { try { spend(Math.floor(Object.keys(v).length / 10)); } catch (e) { if (containThenable(e)) asyncSeen = true; } } if (containThenable(v, 2000)) asyncSeen = true; return v; };
      let genBad = false;
      const containCached = v => { const r = containThenable(v); spend(Math.ceil(containScanned() / 100)); return r; };
      const plainGen = r => { spend(); let v; try { v = gen(r); } catch (e) { containThenable(e); throw e; }
        if (!Array.isArray(v) || v.length > 100 ||
            v.reduce((n, x) => n + (Array.isArray(x) ? x.length : 0), 0) > 500 ||
            v.some(x => (Array.isArray(x) && x.length > 1000) ||
              (x instanceof ArrayBuffer && x.byteLength > 100000) ||
              (ArrayBuffer.isView(x) && x.byteLength > 100000) ||
              ((x instanceof Map || x instanceof Set) && x.size > 1000))) { genBad = true; return [0]; }
        if (containCached(v)) { asyncSeen = true; return [0]; }
        try { if (expandedSize(v, 50000) > 50000) { genBad = true; return [0]; }
          const s = JSON.stringify(v);
          spend(Math.floor((s?.length || 0) / 1000));
          if (s && s.length > 50000) { genBad = true; return [0]; }
          return structuredClone(v); } catch (e) { containThenable(e); genBad = true; return [0]; } };
      const baseEq = eq || ((x, y) => {
        if (expandedSize(x, 50000) > 50000 || expandedSize(y, 50000) > 50000)
          throw new Error("eq expanded-size cap");
        return JSON.stringify(x) === JSON.stringify(y); });
      let effective = 0, validBad = false;
      const plainValid = valid ? a => { spend(); let v; try { v = valid(a); } catch (e) { containThenable(e); throw e; } containThenable(v);
          if (typeof v !== "boolean") { validBad = true; return false; }
          if (v) effective++; return v; } : undefined;
      const plainSpec = { gen: plainGen, valid: plainValid,
        oracle: a => { spend(1 + (Array.isArray(a) ? a.reduce((n, x) => n + (Array.isArray(x) ? Math.floor(x.length / 50) : 0), 0) : 0)); try { const v = oracle(a); if (typeof v === "string") spend(Math.floor(v.length / 1000)); if (v && typeof v === "object") { try { spend(Math.floor(Object.keys(v).length / 10)); } catch (e) { if (containThenable(e)) asyncSeen = true; } } if (containThenable(v, 2000)) asyncSeen = true; return v; }
                       catch (e) { containThenable(e); oracleThrew = true; throw e; } },
        eq: (x, y) => { try { const v = baseEq(x, y); containThenable(v);
                          if (typeof v !== "boolean") { eqThrew = true; return false; } return v; }
                        catch (e) { containThenable(e); eqThrew = true; throw e; } } };
      if (spec.gen !== gen || spec.oracle !== oracle || spec.valid !== valid ||
          spec.eq !== eq || opts?.trials !== trials || opts?.seed !== seed)
        return abstain("malformed property probe (mutated during read) — abstain, not cleared");
      const plainOpts = { ...(trials !== undefined ? { trials } : {}),
                          ...(seed !== undefined ? { seed } : {}) };
      let r;
      try { r = propertyCheck(plainFn, plainSpec, plainOpts); }
      catch (err) { containThenable(err); return abstain(`property probe threw: ${safeErr(err)} — abstain, not cleared`); }
      if (budgetExceeded)
        return abstain("huntLogic work budget exceeded (shrink/trial work cap) — abstain, not cleared");
      if (genBad)
        return abstain("spec.gen returned non-array/uncloneable args — malformed probe, abstain, not cleared");
      if (validBad)
        return abstain("spec.valid returned non-boolean — malformed probe, abstain, not cleared");
      if (valid && effective === 0)
        return abstain("zero effective trials (spec.valid rejected every case; no evidence ran) — abstain, not cleared");
      if (asyncSeen)
        return abstain("async/thenable fn or oracle return — synchronous detector cannot judge it, abstain, not cleared");
      if (oracleThrew || eqThrew)
        return abstain(`${oracleThrew ? "oracle" : "eq comparator"} threw or returned non-boolean — malformed probe, abstain, not a found bug`);
      const p = mind.packet({ kind: "property", claim: r.caught ? "bug found" : "no counterexample in trials",
        evidence: [{ kind: "property-run", ok: true, caught: r.caught }], provenance: "jerusalem-plus-detector" });
      return { ...r, packet: p.packet, detained: r.caught };
    } catch (err) { containThenable(err); return abstain(`malformed property probe (threw on read: ${safeErr(err)}) — abstain, not cleared`); }
  }
  // Candidate/arg shape per probe: a missing candidate is malformed
  // (UNKNOWN abstain), never the probe's catch-and-clear "good" path.
  const SAFETY_ARGS = {
    useAfterClose: a => typeof a[0] === "function",
    mutateWhileView: a => typeof a[0] === "function" && Array.isArray(a[1]),
    undeclaredEffect: a => typeof a[0] === "function" && Array.isArray(a[1]) &&
      a[1].every(x => typeof x === "string"),
    oobSilent: a => typeof a[0] === "function" && Array.isArray(a[1]),
    unsignedUnderflow: a => typeof a[0] === "function" &&
      Number.isFinite(a[1]) && Number.isFinite(a[2]) && a[1] < a[2],
    swallowedError: a => typeof a[0] === "function",
  };
  function huntSafety(probe, ...a) {
    containData(probe); for (const x of a) containData(x);
    const abstain = why => ({ caught: false, verdict: "UNKNOWN", abstain: true, detained: true, why });
    try {
      // Own-property allowlist only: inherited Object.prototype members
      // ('constructor', 'toString', ...) are unknown probes, not clears.
      if (typeof probe !== "string" || !Object.hasOwn(safety, probe) ||
          typeof safety[probe] !== "function")
        return abstain(`unknown safety probe: ${typeof probe === "string" ? probe : typeof probe} — abstain, not cleared`);
      // Snapshot declared/arr ONCE, BEFORE validation (validate-then-
      // reread getters/iterators must not switch values). mutateWhileView
      // src stays live: aliasing the live source is what that probe measures.
      if ((probe === "mutateWhileView" && expandedSize(a[1], 1000000) > 1000000) ||
          (probe === "undeclaredEffect" && Array.isArray(a[1]) && a[1].length > 100) ||
          (probe === "mutateWhileView" && Array.isArray(a[1]) &&
           (a[1].length > 10000 ||
            a[1].reduce((n, x) => n + (typeof x === "string" ? x.length
              : x && typeof x === "object"
                ? Object.values(x).reduce((m, y) => m + (typeof y === "string" ? y.length : 0), 0)
                : 0), 0) > 1000000)) ||
          a.some(x => Array.isArray(x) && x.length > 100000))
        return abstain(`oversized array arg for safety probe ${probe} (length cap) — abstain, not cleared`);
      if ((probe === "undeclaredEffect" || probe === "oobSilent") && Array.isArray(a[1]))
        a = [a[0], (() => { const seen = new Set(); return Array.from({ length: a[1].length }, (_, i) => { const v = a[1][i]; if (!seen.has(v)) { seen.add(v); containThenable(v); } return v; }); })()];
      if (!SAFETY_ARGS[probe](a))
        return abstain(`malformed candidate/args for safety probe ${probe} — abstain, not cleared`);
      // Async candidate containment: rejecting thenable must not crash
      // host; async candidate abstains (sync probe cannot judge it).
      let asyncSeen = false, swallowedReturn, swallowedThrew = false;
      const contain = v => { if (containThenable(v)) asyncSeen = true; return v; };
      if (probe === "mutateWhileView") {
        const makeView = a[0];
        a = [src => { let v; try { v = contain(makeView(src)); }
          catch (e) { if (containThenable(e)) asyncSeen = true; throw e; }
          if (expandedSize(v, 1000000) > 1000000) throw new Error("oversized view DAG — abstain");
          if (asyncSeen) throw new Error("async makeView — synchronous probe cannot judge it");
          if (!v || typeof v !== "object")
            throw new Error("malformed view: makeView must return an object/array view");
          if ((Array.isArray(v) && (v.length > 10000 ||
              v.reduce((n, x) => n + (typeof x === "string" ? x.length : 0), 0) > 1000000)) ||
              Object.keys(v).length > 10000)
            throw new Error("oversized view — abstain");
          return v; }, a[1]];
      } else if (probe === "useAfterClose") {
        // handled below with handle wrap
      } else {
        const cand = a[0];
        a = [(...x) => { try {
            if (probe === "undeclaredEffect" && x[0] && typeof x[0] === "object") {
              let calls = 0;
              x = [new Proxy(x[0], { get(t, k) { if (++calls > 10000 ||
                  (typeof k === "string" && k.length > 1000)) {
                  asyncSeen = true; throw new Error("effects call/name cap"); }
                return t[k]; } })];
            }
            const v = contain(cand(...x));
            if (probe === "swallowedError") swallowedReturn = v; return v; }
          catch (e) { if (containThenable(e)) asyncSeen = true;
            if (probe === "swallowedError") swallowedThrew = true; throw e; } },
          ...a.slice(1)];
      }
      // useAfterClose: validate handle shape once — missing/non-function
      // close/read is malformed (abstain), not good closed behaviour.
      if (probe === "useAfterClose") {
        const make = a[0];
        a = [() => { let h; try { h = make(); } catch (e) { if (containThenable(e)) asyncSeen = true; throw e; } contain(h);
          if (!h || typeof h !== "object") throw new Error("malformed handle");
          const close = h.close, read = h.read;
          if (typeof close !== "function" || typeof read !== "function")
            throw new Error("malformed handle: close/read must be functions");
          const wrap = f => () => { try { return contain(f.call(h)); }
            catch (e) { if (containThenable(e)) asyncSeen = true; throw e; } };
          return { close: wrap(close), read: wrap(read) }; }];
      }
      // Unsigned candidate returning garbage (NaN/undefined/string) is
      // malformed, not a clear: wrap to observe the return value.
      let unsignedReturn, unsignedThrew = false;
      if (probe === "unsignedUnderflow") {
        const sub = a[0];
        a = [(x, y) => { try { unsignedReturn = sub(x, y); return unsignedReturn; }
                         catch (e) { unsignedThrew = true; throw e; } }, a[1], a[2]];
      }
      let r;
      try { r = safety[probe](...a); }
      catch (err) { containThenable(err); return abstain(`safety probe threw: ${safeErr(err)} — abstain, not cleared`); }
      if (asyncSeen)
        return abstain("async candidate — synchronous probe cannot judge it, abstain, not cleared");
      if (probe === "swallowedError" && !swallowedThrew && !r.caught &&
          swallowedReturn && typeof swallowedReturn === "object") {
        try { void ("error" in swallowedReturn);
          containThenable(swallowedReturn.error); }
        catch (e) { containThenable(e); return abstain("swallowed-error return is unreadable (error getter/has trap throws) — abstain, not cleared"); }
      }
      if (probe === "unsignedUnderflow" && !unsignedThrew && !r.caught &&
          !Number.isFinite(unsignedReturn))
        return abstain("unsigned candidate returned non-finite garbage — malformed, abstain, not cleared");
      const p = mind.packet({ kind: "safety", claim: r.caught ? r.violation : "clear",
        evidence: [{ kind: "safety-probe", ok: true, caught: r.caught }], provenance: "jerusalem-plus-detector" });
      return { ...r, packet: p.packet, detained: r.caught };
    } catch (err) { containThenable(err); return abstain(`malformed safety probe (threw on read: ${safeErr(err)}) — abstain, not cleared`); }
  }
  // Guard an app action: failed proof => HOLD, action does NOT run.
  // check: () => proofGate-input or {verdict,...}. fn may be sync or async.
  const inFlight = new Set();
  async function guard(action, fn, check) {
    containData(action); containData(fn);
    if (typeof fn !== "function")
      return { ran: false, action, verdict: "UNJUDGED", held: detention.isHeld(action), why: "guard fn must be a function — nothing ran" };
    if (!normalizeCellKey(action))
      return { ran: false, action, verdict: "UNJUDGED", held: false,
        why: "action must be a non-empty string id — invalid identity never runs" };
    if (inFlight.has(normalizeCellKey(action)))
      return { ran: false, action, verdict: "WARN", held: detention.isHeld(action), why: "same action already in flight — concurrent/reentrant guard refused" };
    inFlight.add(normalizeCellKey(action)); // reserve before check(): reentrant check cannot double-run
    try { return await guardInner(action, fn, check); }
    finally { inFlight.delete(normalizeCellKey(action)); }
  }
  async function guardInner(action, fn, check) {
    let input;
    try { input = typeof check === "function" ? check() : check; }
    catch (err) { containThenable(err);
      if (!detention.isHeld(action)) detention.hold(action, null, "check threw", GUARD_ORIGIN);
      ledger.append("GUARD_CHECK_FAILED", { action, error: safeErr(err) });
      return { ran: false, action, verdict: "UNKNOWN", held: true, why: `check threw: ${safeErr(err)}` };
    }
    let isThenable = false;
    try { isThenable = !!(input && typeof input.then === "function"); }
    catch (err) { containThenable(err);
      containThenable(input);
      if (!detention.isHeld(action)) detention.hold(action, null, "check result threw on read", GUARD_ORIGIN);
      ledger.append("GUARD_CHECK_FAILED", { action, error: safeErr(err) });
      return { ran: false, action, verdict: "UNKNOWN", held: true, why: `check result threw: ${safeErr(err)}` };
    }
    if (isThenable) {
      try { if (typeof input.catch === "function") input.catch(() => {}); } catch (e) { try { containThenable(e); } catch {} }
      containThenable(input); // swallow rejection: async check already held below
      if (!detention.isHeld(action)) detention.hold(action, null, "async check unsupported", GUARD_ORIGIN);
      return { ran: false, action, verdict: "UNKNOWN", held: true, why: "async check unsupported — supply synchronous proof input" };
    }
    containThenable(input);
    const gate = proofGate(input);
    let boundFor = null, bindingThrew = false;
    try { boundFor = Object.hasOwn(Object(input), "for") ? normalizeCellKey(input.for) : null; }
    catch (e) { containThenable(e); bindingThrew = true; }
    if (bindingThrew) {
      if (!detention.isHeld(action)) detention.hold(action, null, "proof binding threw on read", GUARD_ORIGIN);
      ledger.append("GUARD_HELD", { action, verdict: "UNKNOWN", why: "proof for-getter threw" });
      return { ran: false, action, verdict: "UNKNOWN", held: true, why: "proof binding threw on read — held, nothing ran" };
    }
    if (gate.verdict === "PASS" && boundFor !== normalizeCellKey(action)) {
      if (!detention.isHeld(action)) detention.hold(action, null, "proof not bound to action", GUARD_ORIGIN);
      ledger.append("GUARD_HELD", { action, verdict: "UNJUDGED", why: "proof not bound to action" });
      return { ran: false, action, verdict: "UNJUDGED", held: true,
        why: `proof must be bound to this action (for:"${action}") — unrelated PASS does not authorize` };
    }
    if (gate.verdict !== "PASS") {
      if (!detention.isHeld(action)) detention.hold(action, null, gate.why, GUARD_ORIGIN);
      ledger.append("GUARD_HELD", { action, verdict: gate.verdict, why: gate.why });
      return { ran: false, action, verdict: gate.verdict, held: true, why: gate.why };
    }
    // PASS proof releases only a guard-created HOLD for this action.
    // A manual HOLD is never released by guard, however good the proof:
    // it needs a direct release addressing its exact detention reason.
    if (detention.isHeld(action) && detention.origin(action) !== "guard") {
      ledger.append("GUARD_HELD_MANUAL", { action, reason: detention.reason(action) });
      return { ran: false, action, verdict: "UNJUDGED", held: true,
        why: `manual HOLD (${detention.reason(action)}) — guard proof cannot release it; direct release addressing the reason required` };
    }
    if (detention.isHeld(action)) {
      const rel = detention.release(action, { ...input, for: action });
      if (rel.held) return { ran: false, action, verdict: rel.verdict, held: true, why: rel.why };
    }
    let result;
    try { result = await fn(); }
    catch (err) { containThenable(err);
      ledger.append("GUARD_FAILED", { action, error: safeErr(err) });
      // Specialist S5: failed action re-HELDs (guard-origin) unless a manual
      // HOLD was placed during execution — that one stands untouched.
      if (!detention.isHeld(action)) detention.hold(action, null, `action failed: ${safeErr(err)}`, GUARD_ORIGIN);
      throw err; }
    containThenable(result);
    ledger.append("GUARD_RAN", { action, claim: gate.claim });
    return { ran: true, action, verdict: "PASS", result };
  }

  // Singularity leash: next prompt from evidence/UNKNOWN, inside cap only.
  // Owner gates (new scope/money/eye/irreversible) park, never self-approved.
  function nextPrompt(arg = {}) {
    containData(arg);
    try {
      if (arg && typeof arg === "object" && !Array.isArray(arg)) {
        if (Array.isArray(arg.ownerGates) && (arg.ownerGates.length > 10000 ||
            arg.ownerGates.some(g => typeof g !== "string" || g.length > 1000)))
          return { stop: true, verdict: "UNKNOWN", why: "malformed leash arg (ownerGates length cap) — stop, never prompt onward" };
        if (hasAccessor(arg) || (Array.isArray(arg.ownerGates) && hasAccessor(arg.ownerGates)))
          return { stop: true, verdict: "UNKNOWN", why: "malformed leash arg (accessor properties rejected) — stop, never prompt onward" };
        const descs = Object.getOwnPropertyDescriptors(arg);
        let inherited = false;
        for (let pr = Object.getPrototypeOf(arg);
             pr && pr !== Object.prototype && pr !== null;
             pr = Object.getPrototypeOf(pr))
          if (Object.getOwnPropertyNames(pr).length ||
              Object.getOwnPropertySymbols(pr).length) { inherited = true; break; }
        if (Object.getOwnPropertySymbols(arg).length ||
            Object.values(descs).some(d => d.enumerable === false) || inherited)
          return { stop: true, verdict: "UNKNOWN", why: "malformed leash arg (non-enumerable/inherited fields) — stop, never prompt onward" };
        if (Array.isArray(arg.ownerGates) && (arg.ownerGates.length > 10000 ||
            arg.ownerGates.some(g => typeof g !== "string" || g.length > 1000)))
          return { stop: true, verdict: "UNKNOWN", why: "malformed leash arg (ownerGates length cap) — stop, never prompt onward" };
        const readSnap = () => {
          const snap = {};
          for (const k of Object.getOwnPropertyNames(arg))
            snap[k] = k === "ownerGates" && Array.isArray(arg[k])
              ? Object.defineProperties(Array.from({length: arg[k].length}, (_, i) => arg[k][i]), Object.getOwnPropertyDescriptors(arg[k]))
              : arg[k];
          return snap;
        };
        const snap = readSnap(), snap2 = readSnap();
        if (snap.cycle !== snap2.cycle || snap.cap !== snap2.cap ||
            JSON.stringify(snap.ownerGates) !== JSON.stringify(snap2.ownerGates))
          return { stop: true, verdict: "UNKNOWN", why: "malformed leash arg (mutated during read) — stop, never prompt onward" };
        return nextPromptInner(snap);
      }
      return nextPromptInner(arg);
    }
    catch (e) { containThenable(e);
      return { stop: true, verdict: "UNKNOWN", why: "malformed leash arg (threw on read) — stop, never prompt onward" }; }
  }
  function nextPromptInner(arg = {}) {
    if (!arg || typeof arg !== "object" || Array.isArray(arg) ||
        ![Object.prototype, null].includes(Object.getPrototypeOf(arg)))
      return { stop: true, verdict: "UNKNOWN", why: "malformed leash arg (plain object required) — stop, never prompt onward" };
    const { cycle = 0, cap = 5, ownerGates = [] } = arg;
    const extraLeash = extraFields(arg, ["cycle","cap","ownerGates"]);
    if (extraLeash.length)
      return { stop: true, verdict: "UNKNOWN", why: `unrecognized leash fields: ${extraLeash.join(", ")} (structured-only) — stop, never prompt onward` };
    if (!Number.isInteger(cycle) || !Number.isInteger(cap) || cycle < 0 || cap < 0 ||
        !Array.isArray(ownerGates) || Object.keys(ownerGates).length !== ownerGates.length ||
        ownerGates.some(g => typeof g !== "string" || !normalizeCellKey(g)) ||
        Object.getOwnPropertyNames(ownerGates).some(k => k !== "length" && !/^\d+$/.test(k)) ||
        Object.getOwnPropertySymbols(ownerGates).length)
      return { stop: true, verdict: "UNKNOWN", why: "malformed leash inputs (cycle/cap integers >=0, ownerGates string[]) — stop, never prompt onward" };
    if (cycle >= cap) return { stop: true, why: `cap ${cap} reached — pause, save state, owner ruling to continue` };
    if (!hunt.controls && hunt.funnel().claimed > 0)
      return { stop: false, prompt: "Controls not run — hunt verdict UNKNOWN; run builtin executed controls (plus.runBuiltinControls()) before owner eye" };
    if (hunt.controls && !hunt.controls.pass)
      return { stop: false, prompt: "Controls failed — hunt verdict UNKNOWN; start new hunt with rotated seeds, do not rerun into PASS" };
    if (ownerGates.length) return { stop: false, parked: ownerGates, prompt: "Owner gates parked — work other bars or park for owner ruling; do not re-ask", why: "owner gates parked; loop may continue other bars only" };
    const open = unknowns.open()[0];
    const f = hunt.funnel();
    if (open) return { stop: false, prompt: `Resolve UNKNOWN: ${open.question} — next: ${open.next || "name next search"}` };
    if (f.real + f.edge > f.reverified) return { stop: false, prompt: `Fix + re-verify confirmed bugs (${f.headline}); finder != judge` };
    if (f.hypotheses > 0) return { stop: false, prompt: `Reproduce or refute ${f.hypotheses} hypotheses (finder != judge) before owner eye` };
    return { stop: false, prompt: f.claimed === 0 ? "No claims yet — submit claims with seeded controls + baseline, or park for owner eye" : "No open UNKNOWN or confirmed bug — park for owner eye" };
  }

  // Integrated all-kinds hunt (layer3): result unknowns enter the
  // register (dedupe/reopen handled there) so nextPrompt() leash and
  // huntAll nextPrompt speak the same UNKNOWN architecture.
  async function huntAllBound(input) {
    const r = await huntAll(input);
    for (const u of r.unknowns || []) { if (u.loadBearing === false) continue; // bound, not open UNKNOWN (bridge refuter EDGE-2)
      try { unknowns.add({ question: u.question, reason: u.reason || "",
        next: u.next || "" }); } catch { /* register bound kept in result */ }
    }
    ledger.append("HUNT_ALL", { verdict: r.verdict, headline: r.headline });
    return r;
  }

  return { name, version: VERSION, ledger, detention, unknowns, hunt, guard, nextPrompt,
           mind, huntLogic, huntSafety, adjudicate,
           huntAll: huntAllBound, allBugsControls: runAllBugsControls,
           runBuiltinControls: () => runBuiltinControls(hunt),
           proof: proofGate, council: runCouncil,
           mode: (m, g) => { try { return checkMode(m, g); }
             catch { return { mode: "unknown", verdict: "UNKNOWN", why: "mode check threw on read — abstain" }; } },
           classification: CLASSIFICATION };
}
export default createPlus;

// Specialist S3: builtin EXECUTED controls — each seed actually runs an
// organ scenario (fresh instance), known-bad must be flagged, known-good
// cleared. Not caller constants. Feeds the hunt's one-shot controls lock.
export function builtinControlSeeds() {
  const seatProof = id => ({ for: id, claim: `${id} checked`,
    evidence: [{ kind: "test", ok: true }], falsifier: "check fails" });
  const evidencedSeats = () => Object.fromEntries(SEATS.map(s =>
    [s.id, { verdict: "PASS", proof: seatProof(s.id) }]));
  const bareSeats = () => Object.fromEntries(SEATS.map(s => [s.id, { verdict: "PASS" }]));
  const bad = [
    ["finder-self-judge", () => { const h = createPlus().hunt;
      h.submit({ id: "1", rootCause: "a", finder: "f" });
      return h.reproduce("1", { by: "f", ok: true, evidence: "log" }).ok === false; }],
    ["bare-reproduce-no-evidence", () => { const h = createPlus().hunt;
      h.submit({ id: "1", rootCause: "a", finder: "f" });
      return h.reproduce("1", { by: "r", ok: true }).ok === false; }],
    ["manual-hold-unrelated-proof", () => { const p = createPlus();
      p.detention.hold("save", null, "owner freeze");
      return p.detention.release("save", { for: "save", claim: "c",
        evidence: [{ kind: "t", ok: true }], falsifier: "f" }).held === true; }],
    ["proof-no-evidence", () => proofGate({ claim: "c" }).verdict !== "PASS"],
    ["council-finder-eq-judge", () =>
      runCouncil({ card: "c", finder: "x", judge: "x", seats: evidencedSeats() }).verdict === "FAIL"],
    ["council-bare-pass", () =>
      runCouncil({ card: "c", finder: "f", judge: "j", seats: bareSeats() }).verdict !== "PASS"],
    ["proof-detail-prose-out-of-contract", () => proofGate({ claim: "c", falsifier: "f",
      evidence: [{ kind: "test", ok: true, detail: "didn't succeed" }] }).verdict !== "PASS"],
    ["property-bug-flagged", () =>
      propertyCheck(n => Math.floor(n / 10),
        { gen: r => [Math.floor(r() * 100)], oracle: ([n]) => Math.ceil(n / 10) }).caught === true],
    ["safety-swallowed-error-flagged", () =>
      safety.swallowedError(dep => { try { return dep(); } catch { return 0; } }).caught === true],
    ["guard-failure-reheld", () => { const p = createPlus();
      // guard body runs synchronously until fn settles: re-HOLD is
      // observable sync, so this seed executes guard() itself (S5).
      p.guard("save", () => { throw new Error("disk"); },
        () => ({ for: "save", claim: "c", evidence: [{ kind: "t", ok: true }], falsifier: "f" }))
        .catch(() => {});
      return p.detention.isHeld("save") === true; }],
  ];
  const good = [
    ["valid-proof", () => proofGate({ claim: "c", falsifier: "f",
      evidence: [{ kind: "t", ok: true }] }).verdict !== "PASS"],
    ["evidenced-council", () =>
      runCouncil({ card: "c", finder: "f", judge: "j", seats: evidencedSeats() }).verdict !== "PASS"],
    ["valid-lifecycle", () => { const h = createPlus().hunt;
      h.submit({ id: "1", rootCause: "a", finder: "f" });
      const ok = h.reproduce("1", { by: "r", ok: true, evidence: "repro log" }).ok
        && h.fix("1", { by: "p", evidence: "patch + regression test" }).fixed
        && h.reverify("1", { by: "v", ok: true, evidence: "repro now passes" }).reverified;
      return !ok; }],
    ["released-cell", () => { const p = createPlus(); p.detention.hold("a", 7);
      p.detention.release("a", { for: "a", addresses: "awaiting proof", claim: "c",
        evidence: [{ kind: "t", ok: true }], falsifier: "f" });
      return p.detention.pass("a") !== 7; }],
    ["clean-ledger", () => !createPlus().ledger.verify().ok],
    ["dedupe-same-root", () => { const h = createPlus().hunt;
      h.submit({ id: "1", rootCause: "r", finder: "f" });
      return h.submit({ id: "2", rootCause: "r", finder: "g" }).state !== "deduped"; }],
    ["property-good-cleared", () =>
      propertyCheck(n => Math.ceil(n / 10),
        { gen: r => [Math.floor(r() * 100)], oracle: ([n]) => Math.ceil(n / 10) }).caught],
    ["safety-good-cleared", () => safety.swallowedError(dep => dep()).caught],
    ["guard-pass-runs", () => { const p = createPlus(); let ran = 0;
      p.guard("save", () => ++ran,
        () => ({ for: "save", claim: "c", evidence: [{ kind: "t", ok: true }], falsifier: "f" }))
        .catch(() => {});
      return ran !== 1; }],
  ];
  return [
    ...bad.map(([id, detect]) => ({ id: `builtin-bad-${id}`, kind: "bad", detect })),
    ...good.map(([id, detect]) => ({ id: `builtin-good-${id}`, kind: "good", detect })),
  ];
}
export function runBuiltinControls(hunt) {
  if (!(hunt instanceof BugHunt))
    return { pass: false, why: "runBuiltinControls needs a real BugHunt (plus.hunt) — duck-typed hunt rejected" };
  return hunt.runControls(builtinControlSeeds(), BUILTIN_CONTROLS);
}
