// Jerusalem Plus all-kinds bug hunt — integrated layer3 (allbugs/, cycles
// 1-28; ALL-PASS HARDER BOUNDED at cycles 25 and 28 on fresh blind sets
// with supplied spec/oracle — bounded to those sets, never "all bugs").
//
// Architecture: UNKNOWN first. Malformed or unprobed input abstains
// UNKNOWN/HOLD, never a fake PASS and never "clean". A no-findings result
// is NO_FINDINGS_BOUNDED (absence of findings is not proof of no bugs).
// Every result carries unknowns[] + nextPrompt: resolve UNKNOWN first,
// then fix+re-verify findings (finder != judge), then reproduce/refute
// hypotheses (THEORETICAL, never counted), else park for owner eye.
//
// Node-only: layer3 executes supplied-oracle probes under node:vm, so it
// is loaded lazily — the browser-safe core never imports node:vm.
import { extraFields } from "./core.mjs";

export const ALLBUGS_KINDS = ["logic", "safety", "type", "effect",
  "concurrency", "security", "claims", "ui", "data", "performance"];

const FIELDS = ["source", "html", "claims", "specText", "oracle"];

function abstain(why, next) {
  const unknowns = [{ question: why, reason: "unprobed or malformed hunt input",
    next: next || "supply source/html/claims plus a spec/oracle, then re-run" }];
  return { verdict: "UNKNOWN", abstain: true, detained: true, why,
    findings: [], hypotheses: [], byKind: {}, headline: "UNKNOWN — not hunted, not clean",
    unknowns, nextPrompt: `Resolve UNKNOWN: ${why} — next: ${unknowns[0].next}`,
    bound: "UNKNOWN abstain/HOLD: unprobed is never PASS, never clean" };
}

function promptFor({ findings, hypotheses, unknowns }) {
  if (unknowns.length)
    return `Resolve UNKNOWN: ${unknowns[0].question} — next: ${unknowns[0].next}`;
  if (findings.length)
    return `Fix + re-verify ${findings.length} finding(s) (finder != judge), then fresh blind cycle — burned sets never re-scored`;
  if (hypotheses.length)
    return `Reproduce or refute ${hypotheses.length} THEORETICAL hypotheses (never counted) before owner eye`;
  return "No findings within supplied spec/oracle coverage — park for owner eye, or widen the oracle / run a harder fresh blind cycle; absence is not proof";
}

export async function huntAll(input = {}) {
  try {
    if (!input || typeof input !== "object" || Array.isArray(input))
      return abstain("malformed huntAll input (plain object {source, html, claims, specText, oracle} required)");
    const extra = extraFields(input, FIELDS);
    if (extra.length)
      return abstain(`unrecognized huntAll fields: ${extra.join(", ")} (structured-only)`);
    const { source = "", html = "", claims = [], specText = "", oracle = null } = input;
    if (typeof source !== "string" || typeof html !== "string" ||
        typeof specText !== "string" || !Array.isArray(claims) ||
        (oracle !== null && (typeof oracle !== "object" || Array.isArray(oracle))))
      return abstain("malformed huntAll field types (source/html/specText strings, claims array, oracle object|null)");
    if (!source.trim() && !html.trim() && !claims.length && !oracle)
      return abstain("nothing supplied to hunt: execution and shape both UNKNOWN",
        "supply source/html/claims and a spec/oracle per target, then re-run");
    const { huntAll3 } = await import("./allbugs/layer3.mjs");
    const r = await huntAll3({ source, html, claims, specText, oracle });
    const unknowns = [];
    if (!r.oracleRan)
      unknowns.push({ question: r.oracleBound,
        reason: "no executed oracle evidence; static shape only",
        next: "supply oracle cases/property/scenarios per target so logic/claims become decidable" });
    else
      unknowns.push({ loadBearing: false, question: r.oracleBound,
        reason: "oracle coverage is finite by construction",
        next: "widen oracle coverage or accept the bound in writing; never claim unprobed behaviour" });
    if (/PARSE UNKNOWN/.test(r.parseBound || ""))
      unknowns.push({ question: "source did not parse under the AST subset: regex fallback only",
        reason: r.parseBound, next: "simplify syntax to the supported subset or accept the bound" });
    const verdict = r.findings.length ? "FINDINGS" : "NO_FINDINGS_BOUNDED";
    return { verdict, abstain: false, findings: r.findings,
      hypotheses: r.hypotheses, byKind: r.byKind, headline: r.headline,
      parseBound: r.parseBound, oracleBound: r.oracleBound, oracleRan: r.oracleRan,
      unknowns, nextPrompt: promptFor({ findings: r.findings, hypotheses: r.hypotheses, unknowns: unknowns.filter(u => u.loadBearing !== false) }),
      bound: r.bound };
  } catch (e) {
    return abstain(`huntAll failed on read/run (${e?.message || "unprintable"}) — abstain, not cleared`);
  }
}

// Builtin executed controls for the integrated hunt: known-bad per kind
// must be found, known-good per kind must stay unflagged (10 + 10).
export async function runAllBugsControls() {
  try {
    const { runControls3 } = await import("./allbugs/layer3.mjs");
    const c = await runControls3();
    return { ...c, verdict: c.pass ? "CONTROLS_PASS_BOUNDED" : "UNKNOWN",
      bound: "controls prove the detector fires on seeded shapes only; they do not predict blind difficulty (kept failure, cycles 1-4)" };
  } catch (e) {
    return { pass: false, verdict: "UNKNOWN",
      why: `controls failed to run (${e?.message || "unprintable"}) — hunt verdict UNKNOWN` };
  }
}
