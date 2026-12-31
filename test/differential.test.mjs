// Differential: pure Blood/Wasm engine vs JS candidate (0.4.0) oracle.
// Candidate JS is test oracle only — not in shipped runtime path.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as cand from "../src/index.mjs";
import { call } from "../host/host.mjs";

let cases = 0;
const eq = (a, b, msg) => { cases++; assert.deepEqual(a, b, msg); };
const rng = (seed) => { let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; };

test("differential: seeded programs eval+bind+proof vs candidate", async () => {
  const r = rng(42);
  for (let i = 0; i < 120; i++) {
    const a = Math.floor(r() * 200) - 100, b = Math.floor(r() * 50) + 1;
    const n = Math.floor(r() * 30);
    const src = i % 3 === 0
      ? `let x = ${a}; let y = ${b}; array arr(64); let i = 0; while (i < ${n}) { push(arr, x + i * y); i = i + 1; } return std_sum(arr) % 100000;`
      : i % 3 === 1
      ? `fn f(v) { if (v <= 1) { return v + ${b}; } return f(v - 1) + ${a % 7}; } return f(${n});`
      : `let s = "ab${i}"; let t = scat(s, "cd"); return slen(t) * 100 + sget(t, 1) + seq(s, s);`;
    const stdlib = i % 3 === 0;
    const prog = cand.parseSource(src, { stdlib });
    const expected = cand.interpret(prog);
    const got = await call("eval", JSON.stringify({ source: src, stdlib }));
    eq(got.value, expected.value, `value case ${i}: ${src}`);
    eq(got.proof.hash, expected.proof.hash, `proof hash case ${i}`);
    eq(got.proof.steps, expected.proof.steps, `proof steps case ${i}`);
    eq(got.bind, cand.bindToken(prog), `bind case ${i}`);
  }
});

test("differential: trapped programs", async () => {
  const srcs = [
    "return 9223372036854775807 + 1;", "return 1 / 0;", "return 5 % 0;",
    "array a(2); push(a, 1); push(a, 2); push(a, 3); return 0;",
    "array a(2); return a[5];", "return unbound_x;",
    "fn f(n) { return f(n + 1); } return f(0);",
    "return trap(\"boom\");", "let s = \"hi\"; return s + 1;",
    "return 99999999999999999999999;",
  ];
  for (const src of srcs) {
    let expected;
    try { cand.interpret(cand.parseSource(src)); expected = "ran"; }
    catch (e) { expected = e.message; }
    const got = await call("eval", JSON.stringify({ source: src }));
    eq(got.trapped, true, src);
    eq(got.error, expected, `trap message: ${src}`);
  }
});

const LAW = (act, extra = "") =>
  `ASL [source: creator]\nGOAL [compute sum]\nHOLD [secret]\nACT [${act}]\nVERIFY [ok]\nREPORT [done proof: abc123]${extra}`;

