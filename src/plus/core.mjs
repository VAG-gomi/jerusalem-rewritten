// Jerusalem Plus core laws: ledger, HOLD detention, proof gate, UNKNOWN.
// Zero dependencies, isomorphic (Node + browser). Hash chain is an
// integrity check, NOT a cryptography/security claim.

// Canonical identity/key: type-strict, NFKC, zero-width stripped,
// whitespace collapsed, case-folded. " Alice " == "alice" == fullwidth;
// non-strings and empties normalize to null (never a valid identity).
export function normalizeIdentity(v) {
  if (typeof v !== "string") return null;
  const confusable = { "а":"a","е":"e","о":"o","р":"p","с":"c","у":"y","х":"x","і":"i","ј":"j","ѕ":"s","һ":"h","α":"a","ο":"o","ρ":"p","τ":"t","ν":"v","κ":"k","ß":"ss" };
  const s = v.normalize("NFKC").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u200b-\u200d\u2060\u00ad\ufeff]/g, "")
    .toLowerCase().replace(/[аеорсухіјѕһαορτνκß]/g, ch => confusable[ch])
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
  return s || null;
}
export const normalizeKey = normalizeIdentity;
// Cell/action ids: case/space/width-insensitive but punctuation-DISTINCT
// ("save-scene" != "save scene" are different actions; people are not).
export function normalizeCellKey(v) {
  if (typeof v !== "string") return null;
  const confusable = { "а":"a","е":"e","о":"o","р":"p","с":"c","у":"y","х":"x","і":"i","ј":"j","ѕ":"s","һ":"h","α":"a","ο":"o","ρ":"p","τ":"t","ν":"v","κ":"k" };
  const s = v.normalize("NFKC").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u200b-\u200d\u2060\u00ad\ufeff]/g, "")
    .toLowerCase().replace(/[аеорсухіјѕһαορτνκ]/g, ch => confusable[ch])
    .trim().replace(/\s+/g, " ");
  return /[\p{L}\p{N}]/u.test(s) ? s : null;
}
export const GUARD_ORIGIN = Symbol("guard-origin");
// Structured-only extra-field check: own names + symbols + inherited
// enumerable keys, at every arg level (refuter round 6).
export function extraFields(obj, allowed) {
  if (!obj || typeof obj !== "object") return [];
  const extra = Object.getOwnPropertyNames(obj).filter(k => !allowed.includes(k));
  if (Object.getOwnPropertySymbols(obj).length) extra.push("<symbol>");
  for (const k in obj) if (!Object.hasOwn(obj, k)) extra.push(k);
  // Inherited fields never trusted — enumerable or not, string or symbol.
  let depth = 0;
  for (let pr = Object.getPrototypeOf(obj); pr && pr !== Object.prototype;
       pr = Object.getPrototypeOf(pr)) {
    if (++depth > 100) { extra.push("<deep-prototype>"); break; }
    extra.push(...Object.getOwnPropertyNames(pr));
    if (Object.getOwnPropertySymbols(pr).length) extra.push("<symbol>");
  }
  return [...new Set(extra)];
}

export function hash53(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
}

