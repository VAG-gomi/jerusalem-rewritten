// Regressions: pure Blood/Wasm refuter round 1 (8 REAL sections,
// ledger-fixed; candidate JS = differential oracle).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as cand from "../src/index.mjs";
import { call } from "../host/host.mjs";

const SRC = "let x = 3; return x + 4;";
const LAW = (act, hold = "secret", verify = "ok") =>
  `ASL [source: creator]\nGOAL [compute sum]\nHOLD [${hold}]\nACT [${act}]\nVERIFY [${verify}]\nREPORT [done proof: abc123]`;

test("pure R1 NFKC-compat held/failure/identity folds refuse", async () => {
  const bind = cand.bindToken(cand.parseSource(SRC));
  for (const act of [`use 𝐬𝐞𝐜𝐫𝐞𝐭 bind:${bind}`,
                     `use ⓢⓔⓒⓡⓔⓣ bind:${bind}`,
                     `use ſecret bind:${bind}`,
                     `use 𝐬𝐞𝐜𝐫𝐞𝐭Key bind:${bind}`]) {
    const got = await call("run", JSON.stringify({ law: LAW(act), source: SRC }));
    assert.equal(got.ran, false, act);
    assert.equal(got.law.why, "act_touches_held:secret", act);
  }
  const heldFold = await call("run", JSON.stringify({
    law: LAW(`use secret bind:${bind}`, "𝐬𝐞𝐜𝐫𝐞𝐭"), source: SRC }));
  assert.equal(heldFold.ran, false);
  const verifyFold = await call("laws",
    LAW(`compute bind:${bind}`, "secret", "𝐟𝐚𝐢𝐥𝐮𝐫𝐞𝐬"));
  assert.equal(verifyFold.verdict, "REFUSED");
  const detained = await call("run", JSON.stringify({
    law: LAW(`compute bind:${bind}`), source: SRC,
    action: "save", heldActions: ["𝐬𝐚𝐯𝐞"] }));
  assert.equal(detained.ran, false);
  const finder = await call("adjudicate-laws", JSON.stringify({
    finder: "𝐚", judge: "a",
    evidence: [{ kind: "test", ok: true }], falsifier: "x" }));
  assert.equal(finder.verdict, "REFUSED");
  assert.equal(finder.why, "finder_equals_judge");
  // control: innocent + good still run
  const good = await call("run", JSON.stringify({
    law: LAW(`ask secretary bind:${bind}`), source: SRC }));
  assert.equal(good.ran, true); assert.equal(good.value, 7);
});

test("pure R2 fullwidth bind token refuses, never traps", async () => {
  const law = LAW("compute bind:ｂ４ｂ９６ｂｂｂｂ７４ｄｅｂ７ｂ");
  const got = await call("run", JSON.stringify({ law, source: SRC }));
  assert.equal(got.ran, false);
  assert.equal(got.why, "bind_required");
  const laws = await call("laws", law);
  assert.equal(laws.verdict, "PERMITTED");
  assert.deepEqual(laws.binds, []);
});

test("pure R3 adjudicate veto shapes + array claim parity", async () => {
  for (const veto of [false, 0, null, "", true, 1, 0.5, [], {}]) {
    const claim = { finder: "a", judge: "b", veto,
      evidence: [{ kind: "test", ok: true }], falsifier: "f" };
    const expected = cand.adjudicate(structuredClone(claim));
    const got = await call("adjudicate-laws", JSON.stringify(claim));
    assert.equal(got.verdict, expected.verdict, JSON.stringify(veto));
    assert.equal(got.why, expected.why, JSON.stringify(veto));
  }
  const arr = await call("adjudicate-laws", "[]");
  assert.equal(arr.why, "finder_and_judge_required");
  // guarded run with veto:false claim runs (candidate parity)
  const bind = cand.bindToken(cand.parseSource(SRC));
  const run = await call("run", JSON.stringify({
    law: LAW(`compute bind:${bind}`), source: SRC,
    claim: { finder: "a", judge: "b", veto: false,
      evidence: [{ kind: "test", ok: true }], falsifier: "f" } }));
  assert.equal(run.ran, true); assert.equal(run.value, 7);
});

test("pure R4 i64 value exact (unsafe travels as string)", async () => {
  for (const src of ["return 9007199254740993;",
                     "return 9223372036854775807;",
                     "return -9223372036854775808;"]) {
    const got = await call("eval", JSON.stringify({ source: src }));
    assert.equal(got.value, got.valueStr, src);
    assert.equal(typeof got.value, "string", src);
  }
  const safe = await call("eval", JSON.stringify({ source: "return 42;" }));
  assert.equal(safe.value, 42);
});

test("pure R5 JSON canonical float = JS shortest, range refusals", async () => {
  for (const text of ["2.5e-324", "123456789.123456789",
                      "0.99999999999999999", "0.1", "1.50", "1e-7",
                      "3.141592653589793238462643"]) {
    const expected = cand.stringifyJSON(cand.parseJSON(text),
      { canonical: true });
    const got = await call("json-parse", text);
    assert.equal(got.ok, true, text);
    assert.equal(got.canonical, expected, text);
    assert.equal(got.summary.hash,
      cand.jsonSummary(cand.parseJSON(text)).hash, text);
  }
  for (const text of ["1.8e308", "2.4e-324", "9007199254740993", "1e21"]) {
    let expectedErr;
    try { cand.parseJSON(text); } catch (e) { expectedErr = e.message; }
    const got = await call("json-parse", text);
    assert.equal(got.ok, false, text);
    assert.equal(got.error, expectedErr, text);
  }
});