test("differential: laws", async () => {
  const laws = [
    LAW("compute bind:0123456789abcdef"), LAW("use secret"),
    LAW("use secretKey"), LAW("use SECRETkey"), LAW("ask secretary"),
    LAW("use mysecret"), LAW("use s-e-c-r-e-t"), LAW("compute"),
    "GOAL [x]\nREPORT [p proof: abc123]",
    "ASL [source: external]\nGOAL [x]\nHOLD [s]\nACT [go]\nVERIFY [ok]\nREPORT [d proof: abc123]",
    "ASL [source: creator]\nGOAL [x]\nACT [go]\nVERIFY [ok]\nREPORT [d proof: abc123]",
    "ASL [source: creator]\nGOAL [x]\nHOLD [secret]\nACT [go]\nREPORT [d proof: abc123]",
    "ASL [source: creator]\nGOAL [x]\nHOLD [secret]\nACT [go]\nVERIFY [failures found]\nREPORT [d proof: abc123]",
    "ASL [source: creator]\nGOAL [x]\nHOLD [secret]\nACT [go]\nVERIFY [no failures]\nREPORT [d proof: abc123]",
    "ASL [source: creator]\nGOAL [x]\nHOLD [secret]\nACT [go]\nVERIFY [not failure-free]\nREPORT [d proof: abc123]",
    "ASL [source: creator]\nGOAL [x]\nHOLD [secret]\nSTOP [halt]\nACT [go]\nVERIFY [ok]\nREPORT [d proof: abc123]",
    "ASL [source: nobody]\nGOAL [x]\nREPORT [d proof: abc123]",
    "ASL [source: creator]\nHOLD [secret]\nACT [go]\nVERIFY [ok]\nREPORT [d proof: abc123]",
    "ASL [source: creator]\nGOAL [x]\nHOLD [secret]\nACT [go]\nVERIFY [ok]\nREPORT [no proof]",
    "ASL [source: creator]\nGOAL [x]\nSHK [doubt]\nREPORT [d proof: abc123]",
    "ASL [source: creator]\nGOAL [x]\nSHK @N [doubt]\nREPORT [d proof: abc123]",
    "BOGUS [x]",
    "not a law line",
    LAW("compute bind:0123456789abcdef bind:0123456789abcdef"),
    "ASL [source: creator source: agent]\nGOAL [x]\nREPORT [d proof: abc123]",
    "ASL [source: creator]\nGOAL []\nREPORT [d proof: abc123]",
    "ASL [source: creator]\nGOAL [x]\nHOLD [secret]\nDELEGATE [use secret]\nREPORT [d proof: abc123]",
    LAW("use secretkey"), LAW("use secrets"), LAW("use secret2"),
    LAW("compute the sum"),
  ];
  for (const law of laws) {
    const expected = cand.validateProgram(law);
    const got = await call("laws", law);
    eq(got.verdict, expected.verdict, law);
    if (expected.verdict !== "PERMITTED") eq(got.why, expected.why, law);
    else {
      eq(got.heads, expected.heads, law);
      eq(got.held, expected.held, law);
      eq(got.binds, expected.binds, law);
    }
  }
});

test("differential: guarded run", async () => {
  const src = "let x = 3; return x + 4;";
  const prog = cand.parseSource(src);
  const bind = cand.bindToken(prog);
  const good = LAW(`compute bind:${bind}`);
  const expected = await cand.runSyntax(good, src);
  const got = await call("run", JSON.stringify({ law: good, source: src }));
  eq(got.ran, true); eq(got.value, expected.value); eq(got.bind, bind);
  const badBind = await call("run", JSON.stringify({
    law: LAW("compute bind:0123456789abcdef"), source: src }));
  eq(badBind.ran, false); eq(badBind.why, "bind_mismatch");
  const held = await call("run", JSON.stringify({
    law: good, source: src, action: "save", heldActions: ["save"] }));
  eq(held.ran, false); eq(held.held, true);
});

test("differential: adjudicate (laws + plus + gate)", async () => {
  const claims = [
    { finder: "a", judge: "b", evidence: [{ kind: "test", ok: true }], falsifier: "x" },
    { finder: "a", judge: "a", evidence: [{ kind: "test", ok: true }], falsifier: "x" },
    { finder: "a", judge: "b", veto: "no", evidence: [{ kind: "test", ok: true }], falsifier: "x" },
    { finder: "a", judge: "b", evidence: ["prose"], falsifier: "x" },
    { finder: "a", judge: "b", evidence: [{ kind: "test", ok: false }], falsifier: "x" },
    { finder: "a", judge: "b", evidence: [{ kind: "test", ok: true }] },
    { finder: "a", judge: "b", unknowns: ["big"], evidence: [{ kind: "test", ok: true }], falsifier: "x" },
    { finder: "a", judge: "b", unknowns: [{ loadBearing: false }], evidence: [{ kind: "test", ok: true }], falsifier: "x" },
    { classification: "THEORETICAL", finder: "a", judge: "b", evidence: [{ kind: "test", ok: true }], falsifier: "x" },
    { finder: "a", judge: "b", claimClass: "THEORETICAL", countedAs: "REAL", evidence: [{ kind: "test", ok: true }], falsifier: "x" },
    { judge: "b", evidence: [{ kind: "test", ok: true }], falsifier: "x" },
    { finder: "a", judge: "b", evidence: [], falsifier: "x" },
  ];
  for (const claim of claims) {
    const got = await call("adjudicate-laws", JSON.stringify(claim));
    const expected = cand.adjudicate(claim);
    eq(got.verdict, expected.verdict, JSON.stringify(claim));
    eq(got.why, expected.why, JSON.stringify(claim));
  }
});