export function expandedSize(root, cap = 100000) {
  // JSON-expanded size estimate counting shared refs repeatedly,
  // capped visits so DAG expansion cannot hang/OOM before a check.
  let total = 0, visits = 0; const stack = [root];
  while (stack.length) {
    if (++visits > cap) return cap + 1;
    const v = stack.pop();
    if (typeof v === "string") { total += v.length; if (total > cap) return total; continue; }
    if (!v || typeof v !== "object") continue;
    try {
      if (v instanceof ArrayBuffer || ArrayBuffer.isView(v)) {
        total += v.byteLength; if (total > cap) return total; continue;
      }
      if (v instanceof Map) for (const [k, val] of Map.prototype.entries.call(v)) stack.push(k, val);
      if (v instanceof Set) for (const val of Set.prototype.values.call(v)) stack.push(val);
      const keys = Object.keys(v);
      if (keys.length > cap) return cap + 1;
      for (const k of keys) { total += k.length;
        const d = Object.getOwnPropertyDescriptor(v, k);
        if (d && (d.get || d.set)) {
          if (d.get) { try { const gv = d.get.call(v);
              if (containThenable(gv)) return cap + 1;
              stack.push(gv); } catch (e) { containThenable(e); return cap + 1; } }
          continue;
        }
        stack.push(v[k]); }
    } catch (e) { containThenable(e); return cap + 1; }
    if (total > cap) return total;
  }
  return total;
}
export class Ledger {
  constructor() { this.entries = []; }
  append(type, data = {}) { containData(type); containData(data);
    if (typeof type !== "string" || !type.trim()) type = "INVALID";
    const prev = this.entries.length ? this.entries[this.entries.length - 1].hash : "GENESIS";
    let stored;
    try { const snap = structuredClone(data ?? {});
      if (expandedSize(snap, 1000000) > 1000000) stored = { oversized: true };
      else stored = JSON.parse(JSON.stringify(snap)); }
    catch (e) { containThenable(e); stored = { unserializable: typeof data }; } // BigInt/circular: recorded, never throws, hash covers stored form
    const body = JSON.stringify({ i: this.entries.length, type, data: stored, prev });
    const entry = { i: this.entries.length, type, data: stored, prev, hash: hash53(body) };
    this.entries.push(entry);
    try { return structuredClone(entry); } catch { return { ...entry }; }
  }
  head() { const e = this.entries[this.entries.length - 1];
    return { entries: this.entries.length, hash: e ? e.hash : "GENESIS" }; }
  // verify(expectedHead): truncation is detectable only against an
  // externally kept head — without it, a shortened chain self-verifies.
  verify(expectedHead = null) {
    if (expectedHead && (expectedHead.entries !== this.entries.length ||
        expectedHead.hash !== this.head().hash))
      return { ok: false, why: "head mismatch (truncated or extended)" };
    let prev = "GENESIS";
    for (const e of this.entries) {
      if (e.prev !== prev) return { ok: false, at: e.i, why: "prev-link broken" };
      const body = JSON.stringify({ i: e.i, type: e.type, data: e.data, prev: e.prev });
      if (hash53(body) !== e.hash) return { ok: false, at: e.i, why: "hash mismatch (tampered)" };
      prev = e.hash;
    }
    return { ok: true, entries: this.entries.length };
  }
}

// Proof gate: PASS only with evidence + a falsifier (a way it could fail).
// Load-bearing UNKNOWN => UNKNOWN, never averaged into PASS.
// Failure evidence: structured fields first, then canonical vocabulary
// with negation stripped ("error-free", "failure count 0" are good news).
export function isFailureEvidence(e) {
  if (!e || typeof e !== "object") return false;
  for (const k of ["ok", "passed", "success"])
    if (e[k] === false || e[k] === 0 || e[k] === "false") return true;
  for (const k of ["failed","failure","error","errors","refuted","timeout","timedOut","crashed","crash","broken","rejected"])
    if (e[k] === true) return true;
  if (typeof e.error === "string" && e.error.trim()) return true;
  if (Array.isArray(e.errors) && e.errors.length) return true;
  const num = v => typeof v === "number" ? v : (typeof v === "string" && /^\d+$/.test(v.trim()) ? Number(v) : null);
  for (const k of ["failed", "failures", "failureCount", "errorCount", "errors"]) {
    const n = num(e[k]); if (n !== null && n > 0) return true;
  }
  for (const k of ["exitCode", "exit_code"]) {
    const n = num(e[k]); if (n !== null && n !== 0) return true;
  }
  { const n = num(e.status); if (n !== null && n >= 400) return true; }
  for (const k of ["verdict", "result", "status", "conclusion", "outcome"]) {
    const s = normalizeKey(e[k]);
    if (s && /\b(not|never|did not|didnt)\b/.test(s)) return true;
  }
  for (const k of ["verdict", "result", "status", "conclusion", "outcome"])
    if (["fail","failed","failure","error","broken","negative","timeout","crash","rejected","unsuccessful"]
        .includes(normalizeKey(e[k]))) return true;
  let text = normalizeKey(typeof e.kind === "string" ? e.kind : "") || ""; // detail prose is out of contract (UNJUDGED below), never scanned
  text = text.replace(/(\w)n t\b/g, "$1nt"); // didn t -> didnt, can t -> cant
  // Recognised good-news negation is stripped first (negated failure,
  // X-free, no-doubt, round-trip no-difference...).
  text = text.replace(/\b(error|failure|fail|crash|timeout|regression|bug) free\b/g, " ");
  text = text.replace(/\b(no|without|zero) (any )?(errors?|failures?|crash|crashes|timeouts?|regressions?|bugs?|loss)\b/g, " ");
  text = text.replace(/\bnot a single (failure|error|crash)\b/g, " ");
  text = text.replace(/\b(did not|didnt|does not|doesnt|never|not|stopped|no longer) (fail|failed|failing|crash|crashes|crashed|crashing|broken|error|errors|unsuccessful)\b/g, " ");
  text = text.replace(/\b(failures?|errors?) (was )?(not observed|none)\b/g, " ");
  text = text.replace(/\b(not only|no doubt|without doubt|never before)\b/g, " ");
  text = text.replace(/\b(does not|did not|doesnt|didnt|no|not) (differ|difference|different|change|changed)\b/g, " ");
  text = text.replace(/\b(failure count 0|0 failures?|0 errors?)\b/g, " ");
  if (/\b(passed 0|0\s+(of\s+)?\d+\s+passed)\b/.test(text)) return true;
  if (/\b(success|successful|passed|passing|verified|working|ok) (false|no)\b/.test(text)) return true;
  // S4 fail-safe shape (refuter round 3): ANY remaining negator in
  // evidence prose is contradiction prose beside a passing claim —
  // clause scope/order/window do not matter. Structured fields govern
  // when detail is omitted; unrecognised negation FAILs safe, caller
  // rewords or drops detail. Named trade: conservative false positives.
  if (/\b(not|no|never|without|unable|zero|none|cannot|stopped|didnt|doesnt|isnt|arent|wasnt|werent|wont|cant|hasnt|havent|hadnt|couldnt|wouldnt|shouldnt|dont|aint|nor|neither)\b/.test(text)) return true;
  if (/\b(yet to|still to be)\b/.test(text)) return true;
  return text.split(" ").some(w =>
    /^(refut|counterexample|disproof|falsif|fail|error|timeout|crash|reject|unsuccessful|broken|regression|negative)/.test(w));
}

