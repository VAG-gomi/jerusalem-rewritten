import { normalizeIdentity, normalizeKey, normalizeCellKey, proofGate, extraFields, containThenable, containData } from "./core.mjs";
// Council organs: 5 seats + rotating duties, 7 activate modes.
// Finder != judge, veto cannot be outvoted, dissent preserved, missing = UNKNOWN.

export const SEATS = [
  { id: "modder", duty: "scope, paradox (both truths), kill criterion" },
  { id: "agi-way", duty: "purpose, sketch/target first, reality feedback" },
  { id: "ebi", duty: "evidence labels OBSERVED/INFERRED/UNKNOWN; veto claim inflation" },
  { id: "ledger-safety", duty: "snapshot, privacy, licence; veto safety breach" },
  { id: "tools-unknown", duty: "interchange, performance, UNKNOWN bounds, cheapest experiment" },
];
SEATS.forEach(s => Object.freeze(s)); Object.freeze(SEATS);
export const ROTATING = ["reproducer", "refuter", "owner-eye-advocate", "seed-keeper"];

export const MODES = {
  language: ["programs-run", "proof-valid", "hold-detains"],
  singularity: ["cap-frozen", "next-prompt-from-evidence", "owner-gates-parked"],
  "unknown-resolve": ["mature-fields", "searched", "never-guessed"],
  "bug-hunt": ["baseline-first", "controls-pass", "finder-not-judge", "funnel-reconciles"],
  apk: ["signed", "badging", "sha256", "honest-device-limits"],
  production: ["artifact-verified", "tests-ci-release", "owner-eye", "outside-user", "no-known-real"],
  business: ["what-is-new", "what-it-solves", "researched-first", "no-invented-market"],
};

for (const v of Object.values(MODES)) Object.freeze(v); Object.freeze(MODES); Object.freeze(ROTATING);
export function checkMode(mode, gates = {}) {
  containData(mode); containData(gates);
  try { return checkModeInner(mode, gates); }
  catch (e) { containThenable(e); return { mode: "unknown", verdict: "UNKNOWN", why: "mode/gates threw on read — UNKNOWN" }; }
}
function checkModeInner(mode, gates = {}) { gates = (gates && typeof gates === "object" && !Array.isArray(gates)) ? gates : {};
  const required = (typeof mode === "string" && Object.hasOwn(MODES, mode)) ? MODES[mode] : null;
  if (!required) return { mode, verdict: "UNKNOWN", why: `unknown mode: ${mode}` };
  const extraGates = extraFields(gates, required);
  if (extraGates.length)
    return { mode, verdict: "WARN", unmet: [], asserted: [],
      why: `unrecognized gate fields: ${extraGates.join(", ")} (structured-only) — capped WARN` };
  // A gate counts evidenced only as a proofGate input that PASSes;
  // bare true is caller-asserted and caps the verdict at WARN.
  // Production owner-eye/outside-user can NEVER pass through this API:
  // they are external facts, so production caps at UNJUDGED-owner-eye
  // (permanent bound / owner gate, not a bug to patch around).
  const unmet = [], asserted = [];
  for (const g of required) {
    const v = Object.hasOwn(gates, g) ? gates[g] : undefined;
    if (mode === "production" && (g === "owner-eye" || g === "outside-user")) { unmet.push(g); continue; }
    if (v === true) asserted.push(g);
    else if (v && typeof v === "object" && Object.hasOwn(v, "for") && normalizeCellKey(v.for) === normalizeCellKey(g) && proofGate(v).verdict === "PASS") { /* evidenced, bound to this gate */ }
    else unmet.push(g);
  }
  if (unmet.length)
    return { mode, verdict: mode === "production" ? "UNJUDGED-owner-eye" : "WARN", unmet, asserted,
      why: mode === "production"
        ? `production never self-declared: owner-eye/outside-user are external (unmet: ${unmet.join(", ")})`
        : `unmet gates: ${unmet.join(", ")}` };
  if (asserted.length)
    return { mode, verdict: "WARN", unmet: [], asserted,
      why: `caller-asserted gates (${asserted.join(", ")}) cap at WARN — supply proof {claim,evidence,falsifier} per gate for PASS` };
  return { mode, verdict: "PASS", unmet: [], asserted: [], why: "all mode gates evidenced by PASS proof (bounded)" };
}