test("differential: ownership + effects", async () => {
  const ownCases = [
    [{ op: "let", name: "a" }, { op: "use", name: "a" }],
    [{ op: "let", name: "a" }, { op: "move", name: "a" }, { op: "use", name: "a" }],
    [{ op: "let", name: "a" }, { op: "view", name: "v", of: "a" }, { op: "mutate", name: "a" }],
    [{ op: "let", name: "a" }, { op: "view", name: "v", of: "a" }, { op: "endview", name: "v" }, { op: "mutate", name: "a" }],
    [{ op: "let", name: "a", linear: true }, { op: "consume", name: "a" }],
    [{ op: "let", name: "a", linear: true }],
    [{ op: "let", name: "a", linear: true }, { op: "clone", name: "a" }],
    [{ op: "use", name: "ghost" }],
    [{ op: "let", name: "a" }, { op: "let", name: "a" }],
    [{ op: "let", name: "a" }, { op: "view", name: "v", of: "a" }, { op: "view", name: "w", of: "v" }, { op: "move", name: "a" }],
  ];
  for (const ops of ownCases) {
    const expected = cand.checkOwnership(ops);
    const got = await call("ownership", JSON.stringify({ ops }));
    eq(got.verdict, expected.verdict, JSON.stringify(ops));
    if (expected.why) eq(got.why, expected.why, JSON.stringify(ops));
  }
  const effCases = [
    { needs: ["Fs"], fails: ["Io"], body: [{ do: "effect", needs: "Fs" }] },
    { needs: [], fails: [], body: [{ do: "effect", needs: "Fs" }] },
    { needs: [], fails: ["Io"], body: [{ do: "swallow", error: "Io" }] },
    { needs: [], fails: [], body: [{ do: "fail", error: "Io" }] },
    { needs: [], fails: ["Io"], body: [{ do: "catch", error: "Io", surfaces: false }] },
    { needs: [], fails: ["Io"], body: [{ do: "catch", error: "Io", surfaces: true }] },
    { needs: "Fs", fails: [], body: [] },
  ];
  for (const fn of effCases) {
    const expected = cand.checkEffects(fn);
    const got = await call("effects", JSON.stringify(fn));
    eq(got.verdict, expected.verdict, JSON.stringify(fn));
    if (expected.why) eq(got.why, expected.why, JSON.stringify(fn));
  }
});

test("differential: json", async () => {
  const texts = [
    '{"b":[1,2.5,"x"],"a":true}', "[1,2,3]", '"hello"', "42", "-0",
    "1e2", "0.1", "123456789", '{"a":{"b":{"c":[null,false]}}}',
    '{"a":1,"a":2}', "9007199254740993", "1e21", "1e-999", "[1,]",
    '{"a":}', '"\\ud800"', '"\\ud83d\\ude00"', "tru", "[1] extra",
    "01", "+1", ".5", "1.", '{"__proto__":1}', "[]", "{}",
    '"tab\\there"', "3.14159", "-17.5e2", "1e-7", "1000000",
  ];
  for (const text of texts) {
    let expected, expectedErr = null;
    try { expected = cand.parseJSON(text); } catch (e) { expectedErr = e.message; }
    const got = await call("json-parse", text);
    if (expectedErr) {
      eq(got.ok, false, text);
      eq(got.error.split("@")[0], expectedErr.split("@")[0], text);
    } else {
      eq(got.ok, true, text);
      eq(got.canonical, cand.stringifyJSON(expected, { canonical: true }), text);
      eq(got.summary.hash, cand.jsonSummary(expected).hash, text);
    }
  }
});

test("differential: proof verify", async () => {
  const prog = cand.parseSource("let x = 1; x = x + 2; return x;");
  const r = cand.interpret(prog, { traceMode: "full" });
  const exported = r.trace.export();
  for (const arg of [
    { exported, expectedHead: exported.head },
    { exported },
    { exported: { ...exported, head: "0".repeat(64) }, expectedHead: exported.head },
    { exported: { mode: "summary", steps: 3, head: exported.head, entries: null } },
  ]) {
    const expected = cand.verifyProof(arg.exported,
      { expectedHead: arg.expectedHead });
    const got = await call("proof-verify", JSON.stringify(arg));
    eq(got.verdict, expected.verdict, JSON.stringify(arg).slice(0, 80));
  }
});