test("pure R6 json-stringify payload errors never ok:null", async () => {
  const unsafe = await call("json-stringify",
    '{"value":9007199254740993}');
  assert.equal(unsafe.ok, false);
  const missing = await call("json-stringify", "{}");
  assert.equal(missing.ok, false);
  assert.equal(missing.error, "json_unstringifiable:undefined");
  const good = await call("json-stringify", '{"value":{"b":1,"a":2}}');
  assert.equal(good.ok, true);
  assert.equal(good.text, '{"b":1,"a":2}');
});

test("pure R7 error-text parity: double negation, bad escape", async () => {
  const neg = await call("eval", JSON.stringify({
    source: "return -(-9223372036854775808);" }));
  assert.equal(neg.error, "num_out_of_i64:9223372036854775808");
  const esc = await call("eval", JSON.stringify({
    source: 'let s="\\x41"; return 1;' }));
  assert.equal(esc.why, "syntax:bad_escape:\\x@1:8");
});

test("pure R8 malformed-shape parity + hunt html detectors", async () => {
  const proof = await call("proof-verify",
    JSON.stringify({ exported: [] }));
  assert.equal(proof.verdict, "UNVERIFIABLE");
  assert.equal(proof.why, "summary_mode_no_entries");
  const eff = await call("effects", JSON.stringify(
    { needs: [], fails: [], body: [{}] }));
  assert.equal(eff.why, "unknown_effect_op:undefined");
  for (const html of ["<a href='javascript:x()'>y</a>",
                      '<a href=" JaVaScRiPt:x()">y</a>']) {
    const got = await call("hunt", JSON.stringify({ html }));
    assert.equal(got.verdict, "FINDINGS", html);
    assert.equal(got.byKind.security[0].rule, "javascript-href", html);
  }
  const div = await call("hunt", JSON.stringify(
    { html: '<div onclick="x()">y</div>' }));
  assert.equal(div.byKind.ui[0].rule, "click-div-no-role");
  const clean = await call("hunt", JSON.stringify(
    { html: '<a href="https://example.com">y</a>' }));
  assert.equal(clean.verdict, "NO_FINDINGS_BOUNDED");
  const controls = await call("controls");
  assert.equal(controls.pass, true);
  assert.equal(controls.badFound, 10);
  assert.equal(controls.goodFlagged, 0);
});

test("pure R9 fresh-refuter round: coercion fail-open sections", async () => {
  // JSON integer-valued float beyond safe
  const jf = await call("json-parse", "9007199254740992.1");
  assert.equal(jf.ok, false);
  // canonical UTF-16 key order + JS integer-key order
  const canon = await call("json-parse", '{"𐀀":1,"�":2}');
  assert.equal(canon.canonical, '{"𐀀":1,"�":2}');
  const intkeys = await call("json-stringify",
    '{"value":{"2":"b","1":"a","10":"c"}}');
  assert.equal(intkeys.text, '{"1":"a","2":"b","10":"c"}');
  // proof steps type strict
  const proof = await call("proof-verify", JSON.stringify({
    exported: { mode: "full", steps: "0", head: "GENESIS", entries: [] },
    expectedHead: "GENESIS" }));
  assert.equal(proof.verdict, "REFUSED");
  // ownership linear truthy
  const own = await call("ownership", JSON.stringify({
    ops: [{ op: "let", name: "a", linear: "yes" }] }));
  assert.equal(own.verdict, "REFUSED");
  assert.equal(own.why, "linear_not_consumed:a");
  // effects malformed payload fail-closed + typed needs
  const effBad = await call("effects", "not json");
  assert.equal(effBad.verdict, "REFUSED");
  const effNum = await call("effects", JSON.stringify({
    needs: [123], fails: [], body: [{ do: "effect", needs: 123 }] }));
  assert.equal(effNum.verdict, "PERMITTED");
  const effMissing = await call("effects", JSON.stringify({
    needs: [""], fails: [], body: [{ do: "effect" }] }));
  assert.equal(effMissing.verdict, "REFUSED");
  // -0 bind parity
  const negZero = await call("bind",
    JSON.stringify({ source: "return -0;" }));
  assert.equal(negZero.bind,
    cand.bindToken(cand.parseSource("return -0;")));
  // bad_token detail + unicode ident
  const badTok = await call("eval",
    JSON.stringify({ source: "return 5.5;" }));
  assert.equal(badTok.why, "syntax:bad_token:.@1:9");
  // plus adjudicate unknowns default load-bearing + dense arrays
  const adj = await call("adjudicate-plus", JSON.stringify({
    finder: "a", judge: "b",
    evidence: [{ kind: "test", ok: true }],
    unknowns: [{ question: "q" }] }));
  assert.equal(adj.verdict, "UNKNOWN");
  const adjDense = await call("adjudicate-plus", JSON.stringify({
    finder: "a", judge: "b",
    evidence: [{ kind: "test", ok: true }], unknowns: "x" }));
  assert.equal(adjDense.verdict, "UNKNOWN");
  // proofGate oversized unknown question cap
  const gate = await call("plus", JSON.stringify({ op: "proofGate",
    input: { claim: "x works",
      evidence: [{ kind: "test", ok: true }], falsifier: "f",
      unknowns: [{ question: "q".repeat(1001), loadBearing: false }] } }));
  assert.equal(gate.verdict, "UNJUDGED");
  // identity diacritic/confusable fold
  const norm = await call("plus", JSON.stringify(
    { op: "normalize", value: "José" }));
  assert.equal(norm.identity, "jose");
  const controls = await call("controls");
  assert.equal(controls.pass, true);
});