export function runCouncil(arg = {}) {
  containData(arg);
  try { return runCouncilInner(arg); }
  catch (e) { containThenable(e); return { card: "", verdict: "UNKNOWN", missing: [], vetoes: [], dissent: [], asserted: [], why: "council input threw on read — UNKNOWN" }; }
}
function runCouncilInner(arg = {}) { const { card = "", finder = null, judge = null, seats: seatsIn = {} } = arg || {}; let seats = seatsIn;
  seats = (seats && typeof seats === "object" && !Array.isArray(seats)) ? seats : {};
  if (typeof card !== "string" || !card.trim())
    return { card, verdict: "UNKNOWN", missing: [], vetoes: [], dissent: [], asserted: [],
      why: "council needs a non-empty card — nothing judged, never PASS" };
  const dissent = [], vetoes = [];
  const extraCouncil = extraFields(arg, ["card","finder","judge","seats"]);
  if (extraCouncil.length) vetoes.push({ by: "refuter",
    why: `unrecognized council fields: ${extraCouncil.join(", ")} (structured-only)` });
  const fId = normalizeIdentity(finder), jId = normalizeIdentity(judge);
  if (!fId || !jId || fId === jId)
    vetoes.push({ by: "refuter", why: "finder and judge identities required and must differ (normalized) — finder never judges own work" });
  const extraSeats = extraFields(seats, SEATS.map(s => s.id));
  if (extraSeats.length) vetoes.push({ by: "refuter",
    why: `unrecognized seats-container fields: ${extraSeats.join(", ")} (structured-only)` });
  // Snapshot seats once (accessor veto-switch cannot resurrect PASS)
  const snapSeats = {};
  for (const id of Object.keys(seats)) {
    const input = seats[id];
    if (input && typeof input === "object") {
      const descs = Object.getOwnPropertyDescriptors(input);
      let inherited = false;
      for (let pr = Object.getPrototypeOf(input);
           pr && pr !== Object.prototype && pr !== null;
           pr = Object.getPrototypeOf(pr))
        if (Object.getOwnPropertyNames(pr).length ||
            Object.getOwnPropertySymbols(pr).length) { inherited = true; break; }
      if (inherited || Object.getOwnPropertySymbols(input).length ||
          Object.values(descs).some(d => d.get || d.set || d.enumerable === false)) {
        snapSeats[id] = { verdict: "FAIL", veto: "accessor seat fields rejected (structured-only)" };
        continue;
      }
      snapSeats[id] = {};
      for (const k of Object.getOwnPropertyNames(input)) snapSeats[id][k] = input[k];
    } else snapSeats[id] = input;
  }
  seats = snapSeats;
  const own = id => Object.hasOwn(seats, id) ? seats[id] : undefined;
  const missing = SEATS.map(s => s.id).filter(id => !own(id));
  for (const [id, input] of Object.entries(seats)) {
    if (!SEATS.some(s => s.id === id)) {
      if (input?.veto) vetoes.push({ by: id, why: String(input.veto) });
      else if (input?.verdict === "FAIL") vetoes.push({ by: id, why: "unknown seat FAIL — not ignored" });
      else dissent.push({ by: id, text: "unknown seat ignored — not counted" });
      continue;
    }
    if (input && Object.hasOwn(input, "veto")) {
      if (typeof input.veto === "string" && input.veto.trim()) vetoes.push({ by: id, why: input.veto });
      else if (input.veto) vetoes.push({ by: id, why: "veto (truthy)" });
      // falsy veto = no veto, no dissent
    }
    if (input && typeof input === "object") {
      const extraSeat = extraFields(input, ["verdict","veto","dissent","proof"]);
      if (extraSeat.length) dissent.push({ by: id,
        text: `unrecognized seat fields: ${extraSeat.join(", ")} (structured-only)` });
    }
    if (input && Object.hasOwn(input, "dissent")) {
      if (typeof input.dissent === "string" && input.dissent.trim())
        dissent.push({ by: id, text: input.dissent });
      else dissent.push({ by: id, text: "malformed/empty dissent (structured-only)" });
    }
    if (input && Object.hasOwn(input, "veto") &&
        !(typeof input.veto === "string" && input.veto.trim()) && !input.veto)
      dissent.push({ by: id, text: "malformed/empty veto (structured-only)" });
    if (input?.verdict && input.verdict !== "PASS") dissent.push({ by: id, text: `verdict ${input.verdict}` });
  }
  // Specialist S2: bare seat PASS is caller-asserted, caps at WARN (same
  // law as checkMode). PASS needs per-seat proof bound for:<seatId>.
  const asserted = SEATS.map(s => s.id).filter(id => { const inp = own(id);
    if (!inp || inp.verdict !== "PASS") return false;
    const pr = inp.proof;
    return !(pr && typeof pr === "object" && Object.hasOwn(pr, "for") &&
      normalizeCellKey(pr.for) === normalizeCellKey(id) && proofGate(pr).verdict === "PASS"); });
  let verdict;
  if (vetoes.length) verdict = "FAIL";
  else if (missing.length) verdict = "UNKNOWN";
  else if (SEATS.some(({ id }) => { const s = own(id);
      return !s || typeof s !== "object" || !Object.hasOwn(s, "verdict") ||
        !["PASS","WARN","FAIL","UNKNOWN"].includes(s.verdict); }))
    verdict = "UNKNOWN"; // malformed/unknown seat verdict never averages into PASS
  else if (SEATS.some(({ id }) => own(id)?.verdict === "UNKNOWN")) verdict = "UNKNOWN";
  else if (SEATS.some(({ id }) => own(id)?.verdict === "FAIL")) verdict = "FAIL";
  else if (dissent.length || asserted.length || SEATS.some(({ id }) => own(id)?.verdict !== "PASS")) verdict = "WARN";
  else verdict = "PASS";
  return { card, verdict, missing, vetoes, dissent, asserted,
    why: vetoes.length ? "veto stands — majority cannot outvote it"
       : missing.length ? `missing seats: ${missing.join(", ")} — tie/missing = UNKNOWN, not PASS`
       : asserted.length && verdict === "WARN" ? `caller-asserted seat PASS (${asserted.join(", ")}) caps at WARN — supply per-seat proof {for:"<seat>",claim,evidence,falsifier} for PASS`
       : verdict === "WARN" ? "dissent/non-PASS seat caps at WARN; dissent preserved verbatim, never averaged"
       : verdict === "UNKNOWN" ? "malformed/UNKNOWN seat verdict — UNKNOWN, never averaged into PASS"
       : verdict === "FAIL" ? "seat FAIL stands — not averaged away"
       : "all seats heard with evidenced PASS; no dissent" };
}