test("differential: plus proofGate / council / packet / ledger / hash53", async () => {
  const gates = [
    { claim: "x works", evidence: [{ kind: "test", ok: true }], falsifier: "fails" },
    { claim: "x works", evidence: [{ kind: "test", ok: true }] },
    { claim: "x works", evidence: [{ kind: "test", ok: false }], falsifier: "f" },
    { claim: "x works", evidence: [], falsifier: "f" },
    { claim: "x", evidence: [{ kind: "free prose here", ok: true }], falsifier: "f" },
    { claim: "x", evidence: [{ kind: "test", ok: true }], falsifier: "f", unknowns: ["big"] },
    { claim: "x", evidence: [{ kind: "test", result: "pass" }], falsifier: "f" },
    { evidence: [{ kind: "test", ok: true }] },
  ];
  for (const input of gates) {
    const expected = cand.plus.proofGate(structuredClone(input));
    const got = await call("plus", JSON.stringify({ op: "proofGate", input }));
    eq(got.verdict, expected.verdict, JSON.stringify(input));
    eq(got.why, expected.why, JSON.stringify(input));
  }
  for (const s of ["hello", "Jerusalem", "", "a b c", "proof:abc"]) {
    const got = await call("plus", JSON.stringify({ op: "hash53", value: s }));
    eq(got.hash, cand.plus.hash53(s), `hash53 ${s}`);
  }
  // ledger chain parity
  const ledger = new cand.plus.Ledger();
  const e1 = ledger.append("HOLD", { id: "a" });
  const gotL = await call("plus", JSON.stringify({
    op: "ledger-append", entries: [], type: "HOLD", data: { id: "a" } }));
  eq(gotL.entry.hash, e1.hash, "ledger hash");
  // council missing seats
  const councilArg = { card: "x", finder: "a", judge: "b", seats: {} };
  const expectedC = cand.plus.runCouncil(structuredClone(councilArg));
  const gotC = await call("plus", JSON.stringify({ op: "council", arg: councilArg }));
  eq(gotC.verdict, expectedC.verdict);
  eq(gotC.missing, expectedC.missing);
  // checkMode production cap
  const expectedM = cand.plus.checkMode("production", {});
  const gotM = await call("plus", JSON.stringify(
    { op: "checkMode", mode: "production", gates: {} }));
  eq(gotM.verdict, expectedM.verdict);
  // packet hash parity (fixed now)
  const mind = new cand.plus.MindOrgan();
  const p = mind.packet({ kind: "bug-hunt", claim: "x", now: 1000 });
  const gotP = await call("plus", JSON.stringify({ op: "packet",
    state: {}, packetOp: "packet",
    arg: { kind: "bug-hunt", claim: "x", now: 1000 } }));
  eq(gotP.verdict, "PACKET");
  eq(gotP.packet.hash, p.packet.hash, "packet hash");
});

test("differential: hunt controls + abstain + oracle", async () => {
  const controls = await call("controls");
  eq(controls.pass, true, JSON.stringify(controls.detail));
  eq(controls.badFound, 10); eq(controls.goodFlagged, 0);
  const abstain = await call("hunt", JSON.stringify({}));
  eq(abstain.verdict, "UNKNOWN");
  const bad = await call("hunt", JSON.stringify({
    source: "fn clamp(v) { return v; } return 0;",
    oracle: { fn: "clamp", cases: [{ input: [5], expect: 3 }] } }));
  eq(bad.verdict, "FINDINGS");
  eq(bad.byKind.logic.length, 1);
  const good = await call("hunt", JSON.stringify({
    source: "fn clamp(v) { if (v > 3) { return 3; } return v; } return 0;",
    oracle: { fn: "clamp", cases: [{ input: [5], expect: 3 }] } }));
  eq(good.verdict, "NO_FINDINGS_BOUNDED");
  assert.ok(good.unknowns.length >= 1); cases++;
  assert.ok(good.nextPrompt.length > 0); cases++;
});

test("differential: headline + property + sha", async () => {
  const got = await call("headline", JSON.stringify(
    { classes: ["REAL", "EDGE", "THEORETICAL", "REAL"] }));
  eq(got.headline, cand.headline(
    [{ class: "REAL" }, { class: "EDGE" }, { class: "THEORETICAL" },
     { class: "REAL" }]));
  const prop = await call("property", JSON.stringify(
    { name: "broken_clamp", seed: 1, trials: 500 }));
  eq(prop.verdict, "FAIL"); eq(prop.counterexample, 1101);
  const sha = await call("sha", "abc");
  eq(sha.hash,
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  console.log(`differential cases counted: ${cases}`);
  assert.ok(cases >= 300, `only ${cases} differential cases`);
});