export function proofGate(input = {}) {
  containData(input);
  try { return proofGateInner(input); }
  catch (e) { containThenable(e);
    return { verdict: "UNJUDGED", claim: "", why: "proof input threw on read (getter) — UNJUDGED, never PASS" }; }
}
function proofGateInner(input = {}) {
  if (!input || typeof input !== "object" || !Object.hasOwn(input, "claim") ||
      !Object.hasOwn(input, "evidence"))
    return { verdict: "UNJUDGED", claim: input?.claim || "", why: "proof needs own claim + evidence (inherited shape not trusted)" };
  if (Object.values(Object.getOwnPropertyDescriptors(input)).some(d => d.get || d.set))
    return { verdict: "UNJUDGED", claim: "", why: "proof accessor fields rejected (structured-only)" };
  const TOP_KEYS = new Set(["for","addresses","claim","evidence","falsifier","unknowns"]);
  if (extraFields(input, [...TOP_KEYS]).length)
    return { verdict: "UNJUDGED", claim: typeof input.claim === "string" ? input.claim : "",
      why: "proof has unrecognized top-level fields — structured-only contract at every level, contradiction cannot be ruled out" };
  const { claim = "", evidence = [], unknowns = [] } = input;
  const falsifier = Object.hasOwn(input, "falsifier") ? input.falsifier : null;
  if ((Object.hasOwn(input, "for") && !normalizeCellKey(input.for)) ||
      (Object.hasOwn(input, "addresses") && !normalizeKey(input.addresses)))
    return { verdict: "UNJUDGED", claim: typeof input.claim === "string" ? input.claim : "",
      why: "proof for/addresses must be non-empty strings when present" };
  if ((Array.isArray(evidence) && evidence.length > 10000) ||
      (Array.isArray(unknowns) && unknowns.length > 10000) ||
      (typeof claim === "string" && claim.length > 10000) ||
      (typeof falsifier === "string" && falsifier.length > 10000) ||
      (Array.isArray(evidence) && evidence.some(e => e &&
        Object.values(Object.getOwnPropertyDescriptors(e)).some(
          d => typeof d.value === "string" && d.value.length > 1000))) ||
      (typeof input.for === "string" && input.for.length > 1000) ||
      (typeof input.addresses === "string" && input.addresses.length > 1000) ||
      (Array.isArray(unknowns) && unknowns.some(u => {
        const q = typeof u === "string" ? u : u?.question;
        return typeof q === "string" && q.length > 1000; })) ||
      (Array.isArray(evidence) && evidence.length > 10000) ||
      (Array.isArray(unknowns) && unknowns.length > 10000))
    return { verdict: "UNJUDGED", claim: typeof claim === "string" ? claim : "",
      why: "evidence/unknowns length cap — oversized proof not judged" };
  const dense = a => Array.isArray(a) && Object.keys(a).length === a.length;
  const containerClean = a => !Array.isArray(a) ||
    (Object.getOwnPropertyNames(a).every(k => k === "length" || /^\d+$/.test(k)) &&
     !Object.getOwnPropertySymbols(a).length);
  if (!containerClean(evidence) || !containerClean(unknowns))
    return { verdict: "UNJUDGED", claim, why: "evidence/unknowns container has unrecognized extra entries (structured-only)" };
  if (!dense(evidence) || !dense(unknowns))
    return { verdict: "UNJUDGED", claim, why: "sparse evidence/unknowns array — holes are not evidence" };
  if (typeof claim !== "string" || !normalizeKey(claim))
    return { verdict: "UNJUDGED", claim, why: "claim must be a non-empty string" };
  const plainEntry = e => { const pr = Object.getPrototypeOf(e);
    return (pr === Object.prototype || pr === null) &&
      Object.keys(e).length <= 100 &&
      !Object.values(Object.getOwnPropertyDescriptors(e)).some(d => d.get || d.set); };
  if ((Array.isArray(evidence) && evidence.some(e => e && typeof e === "object" && !plainEntry(e))) ||
      (Array.isArray(unknowns) && unknowns.some(u => u && typeof u === "object" && !plainEntry(u))))
    return { verdict: "UNJUDGED", claim, why: "evidence/unknowns entries must be plain objects" };
  if (!Array.isArray(evidence) || !Array.isArray(unknowns) ||
      evidence.some(e => !e || typeof e !== "object" || !Object.hasOwn(e, "kind") || typeof e.kind !== "string" || !normalizeKey(e.kind)))
    return { verdict: "UNJUDGED", claim, why: "invalid evidence — entries need {kind: non-empty string}" };
  if (unknowns.some(u => u == null || !normalizeKey(typeof u === "string" ? u : u.question) ||
      (typeof u === "object" && extraFields(u, ["question","loadBearing"]).length)))
    return { verdict: "UNJUDGED", claim, why: "invalid unknowns entries (non-empty question; only question/loadBearing fields)" };
  if (falsifier !== null && (typeof falsifier !== "string" || !normalizeKey(falsifier)))
    return { verdict: "UNJUDGED", claim, why: "invalid falsifier — non-empty string required" };
  const loadBearing = unknowns.filter(u => u && !(Object.hasOwn(Object(u), "loadBearing") && u.loadBearing === false));
  if (evidence.some(isFailureEvidence))
    return { verdict: "FAIL", claim, why: "refuting evidence present" };
  if (loadBearing.length)
    return { verdict: "UNKNOWN", claim, why: `load-bearing UNKNOWN: ${loadBearing.map(u => u.question || u).join("; ")}` };
  if (!evidence.length)
    return { verdict: "UNJUDGED", claim, why: "no evidence — claim is theoretical until reproduced" };
  // Affirmative contract (closes synonym chase): every entry must state a
  // passing result in structured form. Kind/detail prose alone never PASSes.
  const affirmative = e => e.ok === true || e.passed === true || e.success === true ||
    e.exitCode === 0 || e.exit_code === 0 ||
    ["pass","passed","success","ok","verified"].includes(normalizeKey(e.verdict)) ||
    ["pass","passed","success","ok","verified"].includes(normalizeKey(e.result)) ||
    ["pass","passed","success","ok","verified"].includes(normalizeKey(e.status)) ||
    ["pass","passed","success","ok","verified"].includes(normalizeKey(e.conclusion)) ||
    ["pass","passed","success","ok","verified"].includes(normalizeKey(e.outcome));
  const allowedKeys = new Set(["kind","ok","passed","success","exitCode","exit_code",
    "verdict","result","status","conclusion","outcome","failed","failures","failureCount","errorCount"]);
  // Canonical types only: stringly booleans/numbers and non-pass status
  // words (skipped/pending/unknown) are UNJUDGED, never PASS-by-affirmation.
  const canonical = e =>
    ["ok","passed","success"].every(k => !(k in e) || typeof e[k] === "boolean") &&
    ["exitCode","exit_code"].every(k => !(k in e) || Number.isInteger(e[k])) &&
    ["failed","failures","failureCount","errorCount"]
      .every(k => !(k in e) || (Number.isInteger(e[k]) && e[k] >= 0)) &&
    ["verdict","result","status","conclusion","outcome"].every(k => !(k in e) ||
      ["pass","passed","success","ok","verified","fail","failed","failure","error","broken","negative","timeout","crash","rejected","unsuccessful"]
        .includes(normalizeKey(e[k])));
  if (evidence.some(e => !canonical(e)))
    return { verdict: "UNJUDGED", claim,
      why: "evidence fields must be canonical types (boolean ok/passed, integer exitCode/counts, pass/fail result words) — stringly/skipped/pending is UNJUDGED" };
  if (evidence.some(e => extraFields(e, [...allowedKeys]).length))
    return { verdict: "UNJUDGED", claim,
      why: "evidence entry has unrecognized fields — structured-only contract, prose detail is out of contract (human text lives in claim/falsifier), UNJUDGED" };
  const CANON_KINDS = new Set(["test","tests","t","round-trip","repro","reproduction",
    "check","verification","verify","run","log","measurement","observation","manual",
    "review","audit","probe","control","seed","build","ci","lint","typecheck",
    "unit","integration","e2e","smoke","evidence"]);
  if (evidence.some(e => !CANON_KINDS.has(normalizeCellKey(e.kind))))
    return { verdict: "UNJUDGED", claim,
      why: "evidence kind must be canonical (test/round-trip/repro/check/verification/run/log/measurement/observation/manual/review/audit/probe/control/build/ci/unit/integration/e2e/smoke) — free prose kind is out of contract" };
  if (!evidence.every(affirmative))
    return { verdict: "UNJUDGED", claim,
      why: "evidence must affirmatively state pass (ok/passed/success:true, result:'pass', or exitCode:0) — kind alone is UNJUDGED" };
  if (!falsifier)
    return { verdict: "WARN", claim, why: "evidence present but no falsifier — cannot be refuted, not yet PASS" };
  return { verdict: "PASS", claim, why: "evidence + falsifier present; bounded to claim as stated" };
}

export class HeldError extends Error {
  constructor(id, reason) { super(`HELD: ${id} detained — ${reason}`); this.code = "HELD"; this.id = id; }
}

// HOLD detention: a held value/action cannot pass until released with PASS proof.
export class Detention {
  constructor(ledger = null) { this.cells = new Map(); this.ledger = ledger; }
  // origin "manual" (default): only a direct release whose proof addresses
  // this exact reason can free it. origin "guard": guard-created HOLD,
  // releasable by the guard's own PASS proof for that action.
  #key(id) { return normalizeCellKey(id); }
  hold(id, value, reason = "awaiting proof", originToken = null) { containData(id); containData(value); containData(reason);
    const origin = originToken === GUARD_ORIGIN ? "guard" : "manual";
    const key = this.#key(id);
    if (!key) throw new Error("hold id must be a non-empty string");
    if (!normalizeKey(reason)) throw new Error("hold reason must be a non-empty string (empty reason releases vacuously)");
    if (this.cells.has(key) && this.cells.get(key).held) {
      const existing = this.cells.get(key);
      if (origin === "manual" && existing.origin === "guard") {
        existing.origin = "manual"; existing.reason = reason; // manual freeze upgrades guard HOLD
        let stored = value;
        if (value && typeof value === "object") { try { stored = structuredClone(value); } catch { stored = value; } }
        existing.value = stored; // never silently discard the detained value
        this.ledger?.append("HOLD_UPGRADED_MANUAL", { id, reason });
        return { id, held: true, reason, upgraded: true };
      }
      throw new Error(`already held: ${id}`);
    }
    let stored = value;
    if (value && typeof value === "object") { try { stored = structuredClone(value); } catch { stored = value; } }
    this.cells.set(key, { value: stored, reason, held: true, origin });
    this.ledger?.append("HOLD", { id, reason });
    return { id, held: true, reason };
  }
  isHeld(id) { return !!this.cells.get(this.#key(id))?.held; }
  origin(id) { return this.cells.get(this.#key(id))?.origin || null; }
  reason(id) { return this.cells.get(this.#key(id))?.reason || null; }
  pass(id) {
    const c = this.cells.get(this.#key(id));
    if (!c) throw new Error(`unknown cell: ${id}`);
    if (c.held) throw new HeldError(id, c.reason);
    try { return structuredClone(c.value); } catch { return c.value; }
  }
  release(id, proof) { containData(id); containData(proof);
    if (!this.cells.has(this.#key(id)))
      return { id, held: false, verdict: "UNJUDGED", why: `unknown cell: ${id}` };
    try { return this.#release(id, proof); }
    catch (e) { containThenable(e); this.ledger?.append("RELEASE_DENIED", { id, why: "proof threw on read" });
      return { id, held: this.isHeld(id), verdict: "UNJUDGED", why: "release denied: proof threw on read (getter)" }; }
  }
  #release(id, proof) {
    const c = this.cells.get(this.#key(id));
    if (!c) throw new Error(`unknown cell: ${id}`);
    if (!c.held) return { id, held: false, why: "not held" };
    // A supplied {verdict:"PASS"} is never trusted — proof is re-run, and
    // must be bound to this cell (proof.for === id, or claim === id).
    if (!proof || !Object.hasOwn(proof, "for") || normalizeCellKey(proof.for) !== this.#key(id)) {
      this.ledger?.append("RELEASE_DENIED", { id, why: "proof not bound to cell" });
      return { id, held: true, verdict: "UNJUDGED", why: `release denied: proof must name cell (for:"${id}")` };
    }
    // Manual HOLD: proof must address the exact detention reason — an
    // unrelated PASS (however genuine) does not free a manual detention.
    if (c.origin !== "guard" && (!Object.hasOwn(proof, "addresses") || normalizeKey(proof.addresses) !== normalizeKey(c.reason))) {
      this.ledger?.append("RELEASE_DENIED", { id, why: "proof does not address detention reason" });
      return { id, held: true, verdict: "UNJUDGED",
        why: `release denied: proof must address detention reason ("${c.reason}") via addresses` };
    }
    const gate = proofGate(proof);
    if (gate.verdict !== "PASS") {
      this.ledger?.append("RELEASE_DENIED", { id, verdict: gate.verdict, why: gate.why });
      return { id, held: true, verdict: gate.verdict, why: `release denied: ${gate.why}` };
    }
    c.held = false;
    this.ledger?.append("RELEASE", { id, claim: gate.claim });
    let out; try { out = structuredClone(c.value); } catch { out = c.value; }
    return { id, held: false, verdict: "PASS", value: out };
  }
}

// UNKNOWN register: UNKNOWN is a work order with mature fields, or it is immature.
export class UnknownRegister {
  constructor(ledger = null) { this.items = new Map(); this.ledger = ledger; }
  add(arg = {}) { containData(arg); const { question, reason = "", searched = "", next = "", cost = "", expiry = "" } = arg || {};
    const extraU = extraFields(arg, ["question","reason","searched","next","cost","expiry"]);
    if (extraU.length) throw new Error(`UNKNOWN has unrecognized fields: ${extraU.join(", ")} (structured-only)`);
    if (!normalizeKey(question)) throw new Error("UNKNOWN needs a non-empty question");
    const qk = normalizeKey(question);
    for (const it of this.items.values())
      if (normalizeKey(it.question) === qk) {
        if (it.resolved) { // re-raised UNKNOWN reopens — never silently buried
          it.resolved = false; delete it.answer;
          this.ledger?.append("UNKNOWN_REOPENED", { question: it.question });
        }
        // Re-add matures the existing UNKNOWN with any newly supplied fields.
        for (const k of ["reason","searched","next","cost","expiry"])
          if (typeof { reason, searched, next, cost, expiry }[k] === "string" && { reason, searched, next, cost, expiry }[k].trim())
            it[k] = { reason, searched, next, cost, expiry }[k];
        it.missing = ["reason","searched","next","cost","expiry"].filter(k => typeof it[k] !== "string" || !it[k].trim());
        it.mature = it.missing.length === 0;
        this.ledger?.append("UNKNOWN_UPDATED", { question: it.question, mature: it.mature });
        return { ...it, missing: [...it.missing], duplicate: true };
      }
    const missing = ["reason", "searched", "next", "cost", "expiry"]
      .filter(k => typeof { reason, searched, next, cost, expiry }[k] !== "string" ||
                   !{ reason, searched, next, cost, expiry }[k].trim());
    const item = { question, reason, searched, next, cost, expiry, mature: missing.length === 0, missing };
    this.items.set(question, item);
    this.ledger?.append("UNKNOWN", { question, mature: item.mature, missing });
    return { ...item, missing: [...item.missing] };
  }
  abstain(question) {
    const item = [...this.items.values()].find(i => normalizeKey(i.question) === normalizeKey(question));
    return { verdict: "UNKNOWN", question, mature: !!item?.mature, next: item?.next || "name next search", why: "UNKNOWN stays UNKNOWN, never averaged into PASS" };
  }
  resolve(question, answer = "") { containData(question); containData(answer);
    const item = [...this.items.values()].find(i => normalizeKey(i.question) === normalizeKey(question));
    if (!item) return { resolved: false, why: "unknown question" };
    if (typeof answer !== "string" || !answer.trim()) return { resolved: false, why: "resolve needs a non-empty answer" };
    item.resolved = true; item.answer = answer;
    this.ledger?.append("UNKNOWN_RESOLVED", { question: item.question });
    return { resolved: true, question: item.question, answer };
  }
  open() { return [...this.items.values()].filter(i => !i.resolved).map(i => ({ ...i, missing: [...i.missing] })); }
}

export function containData(root) {
  // Data-only containment for boundary inputs: attach handlers to
  // reachable promise/thenable data values WITHOUT invoking accessors
  // (snapshot-first paths own accessor reads; invoking here would
  // consume TOCTOU getters and change verdicts).
  const seen = new Set(); const stack = [root]; let scanned = 0;
  while (stack.length) {
    if (++scanned > 200000) {
      const drain = [...stack]; const dseen = new Set();
      while (drain.length) {
        const rest = drain.pop();
        if (!rest || typeof rest !== "object" || dseen.has(rest)) continue;
        dseen.add(rest);
        try { if (rest instanceof Promise) { Promise.prototype.then.call(rest, () => {}, () => {}); continue; } } catch {}
        try { for (const k of Object.keys(rest)) {
          const d = Object.getOwnPropertyDescriptor(rest, k);
          if (d && "value" in d) drain.push(d.value); } } catch {}
      }
      return true;
    }
    const v = stack.pop();
    if (!v || (typeof v !== "object" && typeof v !== "function")) continue;
    try { if (v instanceof Promise) Promise.prototype.then.call(v, () => {}, () => {}); } catch {}
    try { if (typeof v.then === "function") v.then(() => {}, () => {}); } catch {}
    if (seen.has(v)) continue; seen.add(v);
    try { if (ArrayBuffer.isView(v)) continue; } catch { continue; }
    try { if (v instanceof Map) for (const [k, val] of Map.prototype.entries.call(v)) stack.push(k, val); } catch {}
    try { if (v instanceof Set) for (const val of Set.prototype.values.call(v)) stack.push(val); } catch {}
    for (let o = v; o && o !== Object.prototype && o !== Function.prototype;) {
      if (o !== v && seen.has(o)) break; if (o !== v) seen.add(o);
      let keys;
      try {
        if (Array.isArray(o) && o.length > 200000) {
          for (const k of Object.keys(o)) {
            const d = Object.getOwnPropertyDescriptor(o, k);
            if (d && "value" in d) stack.push(d.value);
          }
          break;
        }
        keys = [...Object.getOwnPropertyNames(o), ...Object.getOwnPropertySymbols(o)];
        if (keys.length > 200000) {
          for (const k of keys) { const d = Object.getOwnPropertyDescriptor(o, k);
            if (d && "value" in d) stack.push(d.value); }
          break;
        }
      } catch { break; }
      for (const k of keys) {
        let d; try { d = Object.getOwnPropertyDescriptor(o, k); } catch { continue; }
        if (d && "value" in d) stack.push(d.value);
      }
      try { o = Object.getPrototypeOf(o); } catch { break; }
    }
  }
  return false;
}
export function containThenable(root, cap = 200000) {
  // Fixpoint: accessor invocation may attach new thenables to scanned
  // nodes; rescan until stable (bounded passes; a getter creating a
  // fresh rejection every invoke is detached candidate behaviour).
  let found = false;
  const invoked = new Set();
  for (let pass = 0; pass < (cap < 200000 ? 1 : 5); pass++)
    found = containOnce(root, invoked, cap) || found;
  return found;
}
let lastContainScanned = 0;
export function containScanned() { return lastContainScanned; }
function containOnce(root, invoked, cap = 200000) {
  // Iterative, container-complete, no depth cap (seen-set stops cycles).
  // Per-node error isolation: a throwing then/descriptor must not drop
  // siblings. Accessor properties count as found (getter can hide a
  // later thenable). Bound: reachable returned thenables only;
  // detached/WeakMap/private/Proxy-hidden rejection is candidate
  // behaviour (no sandbox).
  const seen = new Set(); const stack = [root]; let found = false, scanned = 0;
  while (stack.length) {
    if (++scanned > cap) { // fan-out cap: abstain, but still contain
      for (const rest of stack) {
        try { if (rest instanceof Promise) Promise.prototype.then.call(rest, () => {}, () => {});
          else if (rest && typeof rest.then === "function") rest.then(() => {}, () => {});
        } catch {}
      }
      return true;
    }
    const v = stack.pop();
    if (!v || (typeof v !== "object" && typeof v !== "function")) continue;
    try {
      if (v instanceof Promise) {
        Promise.prototype.then.call(v, () => {}, () => {});
        found = true; // fall through: own props may hide sibling thenables
      }
    } catch (e) { try { containThenable(e); } catch {} found = true; }
    try {
      if (typeof v.then === "function") {
        try { v.then(() => {}, () => {}); } catch (e) { try { containThenable(e); } catch {} }
        found = true;
      }
    } catch (e) { try { containThenable(e); } catch {} found = true; }
    if (seen.has(v)) continue;
    seen.add(v);
    try { if (ArrayBuffer.isView(v) || v instanceof ArrayBuffer) continue; } catch (e) { try { containThenable(e); } catch {} found = true; continue; } // binary data node
    try { if (v instanceof WeakRef) stack.push(v.deref()); } catch (e) { try { containThenable(e); } catch {} found = true; }
    try {
      if (v instanceof Map) for (const [k, val] of Map.prototype.entries.call(v)) stack.push(k, val);
    } catch (e) { try { containThenable(e); } catch {} found = true; }
    try {
      if (v instanceof Set) for (const val of Set.prototype.values.call(v)) stack.push(val);
    } catch (e) { try { containThenable(e); } catch {} found = true; }
    for (let o = v; o && o !== Object.prototype && o !== Function.prototype;) {
      if (seen.has(o) && o !== v) break;
      if (o !== v) seen.add(o);
      let keys;
      try {
        if (Array.isArray(o) && o.length > 200000) {
          found = true;
          for (const k of Object.keys(o)) {
            const el = o[k];
            try { if (el instanceof Promise) Promise.prototype.then.call(el, () => {}, () => {});
              else if (el && typeof el.then === "function") el.then(() => {}, () => {});
            } catch {}
          }
          break;
        }
        keys = [...Object.getOwnPropertyNames(o), ...Object.getOwnPropertySymbols(o)];
        if (keys.length > 200000) { found = true; break; }
      } catch (e) { try { containThenable(e); } catch {} found = true; break; }
      const descs = keys.map(k => {
        try { return Object.getOwnPropertyDescriptor(o, k); }
        catch (e) { try { containThenable(e); } catch {} found = true; return null; }
      });
      for (const d of descs) {
        if (!d) continue;
        if (d.get || d.set) {
          if (d.get && !invoked.has(d.get)) {
            invoked.add(d.get);
            try { stack.push(d.get.call(o)); }
            catch (e) { if (containThenable(e)) found = true; }
          }
          continue; }
        if (o !== v && typeof d.value === "function") continue;
        stack.push(d.value);
      }
      try { o = Object.getPrototypeOf(o); } catch (e) { try { containThenable(e); } catch {} found = true; break; }
    }
  }
  return found;
}
