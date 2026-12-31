import { test } from "node:test";
import assert from "node:assert/strict";
import { createPlus, proofGate, runCouncil, checkMode, CLASSIFICATION, SEATS, MODES } from "../src/plus/index.mjs";

const proof = { for: "save", claim: "x works", evidence: [{ kind: "test", ok: true }], falsifier: "x fails" };

test("classification: library/upgrade organ, not a language", () => {
  assert.equal(CLASSIFICATION.isLanguage, false);
  assert.match(CLASSIFICATION.kind, /organ/);
});
test("proof gate: evidence+falsifier PASS; no evidence UNJUDGED; no falsifier WARN", () => {
  assert.equal(proofGate(proof).verdict, "PASS");
  assert.equal(proofGate({ claim: "c" }).verdict, "UNJUDGED");
  assert.equal(proofGate({ claim: "c", evidence: [{ kind: "t", ok: true }] }).verdict, "WARN");
  assert.equal(proofGate({ ...proof, evidence: [{ kind: "refutation" }] }).verdict, "FAIL");
});
test("UNKNOWN never averaged into PASS", () => {
  assert.equal(proofGate({ ...proof, unknowns: [{ question: "device?" }] }).verdict, "UNKNOWN");
  const p = createPlus(); const u = p.unknowns.add({ question: "phone fps?" });
  assert.equal(u.mature, false); assert.equal(p.unknowns.abstain("phone fps?").verdict, "UNKNOWN");
});
test("HOLD detains until PASS proof releases", () => {
  const p = createPlus(); p.detention.hold("scene", { v: 1 }, "unproven");
  assert.throws(() => p.detention.pass("scene"), /HELD/);
  assert.equal(p.detention.release("scene", { claim: "c" }).held, true);
  assert.equal(p.detention.release("scene", { ...proof, for: "scene" }).held, true); // unrelated to reason
  assert.equal(p.detention.release("scene", { ...proof, for: "scene", addresses: "unproven" }).held, false);
  assert.deepEqual(p.detention.pass("scene"), { v: 1 });
});
test("guard: failed proof => action NOT run; PASS => runs", async () => {
  const p = createPlus(); let ran = 0;
  const bad = await p.guard("save", () => ran++, () => ({ claim: "valid" }));
  assert.equal(bad.ran, false); assert.equal(ran, 0);
  const again = await p.guard("save", () => ran++, () => ({ claim: "valid" })); // re-guard held action must not crash
  assert.equal(again.ran, false); assert.equal(ran, 0);
  const good = await p.guard("save", () => ++ran, () => proof); // same action: PASS releases HOLD, then runs
  assert.equal(good.ran, true); assert.equal(ran, 1); assert.equal(p.detention.isHeld("save"), false);
});
test("bug hunt: split headline, theoretical uncounted, dedupe, vote cannot promote", () => {
  const h = createPlus().hunt;
  h.submit({ id: "1", rootCause: "a", finder: "f" });
  h.submit({ id: "2", rootCause: "a", finder: "g" });
  h.submit({ id: "3", rootCause: "b", finder: "f" });
  h.submit({ id: "4", rootCause: "c", finder: "f" });
  assert.equal(h.vote("3").promoted, false);
  h.reproduce("1", { by: "r", ok: true, evidence: "repro log" });
  h.reproduce("4", { by: "r", ok: true, conditions: "edge", evidence: "repro log", edgeCondition: "cold cache" });
  const f = h.funnel();
  assert.equal(f.headline, "1 REAL + 1 EDGE + 1 hypotheses");
  assert.equal(f.reconciles, true); assert.equal(f.claimed, 4);
});
test("finder != judge and patcher != verifier enforced", () => {
  const h = createPlus().hunt;
  h.submit({ id: "1", rootCause: "a", finder: "f" });
  assert.equal(h.reproduce("1", { by: "f", ok: true, evidence: "repro log" }).ok, false);
  h.reproduce("1", { by: "r", ok: true, evidence: "repro log" }); h.fix("1", { by: "patcher", evidence: "patch + regression" });
  assert.equal(h.reverify("1", { by: "patcher", ok: true, evidence: "repro now passes" }).reverified, false);
  assert.equal(h.reverify("1", { by: "refuter", ok: true, evidence: "repro now passes" }).reverified, true);
});
test("controls fail => hunt verdict UNKNOWN, count discarded", () => {
  const h = createPlus().hunt;
  h.submit({ id: "1", rootCause: "a", finder: "f" }); h.reproduce("1", { by: "r", ok: true, evidence: "repro log" });
  h.runControls([{ id: "b", kind: "bad", detect: () => false }, { id: "g", kind: "good", detect: () => true }]);
  assert.equal(h.funnel().verdict, "UNKNOWN");
});
test("council: missing seat UNKNOWN, veto beats majority, finder==judge veto", () => {
  const allPass = Object.fromEntries(SEATS.map(s => [s.id, { verdict: "PASS", proof: { for: s.id, claim: "checked", evidence: [{ kind: "t", ok: true }], falsifier: "fails" } }]));
  assert.equal(runCouncil({ card: "c", finder: "f", judge: "j", seats: allPass }).verdict, "PASS");
  assert.equal(runCouncil({ card: "c", finder: "f", judge: "j", seats: { modder: { verdict: "PASS" } } }).verdict, "UNKNOWN");
  assert.equal(runCouncil({ card: "c", finder: "f", judge: "j", seats: { ...allPass, ebi: { verdict: "PASS", veto: "claim inflation" } } }).verdict, "FAIL");
  assert.equal(runCouncil({ card: "c", finder: "x", judge: "x", seats: allPass }).verdict, "FAIL");
  const d = runCouncil({ card: "c", finder: "f", judge: "j", seats: { ...allPass, modder: { verdict: "WARN", dissent: "scope creep" } } });
  assert.ok(d.dissent.some(x => x.text === "scope creep"));
});
test("modes: all 7 present; production unmet = UNJUDGED-owner-eye, never self-declared", () => {
  assert.deepEqual(Object.keys(MODES).sort(), ["apk", "bug-hunt", "business", "language", "production", "singularity", "unknown-resolve"]);
  assert.equal(checkMode("production", { "artifact-verified": true }).verdict, "UNJUDGED-owner-eye");
  assert.equal(checkMode("nope").verdict, "UNKNOWN");
});
test("ledger tamper detected", () => {
  const p = createPlus(); p.ledger.append("A", { n: 1 });
  assert.equal(p.ledger.verify().ok, true);
  p.ledger.entries[1].data.n = 999;
  assert.equal(p.ledger.verify().ok, false);
});
test("singularity leash: cap stops, owner gates park", () => {
  const p = createPlus();
  assert.equal(p.nextPrompt({ cycle: 5, cap: 5 }).stop, true);
  assert.deepEqual(p.nextPrompt({ ownerGates: ["push repo"] }).parked, ["push repo"]);
  p.unknowns.add({ question: "q?", next: "search docs" });
  assert.match(p.nextPrompt({}).prompt, /Resolve UNKNOWN/);
});
test("regression: state guards — no resurrect, no downgrade, fixed stands", () => {
  const h = createPlus().hunt;
  h.submit({ id: "A", rootCause: "a", finder: "f" }); h.refute("A", { by: "r", killed: true, reason: "not a bug" });
  assert.equal(h.reproduce("A", { by: "r2", ok: true, evidence: "repro log" }).ok, false);
  h.submit({ id: "B", rootCause: "b", finder: "f" }); h.reproduce("B", { by: "r", ok: true, evidence: "repro log" });
  assert.equal(h.reproduce("B", { by: "r2", ok: true, conditions: "edge" }).ok, false);
  h.fix("B", { by: "p", evidence: "patch + regression" }); assert.equal(h.refute("B", { by: "r", killed: true, reason: "not a bug" }).killed, false);
});
test("refuter R1: manual HOLD not bypassed; PASS guard releases then runs", async () => {
  const p = createPlus(); let ran = 0;
  p.detention.hold("save", null, "detained");
  const bad = await p.guard("save", () => ran++, () => ({ claim: "c" }));
  assert.equal(bad.ran, false); assert.equal(ran, 0);
  const good = await p.guard("save", () => ++ran, () => proof); // manual HOLD: guard PASS must NOT release (compare REAL-3)
  assert.equal(good.ran, false); assert.equal(ran, 0); assert.equal(p.detention.isHeld("save"), true);
  p.detention.hold("x", 42); assert.equal(p.detention.release("x", { verdict: "PASS" }).held, true); // forged verdict, unbound
});
test("refuter R2: no controls = UNKNOWN; controls locked, need 5+5 seeds", () => {
  const h = createPlus().hunt;
  assert.equal(h.funnel().verdict, "UNKNOWN");
  const few = createPlus().hunt;
  assert.equal(few.runControls([{ kind: "bad", detect: () => true }]).pass, false);
  h.runControls([...Array(5)].map((_, i) => ({ id: "b" + i, kind: "bad", detect: () => false }))
    .concat([...Array(5)].map((_, i) => ({ id: "g" + i, kind: "good", detect: () => false }))));
  assert.equal(h.funnel().verdict, "UNKNOWN");
  assert.equal(h.runControls([]).rerunDenied, true);
});
test("refuter R3+E3: identity required, strict types, valid evidence", () => {
  const h = createPlus().hunt;
  h.submit({ id: "1", rootCause: "a", finder: "f" });
  assert.equal(h.reproduce("1", { ok: true, evidence: "repro log" }).ok, false);
  assert.equal(h.reproduce("1", { by: "r", ok: "false" }).ok, false);
  assert.equal(h.reproduce("1", { by: "r", ok: true, conditions: "EDGE" }).ok, false);
  assert.equal(proofGate({ claim: "c", evidence: [null], falsifier: "f" }).verdict, "UNJUDGED");
  assert.equal(proofGate({ claim: "c", evidence: "ran", falsifier: "f" }).verdict, "UNJUDGED");
});
test("refuter E4: checkMode prototype-safe; dissent caps WARN", async () => {
  assert.equal(checkMode("constructor", {}).verdict, "UNKNOWN");
  assert.equal(checkMode("__proto__", {}).verdict, "UNKNOWN");
  const p = createPlus();
  await assert.rejects(p.guard("boom", () => { throw new Error("x"); }, () => ({ ...proof, for: "boom" })));
  assert.ok(p.ledger.entries.some(e => e.type === "GUARD_FAILED"));
});
test("re-verifier EDGE: copies, check-throw held+ledgered, controls crash locked", async () => {
  const h = createPlus().hunt;
  const c = h.runControls([{ kind: "bad", detect: () => { throw new Error("boom"); } }]);
  assert.equal(c.pass, false); c.pass = true;
  assert.equal(h.funnel().verdict, "UNKNOWN"); // mutating returned copy cannot unlock
  assert.equal(h.runControls([]).rerunDenied, true);
  const p = createPlus();
  const r = await p.guard("save", () => 1, () => { throw new Error("nope"); });
  assert.equal(r.ran, false); assert.equal(r.verdict, "UNKNOWN");
  assert.ok(p.ledger.entries.some(e => e.type === "GUARD_CHECK_FAILED"));
  const r2 = await p.guard("save2", () => 1, async () => { throw new Error("async nope"); });
  assert.equal(r2.ran, false);
});

test("cycle1 REAL1: identity spoof case/space/type/fullwidth defeated", () => {
  const h = createPlus().hunt;
  h.submit({ id: "1", rootCause: "a", finder: "Alice" });
  assert.equal(h.reproduce("1", { by: " alice ", ok: true, evidence: "repro log" }).ok, false);
  assert.equal(h.reproduce("1", { by: "ＡＬＩＣＥ", ok: true, evidence: "repro log" }).ok, false);
  assert.equal(h.reproduce("1", { by: 123, ok: true, evidence: "repro log" }).ok, false);
  assert.equal(h.refute("1", { by: "ALICE", killed: true, reason: "not a bug" }).killed, false);
  h.reproduce("1", { by: "Bob", ok: true, evidence: "repro log" }); h.fix("1", { by: "Patcher", evidence: "patch + regression" });
  assert.equal(h.reverify("1", { by: " patcher ", ok: true, evidence: "repro now passes" }).reverified, false);
  assert.throws(() => h.submit({ id: " 1 ", rootCause: "z", finder: "x" }), /duplicate/);
});
test("cycle1 REAL2+4: council needs finder+judge; production/mode booleans capped", () => {
  const allPass = Object.fromEntries(SEATS.map(s => [s.id, { verdict: "PASS", proof: { for: s.id, claim: "checked", evidence: [{ kind: "t", ok: true }], falsifier: "fails" } }]));
  assert.equal(runCouncil({ card: "c", seats: allPass }).verdict, "FAIL");
  assert.equal(runCouncil({ card: "c", finder: "Alice", judge: " alice ", seats: allPass }).verdict, "FAIL");
  const allTrue = Object.fromEntries(MODES.production.map(g => [g, true]));
  assert.equal(checkMode("production", allTrue).verdict, "UNJUDGED-owner-eye");
  assert.equal(checkMode("bug-hunt", Object.fromEntries(MODES["bug-hunt"].map(g => [g, true]))).verdict, "WARN");
  const evidenced = Object.fromEntries(MODES["bug-hunt"].map(g => [g, { ...proof, for: g }]));
  assert.equal(checkMode("bug-hunt", evidenced).verdict, "PASS");
});
test("cycle1 REAL5+6+7: zero funnel UNKNOWN; dedupe variants; unique seeds", () => {
  const seeds = [...Array(5)].map((_, i) => ({ id: "b" + i, kind: "bad", detect: () => true }))
    .concat([...Array(5)].map((_, i) => ({ id: "g" + i, kind: "good", detect: () => false })));
  const empty = createPlus().hunt; empty.runControls(seeds);
  assert.equal(empty.funnel().verdict, "UNKNOWN");
  const h = createPlus().hunt;
  h.submit({ id: "1", title: "Save Loses Garment", rootCause: "Serializer Skip", finder: "f" });
  assert.equal(h.submit({ id: "2", rootCause: " serializer  skip ", finder: "g" }).state, "deduped");
  assert.notEqual(h.submit({ id: "3", title: "save loses garment", rootCause: "other", finder: "g" }).state, "deduped"); // same title, diff root = diff bug (cycle6 EDGE)
  assert.throws(() => h.submit({ id: "4", rootCause: "  ", finder: "g" }), /rootCause/);
  const same = { id: "s", kind: "bad", detect: () => true };
  const dup = createPlus().hunt;
  assert.equal(dup.runControls([same, same, same, same, same,
    ...[...Array(5)].map((_, i) => ({ id: "g" + i, kind: "good", detect: () => false }))]).pass, false);
  const noId = createPlus().hunt;
  assert.equal(noId.runControls([...Array(5)].map(() => ({ kind: "bad", detect: () => true }))
    .concat([...Array(5)].map(() => ({ kind: "good", detect: () => false })))).pass, false);
});
test("cycle1 EDGE: ledger truncation vs external head; proof claim required", () => {
  const p = createPlus(); const head = p.ledger.head();
  p.ledger.entries.pop();
  assert.equal(p.ledger.verify().ok, true); // self-chain alone cannot see truncation (bound)
  assert.equal(p.ledger.verify(head).ok, false);
  assert.equal(proofGate({ evidence: [{ kind: "t" }], falsifier: "f" }).verdict, "UNJUDGED");
});

test("cycle3 refuter P1-P11: cell identity, empty reason, proof binding, punct dedupe, async controls, refutation kinds", async () => {
  const p = createPlus(); let ran = 0;
  p.detention.hold("save", null, "detained");
  assert.equal((await p.guard(" Save ", () => ran++, () => proof)).ran, false); assert.equal(ran, 0);
  assert.throws(() => createPlus().detention.hold("x", 1, "  "), /reason/);
  assert.equal((await createPlus().guard("delete-db", () => 1,
    () => ({ claim: "weather sunny", evidence: [{ kind: "test" }], falsifier: "rain" }))).ran, false);
  assert.equal(checkMode("bug-hunt", Object.fromEntries(MODES["bug-hunt"].map(g => [g, proof]))).verdict, "WARN");
  const h = createPlus().hunt;
  h.submit({ id: "1", rootCause: "serializer-skip", finder: "f" });
  assert.equal(h.submit({ id: "2", rootCause: "serializer skip!", finder: "g" }).state, "deduped");
  const asyncCtl = createPlus().hunt;
  assert.equal(asyncCtl.runControls([...Array(5)].map((_, i) => ({ id: "b" + i, kind: "bad", detect: async () => false }))
    .concat([...Array(5)].map((_, i) => ({ id: "g" + i, kind: "good", detect: () => false })))).pass, false);
  assert.equal(proofGate({ claim: "c", evidence: [{ kind: "refutation!" }], falsifier: "f" }).verdict, "FAIL");
  assert.equal(proofGate({ claim: "c", evidence: [{ kind: "counterexample" }], falsifier: "f" }).verdict, "FAIL");
  const zero = createPlus().hunt; zero.submit({ id: "1", rootCause: "a", finder: "f" });
  zero.runControls([...Array(5)].map((_, i) => ({ id: "b" + i, kind: "bad", detect: () => true }))
    .concat([...Array(5)].map((_, i) => ({ id: "g" + i, kind: "good", detect: () => false }))));
  assert.equal(zero.funnel().verdict, "WARN");
  const allPass = Object.fromEntries(SEATS.map(s => [s.id, { verdict: "PASS", proof: { for: s.id, claim: "checked", evidence: [{ kind: "t", ok: true }], falsifier: "fails" } }]));
  assert.equal(runCouncil({ card: "c", finder: "f", judge: "j", seats: Object.create(allPass) }).verdict, "FAIL"); // inherited seats never trusted (S8, stronger than UNKNOWN)
  assert.equal(runCouncil({ card: "c", finder: "f", judge: "j", seats: { ...allPass, extra: { verdict: "PASS", veto: "x" } } }).verdict, "FAIL");
  const q = createPlus(); q.detention.hold("y", { fn: () => {} }, "r");
  assert.equal(q.detention.release("y", { ...proof, for: "y", addresses: "r" }).held, false);
});

test("cycle5 refuter REALs: invalid action, failure evidence, finder reverify, cardless council", async () => {
  const p = createPlus(); let ran = 0;
  assert.equal((await p.guard(null, () => ran++, () => proof)).ran, false);
  assert.equal((await p.guard("!!!", () => ran++, () => ({ ...proof, for: "???" }))).ran, false);
  assert.equal(ran, 0);
  assert.equal(proofGate({ claim: "c", evidence: [{ kind: "test", ok: false }], falsifier: "f" }).verdict, "FAIL");
  assert.equal(proofGate({ claim: "c", evidence: [{ kind: "test-failure" }], falsifier: "f" }).verdict, "FAIL");
  assert.equal(proofGate({ claim: "c", evidence: [{ kind: "refutations" }], falsifier: "f" }).verdict, "FAIL");
  const h = createPlus().hunt;
  h.submit({ id: "1", rootCause: "r", finder: "alice" });
  h.reproduce("1", { by: "bob", ok: true, evidence: "repro log" }); h.fix("1", { by: "carol", evidence: "patch + regression" });
  assert.equal(h.reverify("1", { by: "alice", ok: true, evidence: "repro now passes" }).reverified, false);
  const allPass = Object.fromEntries(SEATS.map(s => [s.id, { verdict: "PASS", proof: { for: s.id, claim: "checked", evidence: [{ kind: "t", ok: true }], falsifier: "fails" } }]));
  assert.equal(runCouncil({ finder: "a", judge: "b", seats: allPass }).verdict, "UNKNOWN");
  // punct-distinct actions; origin spoof; leash malformed
  const q = createPlus(); q.detention.hold("delete-user", null, "freeze");
  assert.equal((await q.guard("delete user", () => 1, () => ({ ...proof, for: "delete user" }))).ran, true);
  const r = createPlus(); r.detention.hold("save", null, "owner freeze", "guard");
  assert.equal((await r.guard("save", () => 1, () => proof)).ran, false);
  assert.equal(createPlus().nextPrompt({ cycle: NaN, cap: 5 }).stop, true);
  assert.equal(createPlus().nextPrompt({ ownerGates: 123 }).stop, true);
});

test("cycle7 refuter 2 REAL: sparse evidence, failure shapes; controls crash-lock; unknown matures", async () => {
  assert.equal(proofGate({ claim: "c", evidence: [,,], falsifier: "f" }).verdict, "UNJUDGED");
  assert.equal(proofGate({ claim: "c", evidence: [{ kind: "test", passed: false }], falsifier: "f" }).verdict, "FAIL");
  assert.equal(proofGate({ claim: "c", evidence: [{ kind: "error" }], falsifier: "f" }).verdict, "FAIL");
  assert.equal(proofGate({ claim: "c", evidence: [{ kind: "test", detail: "FAILED" }], falsifier: "f" }).verdict, "UNJUDGED"); // detail prose out of contract (S5 structured-only)
  const p = createPlus();
  assert.equal((await p.guard("save", () => 1, () => ({ ...proof, evidence: [,,] }))).ran, false);
  const h = createPlus().hunt;
  assert.equal(h.runControls(new Array(10)).pass, false);
  assert.equal(h.runControls([]).rerunDenied, true);
  const u = createPlus().unknowns;
  assert.equal(u.add({ question: "phone fps?" }).mature, false);
  assert.equal(u.add({ question: "Phone FPS?", reason: "r", searched: "s", next: "n", cost: "c", expiry: "e" }).mature, true);
  assert.equal(u.abstain("phone fps").mature, true);
  const h2 = createPlus().hunt;
  h2.submit({ id: "1", title: "Crash on save", rootCause: "serializer", finder: "f" });
  assert.notEqual(h2.submit({ id: "2", title: "Crash on save", rootCause: "gpu driver", finder: "g" }).state, "deduped");
});

test("cycle9 failure vocabulary + negation; submit validation order", async () => {
  for (const ev of [{ kind: "timeout" }, { kind: "crash" },
      { kind: "test", passed: 0 }, { kind: "test", failures: 3 }, { kind: "test", exitCode: 1 },
      { kind: "test", conclusion: "failure" }, { kind: "test", ok: "false" }, { kind: "test", status: 404 },
      { kind: "not-passed" }])
    assert.equal(proofGate({ claim: "c", evidence: [ev], falsifier: "f" }).verdict, "FAIL", JSON.stringify(ev));
  for (const ev of [{ kind: "test", failures: 0 }, { kind: "test", exitCode: 0 }])
    assert.equal(proofGate({ claim: "c", evidence: [{ ok: true, ...ev }], falsifier: "f" }).verdict, "PASS", JSON.stringify(ev));
  const h = createPlus().hunt;
  assert.throws(() => h.submit({ id: "1", title: 123, rootCause: "r", finder: "f" }));
  assert.equal(h.submit({ id: "1", title: "t", rootCause: "r", finder: "f" }).state, "claimed"); // id not burned
});

test("cycle11 affirmative evidence contract closes synonym chase", async () => {
  for (const d of ["segfault", "tests incomplete", "anything at all"]) // negated-success now FAIL (S4), not UNJUDGED
    assert.equal(proofGate({ claim: "c", evidence: [{ kind: "test", detail: d }], falsifier: "f" }).verdict, "UNJUDGED", d);
  assert.equal(proofGate({ claim: "c", evidence: [{ kind: "test", ok: true, detail: "did not succeed" }], falsifier: "f" }).verdict, "UNJUDGED"); // S5 structured-only: detail prose out of contract, never PASS
  const p = createPlus();
  assert.equal((await p.guard("save", () => 1, () => ({ for: "save", claim: "c", evidence: [{ kind: "test", detail: "did not succeed" }], falsifier: "f" }))).ran, false);
  assert.equal(createPlus(null).name, "app");
  const hh = createPlus().hunt; hh.submit({ id: "x", rootCause: "r", finder: "f" }); assert.equal(hh.reproduce("x", null).ok, false);
});

test("cycle13 contradiction fields + unknown evidence keys", async () => {
  for (const ev of [{ kind: "test", ok: true, failed: true }, { kind: "test", ok: true, error: "boom" },
      { kind: "test", ok: true, exitCode: "1" }, { kind: "test", result: "not passed" },
      { kind: "test", ok: true, timeout: true }])
    assert.equal(proofGate({ claim: "c", evidence: [ev], falsifier: "f" }).verdict, "FAIL", JSON.stringify(ev));
  assert.equal(proofGate({ claim: "c", evidence: [{ kind: "test", ok: true, mystery: 1 }], falsifier: "f" }).verdict, "UNJUDGED");
  const p = createPlus();
  assert.equal((await p.guard("save", () => 1, () => ({ for: "save", claim: "c", evidence: [{ kind: "test", ok: true, failed: true }], falsifier: "f" }))).ran, false);
  const u = createPlus().unknowns; u.add({ question: "q?" });
  assert.equal(u.resolve("q?", "answered").resolved, true); assert.equal(u.open().length, 0);
});

test("cycle15 canonical evidence types; UNKNOWN reopen", async () => {
  for (const ev of [{ kind: "t", ok: true, failed: "true" }, { kind: "t", ok: true, exitCode: "-1" },
      { kind: "t", verdict: "pass", status: "skipped" }, { kind: "t", result: "pass", conclusion: "unknown" }])
    assert.equal(proofGate({ claim: "c", evidence: [ev], falsifier: "f" }).verdict, "UNJUDGED", JSON.stringify(ev));
  const u = createPlus().unknowns;
  u.add({ question: "q?", reason: "r", searched: "s", next: "n", cost: "c", expiry: "e" });
  u.resolve("q?", "answered"); assert.equal(u.open().length, 0);
  u.add({ question: "Q?", reason: "recurred" });
  assert.equal(u.open().length, 1);
});

test("cycle17 detention upgrade keeps value", async () => {
  const p = createPlus();
  await p.guard("act", () => 1, () => ({ claim: "c" }));
  assert.equal(p.detention.hold("act", { scene: 1 }, "manual freeze").upgraded, true);
  p.detention.release("act", { for: "act", addresses: "manual freeze", claim: "c", evidence: [{ kind: "t", ok: true }], falsifier: "f" });
  assert.deepEqual(p.detention.pass("act"), { scene: 1 });
});

test("specialist S1: evidence-bound lifecycle, EDGE named, second-judge refute", () => {
  const h = createPlus().hunt;
  h.submit({ id: "1", rootCause: "a", finder: "f" });
  assert.equal(h.reproduce("1", { by: "r", ok: true }).ok, false); // bare boolean dead
  assert.equal(h.reproduce("1", { by: "r", ok: true, evidence: "  " }).ok, false);
  assert.equal(h.reproduce("1", { by: "r", ok: true, evidence: "repro log" }).klass, "REAL");
  assert.equal(h.refute("1", { by: "r", killed: true, reason: "oops" }).killed, false); // reproducer alone
  assert.equal(h.fix("1", { by: "p" }).fixed, false);
  assert.equal(h.fix("1", { by: "p", evidence: "patch + regression" }).fixed, true);
  assert.equal(h.reverify("1", { by: "v", ok: true }).reverified, false);
  assert.equal(h.reverify("1", { by: "v", ok: false }).reverified, false); // reopen needs evidence
  assert.equal(h.reverify("1", { by: "v", ok: false, evidence: "still crashes" }).reverified, false);
  assert.equal(h.funnel().openReal, 1); assert.equal(h.funnel().settled, false);
  const e = createPlus().hunt; e.submit({ id: "1", rootCause: "a", finder: "f" });
  assert.equal(e.reproduce("1", { by: "r", ok: true, conditions: "edge", evidence: "log" }).ok, false); // unnamed edge
  assert.equal(e.reproduce("1", { by: "r", ok: true, conditions: "edge", evidence: "log", edgeCondition: "cold cache" }).klass, "EDGE");
  const q = createPlus().hunt; q.submit({ id: "1", rootCause: "a", finder: "f" });
  assert.equal(q.refute("1", { by: "r", killed: true }).killed, false); // reason always
});
test("specialist S2+S3: evidenced council; builtin executed controls", () => {
  const bare = Object.fromEntries(SEATS.map(s => [s.id, { verdict: "PASS" }]));
  const r = runCouncil({ card: "c", finder: "f", judge: "j", seats: bare });
  assert.equal(r.verdict, "WARN"); assert.equal(r.asserted.length, 5);
  const wrongFor = Object.fromEntries(SEATS.map(s => [s.id, { verdict: "PASS",
    proof: { for: "other", claim: "c", evidence: [{ kind: "t", ok: true }], falsifier: "f" } }]));
  assert.equal(runCouncil({ card: "c", finder: "f", judge: "j", seats: wrongFor }).verdict, "WARN");
  const p = createPlus(); const c = p.runBuiltinControls();
  assert.equal(c.pass, true); assert.ok(c.badFound >= 5 && c.goodCleared >= 5);
  assert.equal(c.source, "builtin-executed");
  assert.equal(p.runBuiltinControls().rerunDenied, true); // same lock
});
test("specialist S5+S6: guard failure re-HELDs; funnel open/settled", async () => {
  const p = createPlus();
  await assert.rejects(p.guard("save", () => { throw new Error("disk"); },
    () => ({ for: "save", claim: "c", evidence: [{ kind: "t", ok: true }], falsifier: "f" })));
  assert.equal(p.detention.isHeld("save"), true);
  let ran = 0;
  const good = await p.guard("save", () => ++ran,
    () => ({ for: "save", claim: "c", evidence: [{ kind: "t", ok: true }], falsifier: "f" }));
  assert.equal(good.ran, true); assert.equal(ran, 1);
  const h = createPlus().hunt;
  h.submit({ id: "1", rootCause: "a", finder: "f" });
  h.reproduce("1", { by: "r", ok: true, evidence: "log" }); h.runBuiltinControls?.();
  const p2 = createPlus(); p2.hunt.submit({ id: "1", rootCause: "a", finder: "f" });
  p2.hunt.reproduce("1", { by: "r", ok: true, evidence: "log" }); p2.runBuiltinControls();
  const f = p2.hunt.funnel();
  assert.equal(f.verdict, "PASS"); assert.equal(f.open, 1); assert.equal(f.settled, false);
  assert.match(f.why, /NOT settled/);
});
test("specialist S2 refuter REALs: contraction negation; controls source persisted", async () => {
  for (const d of ["didn't succeed", "didn’t pass", "not a success", "not ok", "not fixed",
      "success: no", "passed: no", "isn't working", "doesn't work", "won't pass",
      "can't pass", "no pass", "without success", "zero tests passed"])
    assert.equal(proofGate({ claim: "c", falsifier: "f",
      evidence: [{ kind: "t", ok: true, detail: d }] }).verdict, "UNJUDGED", d); // detail prose out of contract
  for (const d of ["no errors, all passed", "error-free", "5/5 passed"])
    assert.equal(proofGate({ claim: "c", falsifier: "f",
      evidence: [{ kind: "t", ok: true, detail: d }] }).verdict, "UNJUDGED", d); // even good-news detail: structured-only
  let ran = 0;
  assert.equal((await createPlus().guard("save", () => ++ran,
    () => ({ for: "save", claim: "c", falsifier: "f",
      evidence: [{ kind: "t", ok: true, detail: "didn't succeed" }] }))).ran, false);
  assert.equal(ran, 0);
  const q = createPlus();
  const c = q.hunt.runControls([...Array(5)].map((_, i) => ({ id: "b" + i, kind: "bad", detect: () => true }))
    .concat([...Array(5)].map((_, i) => ({ id: "g" + i, kind: "good", detect: () => false }))));
  assert.equal(c.source, "caller");
  assert.equal(q.hunt.funnel().controls.source, "caller");
  assert.equal(q.ledger.entries.at(-1).data.source, "caller");
  const p = createPlus(); p.runBuiltinControls();
  assert.equal(p.hunt.funnel().controls.source, "builtin-executed");
  assert.equal(p.hunt.funnel().settled, false); // empty hunt never settled
});
test("specialist S3 refuter2: negation grammar, source token, seat binding", async () => {
  for (const d of ["did not actually succeed", "isn't yet working", "not yet verified",
      "hasn't passed", "couldn't pass", "can not pass", "unable to pass", "not passing",
      "tests are not passing", "without passing", "passed: false", "no longer works",
      "stopped working"])
    assert.equal(proofGate({ claim: "c", falsifier: "f",
      evidence: [{ kind: "t", ok: true, detail: d }] }).verdict, "UNJUDGED", d); // detail prose out of contract
  for (const d of ["failure-free", "crash-free", "without errors", "no crash",
      "did not fail", "never failed", "not broken", "stopped failing"])
    assert.equal(proofGate({ claim: "c", falsifier: "f",
      evidence: [{ kind: "t", ok: true, detail: d }] }).verdict, "UNJUDGED", d); // even good-news detail: structured-only
  const p = createPlus();
  const seeds = [...Array(5)].map((_, i) => ({ id: "b" + i, kind: "bad", detect: () => true }))
    .concat([...Array(5)].map((_, i) => ({ id: "g" + i, kind: "good", detect: () => false })));
  assert.equal(p.hunt.runControls(seeds, "builtin-executed").source, "caller"); // string spoof ignored
  const seats = Object.fromEntries(SEATS.map(s => [s.id, { verdict: "PASS",
    proof: { for: s.id.replace("-", " "), claim: "c", evidence: [{ kind: "t", ok: true }], falsifier: "f" } }]));
  assert.equal(runCouncil({ card: "c", finder: "f", judge: "j", seats }).verdict, "WARN");
});
test("specialist S4 refuter3: fail-safe negation; guard held truthful; leash controls", async () => {
  for (const d of ["did not in any way succeed", "success was never achieved",
      "verified: not yet", "tests did not run", "not tested", "has yet to pass",
      "passed 0 of 10 tests", "no evidence at all of success"])
    assert.equal(proofGate({ claim: "c", falsifier: "f",
      evidence: [{ kind: "t", ok: true, detail: d }] }).verdict, "UNJUDGED", d); // detail prose out of contract
  for (const d of ["not only passed all tests", "without any errors", "never crashes",
      "no longer failing", "fail-free", "reload does not differ"])
    assert.equal(proofGate({ claim: "c", falsifier: "f",
      evidence: [{ kind: "t", ok: true, detail: d }] }).verdict, "UNJUDGED", d); // even good-news detail: structured-only
  const p = createPlus();
  assert.equal((await p.guard("save", null, () => ({}))).held, false);
  assert.equal((await p.guard("save", () => 1,
    () => ({ for: "other", claim: "c", evidence: [{ kind: "t", ok: false }], falsifier: "f" }))).verdict, "FAIL");
  const q = createPlus();
  q.hunt.submit({ id: "1", rootCause: "a", finder: "f" });
  q.hunt.reproduce("1", { by: "r", ok: true, evidence: "log" });
  assert.match(q.nextPrompt({}).prompt, /Controls not run/);
  q.runBuiltinControls();
  assert.equal(q.hunt.funnel().controls.order, "after-claims");
  assert.match(q.hunt.funnel().why, /source:builtin-executed after-claims/);
});
test("specialist S5 structured-only evidence; malformed fields; leash order", async () => {
  for (const d of ["nothing passed", "all tests skipped", "succeeded: false", "all tests passed"])
    assert.equal(proofGate({ claim: "c", falsifier: "f",
      evidence: [{ kind: "t", ok: true, detail: d }] }).verdict, "UNJUDGED", d);
  assert.equal(proofGate({ claim: "c", falsifier: "f",
    evidence: [{ kind: "nothing-passed", ok: true }] }).verdict, "UNJUDGED");
  assert.equal(proofGate({ claim: "c", falsifier: "f",
    evidence: [{ kind: "test", ok: true, errorCount: -5 }] }).verdict, "UNJUDGED");
  assert.equal(proofGate({ claim: "c", falsifier: "f",
    evidence: [{ kind: "test", ok: true }], unknowns: [""] }).verdict, "UNJUDGED");
  let ran = 0;
  assert.equal((await createPlus().guard("save", () => ++ran,
    () => ({ for: "save", claim: "c", falsifier: "f",
      evidence: [{ kind: "t", ok: true, detail: "nothing passed" }] }))).ran, false);
  assert.equal(ran, 0);
  const p = createPlus();
  p.hunt.submit({ id: "1", rootCause: "a", finder: "f" });
  assert.match(p.nextPrompt({ ownerGates: ["eye"] }).prompt, /Controls not run/);
});
test("specialist S6 allowlist every level; guard getter held; own fields", async () => {
  const good = { claim: "c", falsifier: "f", evidence: [{ kind: "test", ok: true }] };
  for (const extra of [{ verdict: "FAIL" }, { ok: false }, { detail: "x" }, { exitCode: 1 }])
    assert.equal(proofGate({ ...good, ...extra }).verdict, "UNJUDGED", JSON.stringify(extra));
  assert.equal(proofGate({ ...good, unknowns: [{ question: "q", loadBearing: false, verdict: "FAIL" }] }).verdict, "UNJUDGED");
  const inherited = Object.create({ ok: true }); inherited.kind = "test";
  assert.equal(proofGate({ claim: "c", falsifier: "f", evidence: [inherited] }).verdict, "UNJUDGED");
  const h = createPlus().hunt;
  assert.throws(() => h.submit({ id: "1", rootCause: "a", finder: "f", klass: "REAL" }), /unrecognized/);
  h.submit({ id: "1", rootCause: "a", finder: "f" });
  assert.equal(h.reproduce("1", { by: "r", ok: true, evidence: "log", failed: true }).ok, false);
  assert.equal(h.reproduce("1", { by: "r", ok: true, evidence: "log" }).ok, true);
  assert.equal(h.fix("1", { by: "p", evidence: "patch", exitCode: 1 }).fixed, false);
  const seats = Object.fromEntries(SEATS.map(s => [s.id, { verdict: "PASS", failed: true,
    proof: { for: s.id, claim: "c", evidence: [{ kind: "t", ok: true }], falsifier: "f" } }]));
  assert.equal(runCouncil({ card: "c", finder: "f", judge: "j", seats }).verdict, "WARN");
  const p = createPlus(); let ran = 0;
  const evil = { claim: "c", falsifier: "f", evidence: [{ kind: "t", ok: true }] };
  Object.defineProperty(evil, "for", { enumerable: true, get() { throw new Error("boom"); } });
  const r = await p.guard("save", () => ++ran, () => evil);
  assert.equal(r.ran, false); assert.equal(ran, 0); assert.equal(p.detention.isHeld("save"), true);
});
test("specialist S7 allowlist coverage council/leash/mode; controls reentrancy", () => {
  const seats = Object.fromEntries(SEATS.map(s => [s.id, { verdict: "PASS",
    proof: { for: s.id, claim: "c", evidence: [{ kind: "t", ok: true }], falsifier: "f" } }]));
  assert.equal(runCouncil({ card: "c", finder: "f", judge: "j", seats, veto: "breach" }).verdict, "FAIL");
  assert.equal(createPlus().nextPrompt({ stop: true }).stop, true);
  assert.equal(createPlus().nextPrompt({ ownerGate: "money" }).verdict, "UNKNOWN");
  const gates = Object.fromEntries(MODES.language.map(g => [g,
    { for: g, claim: "c", evidence: [{ kind: "t", ok: true }], falsifier: "f" }]));
  assert.equal(checkMode("language", { ...gates, safety: { verdict: "FAIL" } }).verdict, "WARN");
  assert.equal(checkMode(["language"], gates).verdict, "UNKNOWN");
  assert.equal(proofGate({ for: { verdict: "FAIL" }, claim: "c", falsifier: "f",
    evidence: [{ kind: "t", ok: true }] }).verdict, "UNJUDGED");
  const h = createPlus().hunt;
  const seeds = [...Array(5)].map((_, i) => ({ id: "b" + i, kind: "bad",
      detect: i === 0 ? () => { h.runControls([]); return true; } : () => true }))
    .concat([...Array(5)].map((_, i) => ({ id: "g" + i, kind: "good", detect: () => false })));
  assert.equal(h.runControls(seeds).pass, true);
  assert.equal(h.funnel().controls.pass, true); // inner refused, outer stands truthfully
});
test("specialist S8 inherited non-enumerable + containers allowlisted", async () => {
  const proto = {}; Object.defineProperty(proto, "failed", { value: true, enumerable: false });
  const pr = Object.create(proto);
  Object.assign(pr, { for: "save", claim: "c", evidence: [{ kind: "test", ok: true }], falsifier: "f" });
  assert.equal(proofGate(pr).verdict, "UNJUDGED");
  let ran = 0;
  assert.equal((await createPlus().guard("save", () => ++ran, () => pr)).ran, false);
  assert.equal(ran, 0);
  const seats = Object.fromEntries(SEATS.map(s => [s.id, { verdict: "PASS",
    proof: { for: s.id, claim: "c", evidence: [{ kind: "t", ok: true }], falsifier: "f" } }]));
  seats[Symbol("extra")] = { verdict: "FAIL", veto: "stop" };
  assert.equal(runCouncil({ card: "c", finder: "f", judge: "j", seats }).verdict, "FAIL");
  const ev = [{ kind: "test", ok: true }]; ev[Symbol("failed")] = true;
  assert.equal(proofGate({ claim: "c", falsifier: "f", evidence: ev }).verdict, "UNJUDGED");
  const gates = ["eye"]; gates.failed = true;
  assert.equal(createPlus().nextPrompt({ ownerGates: gates }).stop, true);
});
test("specialist S9 leash primitive stop; reverify ok required", () => {
  for (const a of ["continue", 99, true, null, []])
    assert.equal(createPlus().nextPrompt(a).stop, true, String(a));
  const h = createPlus().hunt;
  h.submit({ id: "1", rootCause: "a", finder: "f" });
  h.reproduce("1", { by: "r", ok: true, evidence: "log" });
  h.fix("1", { by: "p", evidence: "patch" });
  assert.equal(h.reverify("1", { by: "v", evidence: "passes" }).reverified, false);
  assert.equal(h.reverify("1", { by: "v", ok: true, evidence: "passes" }).reverified, true);
});
test("specialist S10 controls throw-empty; sparse ownerGates stop", () => {
  const p = createPlus();
  const c = p.hunt.runControls([
    ...["a", "a", "b", "c", "d"].map(id => ({ id, kind: "bad", detect: () => true })),
    ...[1, 2, 3, 4].map(i => ({ id: "g" + i, kind: "good", detect: () => false })),
    { id: "g5", kind: "good", detect: () => { throw ""; } }]);
  assert.equal(c.pass, false); assert.ok(c.detectError);
  assert.equal(createPlus().nextPrompt({ ownerGates: [,] }).stop, true);
  assert.equal(createPlus().nextPrompt({ ownerGates: ["!!!"] }).stop, true);
  assert.throws(() => createPlus("x"), /plain object/);
});

// --- Adopted temporary model v0.14.1 (owner ruling 2026-12-30) ---
// Temp controls carried over (packet/property/safety/adjudication) +
// adoption boundary: malformed/unknown probe abstains UNKNOWN, never clears.
import { MindOrgan, propertyCheck, safety, adjudicate, holdGuard, VERSION } from "../src/plus/index.mjs";
test("v0.15.0 integrated: version + owner naming, bound stays organ", () => {
  assert.equal(VERSION, "0.15.0");
  assert.equal(createPlus().version, "0.15.0");
  assert.equal(CLASSIFICATION.ownerCallsIt, "Jerusalem Plus language");
  assert.equal(CLASSIFICATION.isLanguage, false);
});
test("adopted packet organ: chain+memory+expiry+envelope+predictor abstain", () => {
  const m = new MindOrgan(); const a = m.packet({ kind: "property", claim: "x", now: 1000, ttl: 10 });
  assert.equal(a.verdict, "PACKET"); assert.ok(m.verify(a.packet));
  assert.equal(m.retrieve(a.packet.hash, 1005).verdict, "RECALLED");
  assert.equal(m.retrieve(a.packet.hash, 2000).verdict, "UNKNOWN"); // stale
  assert.equal(m.packet({ kind: "astrology", claim: "x" }).verdict, "UNKNOWN");
  assert.equal(m.predict().abstain, true);
  assert.equal(m.verify({ ...a.packet, claim: "y" }), false);
  // bound kept (ADOPTION.md): forged + rehashed packet verifies —
  // unkeyed consistency, NOT signature/authenticity.
});
test("adopted property detector bad/good + shrink (valid-domain guard, OOM failure kept)", () => {
  const spec = { gen: r => [Math.floor(r() * 100)], oracle: ([n]) => Math.ceil(n / 10) };
  const bad = propertyCheck(n => Math.floor(n / 10), spec);
  assert.ok(bad.caught); assert.ok(bad.counterexample[0] <= 10);
  assert.equal(propertyCheck(n => Math.ceil(n / 10), spec).caught, false);
  // v0.14.1 regression: chunk size shrink must not drive n to 0 / loop
  const chunk = (a, n) => { const o = []; for (let i = 0; i + n <= a.length; i += n) o.push(a.slice(i, i + n)); return o; };
  const r = propertyCheck(chunk, { gen: r2 => [Array.from({ length: Math.floor(r2() * 11) }, () => Math.floor(r2() * 9)), 1 + Math.floor(r2() * 4)],
    oracle: ([a, n]) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; },
    valid: ([a, n]) => n >= 1 });
  assert.ok(r.caught); assert.ok(r.counterexample[1] >= 1);
});
test("adopted safety probes bad/good", () => {
  assert.ok(safety.swallowedError(dep => { try { return dep(); } catch { return 0; } }).caught);
  assert.equal(safety.swallowedError(dep => dep()).caught, false);
  assert.ok(safety.undeclaredEffect(e => e.write(), []).caught);
  assert.equal(safety.undeclaredEffect(e => e.read(), ["read"]).caught, false);
  assert.ok(safety.unsignedUnderflow((a, b) => a - b, 2, 5).caught);
  assert.equal(safety.unsignedUnderflow((a, b) => { if (b > a) throw new Error("under"); return a - b; }, 2, 5).caught, false);
});
test("adopted adjudication + HOLD; malformed abstains, never PASS/throw", () => {
  assert.equal(adjudicate({ evidence: [] }).verdict, "FAIL");
  assert.equal(adjudicate({ evidence: [{ kind: "run", ok: true }], finder: "a", judge: "b" }).verdict, "PASS");
  assert.equal(adjudicate({ evidence: [{ kind: "run", ok: true }], veto: true }).verdict, "FAIL");
  assert.equal(adjudicate(null).verdict, "UNKNOWN");
  assert.equal(adjudicate("PASS").verdict, "UNKNOWN");
  let ran = false; assert.equal(holdGuard(() => { ran = true; }, { verdict: "FAIL" }).ran, false); assert.equal(ran, false);
});
test("adopted composition: huntLogic/huntSafety packet evidence; unknown probe UNKNOWN", () => {
  const p = createPlus();
  const r = p.huntLogic(n => n + 1, { gen: r2 => [Math.floor(r2() * 10)], oracle: ([n]) => n });
  assert.ok(r.caught && r.detained && r.packet.hash && p.mind.verify(r.packet));
  const s = p.huntSafety("swallowedError", dep => { try { return dep(); } catch { return 0; } });
  assert.ok(s.caught && s.packet.hash && p.mind.verify(s.packet));
  const u = p.huntSafety("noSuchProbe");
  assert.equal(u.verdict, "UNKNOWN"); assert.equal(u.abstain, true); assert.equal(u.caught, false);
  const m = p.huntLogic(null, null);
  assert.equal(m.verdict, "UNKNOWN"); assert.equal(m.abstain, true);
});
test("adopted boundary refuter R1-R3: inherited probe / null candidate / zero trials abstain", () => {
  const p = createPlus();
  for (const probe of ["constructor", "toString", "valueOf", "hasOwnProperty", "noSuchProbe", null, 42])
    assert.equal(p.huntSafety(probe).verdict, "UNKNOWN", String(probe));
  assert.equal(p.huntSafety({ toString() { throw new Error("boom"); } }).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("swallowedError", null).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("undeclaredEffect", null, []).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("oobSilent", null, []).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("oobSilent", (a, i) => a[i], null).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("unsignedUnderflow", null, 1, 2).verdict, "UNKNOWN");
  const spec = { gen: r => [Math.floor(r() * 100)], oracle: ([n]) => Math.ceil(n / 10) };
  for (const trials of [0, -1, NaN, "x", null])
    assert.equal(p.huntLogic(n => Math.floor(n / 10), spec, { trials }).verdict, "UNKNOWN", String(trials));
  assert.equal(p.huntLogic(null, spec).verdict, "UNKNOWN"); // malformed, not "bug found"
  // controls still: known-bad flagged, known-good cleared through boundary
  assert.ok(p.huntLogic(n => Math.floor(n / 10), spec, { trials: 50 }).caught);
  assert.equal(p.huntLogic(n => Math.ceil(n / 10), spec, { trials: 50 }).caught, false);
  assert.ok(p.huntSafety("swallowedError", dep => { try { return dep(); } catch { return 0; } }).caught);
  assert.equal(p.huntSafety("swallowedError", dep => dep()).caught, false);
});
test("adopted boundary refuter round2: throwing getters/proxies/evil errors abstain, never throw", () => {
  const p = createPlus();
  const spec = { gen: r => [Math.floor(r() * 100)], oracle: ([n]) => Math.ceil(n / 10) };
  const evilSpec = {}; Object.defineProperty(evilSpec, "gen", { get() { throw new Error("gen getter"); } });
  assert.equal(p.huntLogic(n => n, evilSpec).verdict, "UNKNOWN");
  const evilOpts = {}; Object.defineProperty(evilOpts, "trials", { get() { throw new Error("trials getter"); } });
  assert.equal(p.huntLogic(n => n, spec, evilOpts).verdict, "UNKNOWN");
  assert.equal(p.huntLogic(n => n, spec, { trials: Object.create(null) }).verdict, "UNKNOWN");
  assert.equal(p.huntLogic(() => { throw { get message() { throw new Error("evil"); } }; },
    { gen: () => [1], oracle: () => 1 }).verdict, "UNKNOWN"); // evil error: abstain detained, never throw
  assert.equal(p.huntSafety("undeclaredEffect", e => e.read(),
    [Object.defineProperty({}, "x", { get() { throw new Error("x"); } })]).verdict, "UNKNOWN");
  const evilDeclared = new Proxy([], { get() { throw new Error("proxy"); } });
  assert.equal(p.huntSafety("undeclaredEffect", e => e.read(), evilDeclared).verdict, "UNKNOWN");
  assert.equal(adjudicate({ evidence: [{ kind: "run", ok: true }],
    get finder() { throw { get message() { throw new Error("evil"); } }; } }).verdict, "UNKNOWN");
  // unsigned garbage return abstains; eq-throw abstains (not found bug)
  assert.equal(p.huntSafety("unsignedUnderflow", () => NaN, 3, 5).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("unsignedUnderflow", () => "x", 3, 5).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("unsignedUnderflow", (a, b) => a - b, 5, 3).caught, false);
  assert.equal(p.huntLogic(n => n, { gen: () => [0], oracle: () => 0,
    eq: () => { throw new Error("eq"); } }).verdict, "UNKNOWN");
  assert.equal(p.huntLogic(n => n, { gen: () => [0],
    oracle: () => { throw new Error("oracle"); } }).verdict, "UNKNOWN");
});
test("adopted boundary refuter round3: getter TOCTOU snapshot, never clear known-bad", () => {
  const p = createPlus();
  const spec = { gen: r => [Math.floor(r() * 100)], oracle: ([n]) => Math.ceil(n / 10) };
  let tc = 0; const opts = {};
  Object.defineProperty(opts, "trials", { get() { return ++tc === 1 ? 50 : 0; } });
  assert.equal(p.huntLogic(n => Math.floor(n / 10), spec, opts).verdict, "UNKNOWN"); // mutated during read: abstain detained
  let oc = 0; const evilOracle = { gen: spec.gen };
  Object.defineProperty(evilOracle, "oracle", { get() { return ++oc === 1 ? spec.oracle : ([n]) => Math.floor(n / 10); } });
  assert.equal(p.huntLogic(n => Math.floor(n / 10), evilOracle).verdict, "UNKNOWN");
  let fc = 0; const claim = { judge: "x", evidence: [{ kind: "run", ok: true }] };
  Object.defineProperty(claim, "finder", { get() { return ++fc === 1 ? "x" : "y"; } });
  assert.equal(adjudicate(claim).verdict, "UNKNOWN"); // accessor claim rejected, never PASS
  let dc = 0; const declared = [];
  Object.defineProperty(declared, "0", { get() { return ++dc <= 2 ? "read" : "evil"; }, enumerable: true });
  declared.length = 1;
  assert.ok(p.huntSafety("undeclaredEffect", e => e.evil(), declared).caught);
  let invoked = 0;
  const r = p.huntSafety("oobSilent", () => { invoked++; throw new Error("oob"); },
    new Proxy([1], { get(t, k) { if (k === "length") throw new Error("len"); return t[k]; } }));
  assert.equal(r.verdict, "UNKNOWN"); // malformed arr abstains, no clear packet
});
test("adopted boundary refuter round4: declared snapshot-first, handle shape, async/garbage eq", () => {
  const p = createPlus();
  let n = 0; const declared = [];
  Object.defineProperty(declared, "0", { enumerable: true, get: () => ++n === 1 ? "read" : "write" });
  declared.length = 1;
  assert.ok(p.huntSafety("undeclaredEffect", e => e.write(), declared).caught);
  assert.equal(p.huntSafety("useAfterClose", () => ({ close() {} })).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("useAfterClose", () => ({ close() {}, read: 42 })).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("useAfterClose", () => ({ close() {}, get read() { throw new Error("x"); } })).verdict, "UNKNOWN");
  assert.ok(p.huntSafety("useAfterClose", () => ({ close() {}, read: () => 42 })).caught);
  assert.equal(p.huntSafety("useAfterClose", () => { let c = false;
    return { close() { c = true; }, read() { if (c) throw new Error("closed"); return 1; } }; }).caught, false);
  const spec = { gen: r => [Math.floor(r() * 100)], oracle: ([x]) => Math.ceil(x / 10) };
  assert.equal(p.huntLogic(x => Math.floor(x / 10), { ...spec, eq: async () => false }).verdict, "UNKNOWN");
  assert.equal(p.huntLogic(x => Math.floor(x / 10), { ...spec, eq: () => "yes" }).verdict, "UNKNOWN");
  assert.equal(p.huntLogic(async x => x, { gen: () => [1], oracle: () => ({}) }).verdict, "UNKNOWN");
  assert.equal(p.huntLogic(() => 10n, { gen: () => [1], oracle: () => 10n }).verdict, "UNKNOWN");
});
test("adopted boundary refuter round5: sparse/duck evidence, zero-effective trials", () => {
  const p = createPlus();
  assert.equal(adjudicate({ finder: "a", judge: "b", evidence: [, ,] }).verdict, "UNKNOWN");
  assert.equal(adjudicate({ finder: "a", judge: "b",
    evidence: { length: 1, some: () => false } }).verdict, "UNKNOWN");
  assert.equal(adjudicate({ finder: "a", judge: "b", evidence: [{ kind: "run", ok: true }],
    unknowns: { length: 1, some: () => false, 0: { loadBearing: true } } }).verdict, "UNKNOWN");
  assert.notEqual(adjudicate({ finder: "a", judge: "b",
    evidence: [{ kind: "run", ok: true, failed: true }] }).verdict, "PASS");
  assert.equal(adjudicate({ evidence: [{ kind: "run", ok: true }],
    claimClass: "theoretical", countedAs: "real" }).verdict, "FAIL");
  assert.equal(adjudicate({ finder: "a", judge: "b",
    evidence: [{ kind: "run", ok: true }] }).verdict, "PASS");
  const spec = { gen: r => [Math.floor(r() * 100)], oracle: ([x]) => Math.ceil(x / 10) };
  assert.equal(p.huntLogic(x => Math.floor(x / 10), { ...spec, valid: () => false }, { trials: 50 }).verdict, "UNKNOWN");
  assert.equal(p.huntLogic(x => Math.floor(x / 10), { ...spec, valid: () => 0 }, { trials: 50 }).verdict, "UNKNOWN");
  assert.ok(p.huntLogic(x => Math.floor(x / 10), { ...spec, valid: () => true }, { trials: 50 }).caught);
  assert.equal(p.huntSafety("mutateWhileView", async s => s, [1, 2]).verdict, "UNKNOWN");
});
test("adopted boundary refuter round6: async containment, gen snapshot, claim allowlist", async () => {
  const p = createPlus();
  const spec = { gen: r => [Math.floor(r() * 100)], oracle: ([x]) => Math.ceil(x / 10) };
  // rejecting async candidates abstain and do not crash host (unhandled rejection)
  assert.equal(p.huntLogic(async () => { throw new Error("boom"); }, spec).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("oobSilent", async () => { throw new Error("oob"); }, [1]).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("swallowedError", async dep => dep()).verdict, "UNKNOWN");
  await new Promise(r => setTimeout(r, 20)); // rejection would crash here if uncontained
  // gen getter TOCTOU: snapshot once, known-bad caught
  let c = 0;
  assert.ok(p.huntLogic(o => o.x + 1,
    { gen: () => [{ get x() { return c++; } }], oracle: ([o]) => o.x }, { trials: 20 }).caught);
    // gen snapshot once: known-bad caught, never clears
  assert.equal(p.huntLogic(x => x, { gen: () => "ab", oracle: () => 1 }).verdict, "UNKNOWN");
  // adjudicate allowlist
  const good = { finder: "a", judge: "b", evidence: [{ kind: "run", ok: true }] };
  assert.equal(adjudicate({ ...good, failed: true }).verdict, "UNKNOWN");
  assert.equal(adjudicate({ ...good, unknowns: ["load-bearing?"] }).verdict, "UNKNOWN");
  assert.equal(adjudicate({ ...good, claimClass: " theoretical ", countedAs: " REAL " }).verdict, "FAIL");
  assert.equal(adjudicate({ finder: "a", judge: "b", evidence: [{ kind: " ", ok: true }] }).verdict, "FAIL");
  assert.equal(adjudicate(good).verdict, "PASS");
  assert.equal(p.huntSafety("unsignedUnderflow", (a, b) => a - b, 5, 3).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("mutateWhileView", () => 42, [1, 2]).verdict, "UNKNOWN");
});
test("adopted boundary refuter round7: identity normalize, deep allowlist/enum, nested thenable", async () => {
  const p = createPlus();
  const good = { finder: "Alice", judge: "bob", evidence: [{ kind: "run", ok: true }] };
  assert.equal(adjudicate({ ...good, judge: " alice " }).verdict, "FAIL");
  assert.equal(adjudicate({ ...good, judge: "ALICE" }).verdict, "FAIL");
  assert.equal(adjudicate({ ...good, finder: {}, judge: {} }).verdict, "UNKNOWN");
  const sneaky = { ...good };
  Object.defineProperty(sneaky, "failed", { value: true, enumerable: false });
  assert.equal(adjudicate(sneaky).verdict, "UNKNOWN");
  assert.equal(adjudicate({ ...good, claimClass: "BANANA", countedAs: "REAL" }).verdict, "UNKNOWN");
  assert.equal(adjudicate({ ...good, claimClass: "THEORETICAL\u200b", countedAs: "REAL" }).verdict, "FAIL");
  assert.equal(adjudicate({ ...good, veto: 0 }).verdict, "UNKNOWN");
  assert.equal(adjudicate(good).verdict, "PASS");
  // nested rejected promise contained, abstains, host survives
  assert.equal(p.huntLogic(() => ({ error: Promise.reject(new Error("nested")) }),
    { gen: () => [1], oracle: () => ({}) }).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("swallowedError",
    () => ({ error: Promise.reject(new Error("nested")) })).verdict, "UNKNOWN");
  await new Promise(r => setTimeout(r, 20));
  assert.equal(p.huntSafety("swallowedError",
    () => ({ get error() { throw new Error("unreadable"); } })).verdict, "UNKNOWN");
});
test("adopted boundary refuter round8: container thenables, atomic adjudicate snapshot", async () => {
  const p = createPlus();
  assert.equal(p.huntLogic(() => new Map([["x", Promise.reject(new Error("map"))]]),
    { gen: () => [1], oracle: () => ({}) }, { trials: 3 }).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("swallowedError", dep => { try { dep(); } catch {
    return { error: new Set([Promise.reject(new Error("set"))]) }; } }).verdict, "UNKNOWN");
  await new Promise(r => setTimeout(r, 20));
  let ev = [{ kind: "t", ok: true }];
  assert.notEqual(adjudicate({ finder: "a", judge: "b", evidence: ev,
    get claimClass() { ev.length = 2; return undefined; } }).verdict, "PASS");
  let un = [{ loadBearing: true }];
  assert.notEqual(adjudicate({ get finder() { delete un[0]; return "a"; }, judge: "b",
    evidence: [{ kind: "t", ok: true }], unknowns: un }).verdict, "PASS");
  let n = 0;
  assert.notEqual(adjudicate({ finder: "a", judge: "b", evidence: [{ kind: "t", ok: true }],
    unknowns: [{ get loadBearing() { return ++n < 3; } }] }).verdict, "PASS");
  assert.equal(adjudicate({ finder: "a", judge: "b", evidence: [{ kind: "t", ok: true }],
    countedAs: "REAL" }).verdict, "UNKNOWN");
  assert.equal(createPlus().nextPrompt({ get cycle() { throw new Error("x"); } }).stop, true);
});
test("adopted boundary refuter round9: deep/accessor thenable, accessor claim, leash, trials cap", async () => {
  const p = createPlus();
  const nest = (v, d) => { let o = v; for (let i = 0; i < d; i++) o = { x: o }; return o; };
  assert.equal(p.huntLogic(() => nest(Promise.reject(new Error("x")), 40),
    { gen: () => [1], oracle: () => nest({}, 40) }, { trials: 1 }).verdict, "UNKNOWN");
  const obj = {}; Object.defineProperty(obj, "a",
    { enumerable: true, get() { delete obj.b; return 1; } });
  obj.b = Promise.reject(new Error("x"));
  assert.equal(p.huntLogic(() => obj, { gen: () => [1], oracle: () => ({ a: 1 }) },
    { trials: 1 }).verdict, "UNKNOWN");
  await new Promise(r => setTimeout(r, 20));
  const unknowns = [{ loadBearing: true }];
  assert.equal(adjudicate({ finder: "a", judge: "b", unknowns,
    evidence: [{ get kind() { unknowns.length = 0; return "t"; }, ok: true }] }).verdict, "UNKNOWN");
  assert.equal(adjudicate({ finder: "a", judge: "b",
    evidence: [{ kind: "t", ok: true }] }).verdict, "PASS");
  assert.equal(p.huntLogic(x => x, { gen: () => [1], oracle: () => 1 },
    { trials: 100001 }).verdict, "UNKNOWN");
  const leash = { cap: 5, ownerGates: ["money"] };
  Object.defineProperty(leash, "cycle", { enumerable: true,
    get() { leash.cap = 100; leash.ownerGates = []; return 5; } });
  assert.equal(createPlus().nextPrompt(leash).stop, true);
});
test("adopted boundary refuter round10: prototype thenable, proxy mutation, leash fields, guard evil", async () => {
  const p = createPlus();
  assert.equal(p.huntLogic(() => Object.create({ p: Promise.reject(new Error("proto")) }),
    { gen: () => [1], oracle: () => ({}) }, { trials: 1 }).verdict, "UNKNOWN");
  const m = new Map([["x", Promise.reject(new Error("m"))]]);
  Object.defineProperty(m, Symbol.iterator, { value() { throw new Error("iter"); } });
  assert.equal(p.huntLogic(() => m, { gen: () => [1], oracle: () => ({}) },
    { trials: 1 }).verdict, "UNKNOWN");
  await new Promise(r => setTimeout(r, 20));
  const unknowns = [{ loadBearing: true }];
  const evEl = new Proxy({ kind: "t", ok: true }, { get(t, k) {
    if (k === "kind") unknowns.length = 0; return t[k]; } });
  assert.notEqual(adjudicate({ finder: "a", judge: "b", evidence: [evEl], unknowns }).verdict, "PASS");
  const leash = { cycle: 0, cap: 5 };
  Object.defineProperty(leash, "ownerGates", { value: ["money"], enumerable: false });
  assert.equal(createPlus().nextPrompt(leash).stop, true);
  const g = createPlus();
  const bad = await g.guard("save", () => { throw { get message() { throw new Error("evil"); } }; },
    () => ({ for: "save", claim: "c", evidence: [{ kind: "t", ok: true }], falsifier: "f" }))
    .then(() => "ran", () => "threw");
  assert.equal(bad, "threw"); assert.equal(g.detention.isHeld("save"), true);
  const g2 = createPlus();
  const r2 = await g2.guard("save", () => 1, () => ({ then() {}, catch: 42 }));
  assert.equal(r2.ran, false); assert.equal(r2.held, true);
});
test("adopted boundary refuter round11: then-throw sibling, native then, WeakRef, in-place mutation", async () => {
  const p = createPlus();
  assert.equal(p.huntLogic(() => ({ get then() { throw new Error("t"); },
      p: Promise.reject(new Error("sibling")) }),
    { gen: () => [1], oracle: () => ({}) }, { trials: 1 }).verdict, "UNKNOWN");
  const pr = Promise.reject(new Error("native")); pr.then = () => {};
  assert.equal(p.huntLogic(() => ({ p: pr }), { gen: () => [1], oracle: () => ({}) },
    { trials: 1 }).verdict, "UNKNOWN");
  assert.equal(p.huntLogic(() => new WeakRef(Promise.reject(new Error("weak"))),
    { gen: () => [1], oracle: () => new WeakRef({}) }, { trials: 1 }).verdict, "UNKNOWN");
  await new Promise(r => setTimeout(r, 20));
  const evidence = [{ kind: "t", ok: true }];
  const unEl = new Proxy({ loadBearing: false }, { get(t, k) {
    if (k === "loadBearing") evidence[0].ok = false; return t[k]; } });
  assert.notEqual(adjudicate({ finder: "a", judge: "b", evidence, unknowns: [unEl] }).verdict, "PASS");
  assert.equal(createPlus().nextPrompt({ cycle: 0, cap: 5, [Symbol("gate")]: "money" }).stop, true);
  const arr = Array.from({ length: 100 }, (_, i) => i);
  Object.defineProperty(arr, Symbol.iterator, { value: function* () { yield 0; } });
  assert.ok(p.huntSafety("oobSilent", (a, i) => a[i], arr).caught);
});
test("adopted boundary refuter round12: revoked proxy containment total, guard holds", async () => {
  const p = createPlus();
  const r = Proxy.revocable({}, {}); r.revoke();
  assert.equal(p.huntSafety("swallowedError", () => r.proxy).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("oobSilent", () => r.proxy, [1]).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("unsignedUnderflow", () => r.proxy, 1, 2).verdict, "UNKNOWN");
  assert.equal(p.huntLogic(() => r.proxy, { gen: () => [1], oracle: () => ({}) },
    { trials: 1 }).verdict, "UNKNOWN");
  const g = createPlus();
  const res = await g.guard("save", () => 1, () => r.proxy);
  assert.equal(res.ran, false); assert.equal(res.held, true);
});
test("adopted boundary refuter round13: binary/sparse fan-out caps abstain fast", async () => {
  const p = createPlus();
  const t0 = Date.now();
  const { containThenable } = await import("../src/plus/index.mjs");
  assert.equal(containThenable(new Uint8Array(2000000)), false);
  assert.ok(Date.now() - t0 < 3000, "typed-array containment must not explode");
  assert.equal(adjudicate({ finder: "a", judge: "b",
    evidence: Array(20000000), unknowns: [] }).verdict, "UNKNOWN");
  assert.equal(createPlus().nextPrompt({ cycle: 0, cap: 5,
    ownerGates: Array(2000000) }).stop, true);
  assert.equal(p.huntSafety("oobSilent", (a, i) => a[i], Array(2000000)).verdict, "UNKNOWN");
});
test("adopted boundary refuter round14: promise siblings, cap ordering, fanout, gen size, deep leash", async () => {
  const p = createPlus();
  const outer = Promise.resolve(1); outer.evil = Promise.reject(new Error("sibling"));
  assert.equal(p.huntSafety("swallowedError", () => outer).verdict, "UNKNOWN");
  await new Promise(r => setTimeout(r, 20));
  const t0 = Date.now();
  assert.equal(adjudicate({ finder: "a", judge: "b",
    evidence: Array(2000000).fill({ kind: "t", ok: true }), unknowns: [] }).verdict, "UNKNOWN");
  assert.ok(Date.now() - t0 < 3000);
  const { containThenable } = await import("../src/plus/index.mjs");
  const t1 = Date.now(); assert.equal(containThenable(Array(2000000).fill(1)), true);
  assert.ok(Date.now() - t1 < 3000);
  assert.equal(p.huntLogic(a => a, { gen: () => [Array(20000).fill(1)],
    oracle: () => 1 }, { trials: 1 }).verdict, "UNKNOWN");
  assert.equal(createPlus().nextPrompt(
    Object.create(Object.create({ cap: 0, cycle: 99, ownerGates: ["money"] }))).stop, true);
});
test("adopted boundary refuter round15: async controls contained, work budget, gen size", async () => {
  const p = createPlus();
  const seeds = [...Array(5)].map((_, i) => ({ id: "b" + i, kind: "bad",
      detect: i === 0 ? async () => { throw new Error("boom"); } : () => true }))
    .concat([...Array(5)].map((_, i) => ({ id: "g" + i, kind: "good", detect: () => false })));
  assert.equal(p.hunt.runControls(seeds).pass, false);
  await new Promise(r => setTimeout(r, 20)); // uncontained rejection would crash
  const t0 = Date.now();
  const r = p.huntLogic(a => a.length === 1000 ? 0 : 1,
    { gen: () => [Array(1000).fill(1)], oracle: () => 1 }, { trials: 1 });
  assert.ok(Date.now() - t0 < 10000, "shrink work budget must bound host hang");
  assert.ok(r.caught || r.verdict === "UNKNOWN");
  const big = {}; for (let i = 0; i < 20000; i++) big["k" + i] = i;
  assert.equal(p.huntLogic(() => 1, { gen: () => [big], oracle: () => 1 },
    { trials: 1 }).verdict, "UNKNOWN");
});
test("adopted boundary refuter round16: nested contain, work/size caps", async () => {
  const p = createPlus();
  const seeds = [...Array(5)].map((_, i) => ({ id: "b" + i, kind: "bad", detect: () => true }))
    .concat([...Array(5)].map((_, i) => ({ id: "g" + i, kind: "good",
      detect: i === 0 ? () => [Promise.reject(new Error("nested"))] : () => false })));
  assert.equal(p.hunt.runControls(seeds).pass, false);
  const g = createPlus();
  const r = await g.guard("save", () => 1, () => ({ for: "save", claim: "c", falsifier: "f",
    evidence: [{ kind: "test", ok: true, x: Promise.reject(new Error("nested")) }] }));
  assert.equal(r.ran, false);
  await new Promise(res => setTimeout(res, 20));
  const t0 = Date.now();
  p.huntLogic(a => 1, { gen: () => [Array(1000).fill("x".repeat(40))],
    oracle: () => 1, valid: () => false }, { trials: 20000 });
  assert.ok(Date.now() - t0 < 8000, "valid-reject-all must hit work budget");
  assert.equal(p.huntSafety("mutateWhileView", s => [...s],
    Array(10000).fill("x".repeat(100000))).verdict, "UNKNOWN");
  assert.equal(createPlus().nextPrompt({ cycle: 0, cap: 5,
    ownerGates: Array(10000).fill("g".repeat(100000)) }).stop, true);
});
test("adopted boundary refuter round17: guard result contain, controls deep, default trials", async () => {
  const p = createPlus();
  const good = p.huntLogic(x => x, { gen: r => [Math.floor(r() * 10)], oracle: ([x]) => x });
  assert.equal(good.caught, false); assert.equal(good.verdict, undefined); // default 2000 trials clears
  const g = createPlus();
  const r = await g.guard("save", () => ({ x: Promise.reject(new Error("nested")) }),
    () => ({ for: "save", claim: "c", falsifier: "f", evidence: [{ kind: "test", ok: true }] }));
  assert.equal(r.ran, true);
  const seeds = [...Array(5)].map((_, i) => ({ id: "b" + i, kind: "bad", detect: () => true }))
    .concat([...Array(5)].map((_, i) => ({ id: "g" + i, kind: "good",
      detect: i === 0 ? () => [new Map([["x", Promise.reject(new Error("m"))]])] : () => false })));
  assert.equal(p.hunt.runControls(seeds).pass, false);
  const p2 = createPlus();
  const evil = [...Array(5)].map((_, i) => ({ id: "b" + i, kind: "bad",
      detect: i === 0 ? () => { throw { get message() { throw new Error("evil"); } }; } : () => true }))
    .concat([...Array(5)].map((_, i) => ({ id: "g" + i, kind: "good", detect: () => false })));
  assert.equal(p2.hunt.runControls(evil).pass, false);
  await new Promise(res => setTimeout(res, 20));
});
test("adopted boundary refuter round18: accessor-hidden contain, controls reuse, size caps", async () => {
  const p = createPlus();
  assert.equal(p.huntSafety("swallowedError", () => {
    const r = Promise.reject(new Error("hidden")); return { get error() { return r; } };
  }).verdict, "UNKNOWN");
  const seeds = [...Array(5)].map((_, i) => ({ id: "b" + i, kind: "bad", detect: () => true }))
    .concat([...Array(5)].map((_, i) => ({ id: "g" + i, kind: "good",
      detect: i === 0 ? () => new WeakRef(Promise.reject(new Error("weak"))) : () => false })));
  assert.equal(p.hunt.runControls(seeds).pass, false);
  await new Promise(res => setTimeout(res, 20));
  const t0 = Date.now();
  assert.equal(p.proof({ claim: "c", falsifier: "f",
    evidence: Array(10000).fill({ kind: "x".repeat(100000), ok: true }) }).verdict, "UNJUDGED");
  assert.ok(Date.now() - t0 < 3000);
  assert.equal(createPlus().nextPrompt({ cycle: 0, cap: 5,
    ownerGates: Array(10000).fill({ big: 1 }) }).stop, true);
});
test("adopted boundary refuter round19: accessor-mutation fixpoint, browser hash, size caps", async () => {
  const p = createPlus();
  const o = {};
  Object.defineProperty(o, "a", { enumerable: true,
    get() { o.b = Promise.reject(new Error("hidden")); return 1; } });
  assert.equal(p.huntSafety("swallowedError", () => o).verdict, "UNKNOWN");
  await new Promise(res => setTimeout(res, 20));
  const { hashOf } = await import("../src/plus/index.mjs");
  assert.equal(hashOf({ a: 1 }),
    "015abd7f5cc57a2dd94b7590f04ad8084273905ee33ec5cebeae62276a97f862"); // sha256, isomorphic
  const t0 = Date.now();
  assert.equal(p.proof({ claim: "c", falsifier: "f",
    evidence: Array(2000).fill({ kind: "test", ok: true, verdict: "pass" + " ".repeat(100000) }) }).verdict,
    "UNJUDGED");
  assert.ok(Date.now() - t0 < 3000);
  assert.equal(p.huntLogic(() => 1, { gen: () => [new ArrayBuffer(10000000)],
    oracle: () => 1 }, { trials: 1 }).verdict, "UNKNOWN");
});
test("adopted boundary refuter round20: thrown thenables contained, DAG caps", async () => {
  const p = createPlus();
  assert.equal(p.huntSafety("swallowedError",
    () => { throw Promise.reject(new Error("thrown")); }).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("oobSilent",
    () => { throw Promise.reject(new Error("thrown")); }, [1]).verdict, "UNKNOWN");
  assert.equal(p.huntLogic(() => { throw Promise.reject(new Error("thrown")); },
    { gen: () => [1], oracle: () => 1 }, { trials: 1 }).verdict, "UNKNOWN");
  await new Promise(res => setTimeout(res, 20));
  let dag = { v: 1 }; for (let i = 0; i < 27; i++) dag = { a: dag, b: dag };
  const t0 = Date.now();
  assert.equal(p.huntLogic(() => dag, { gen: () => [1], oracle: () => dag },
    { trials: 1 }).verdict, "UNKNOWN");
  assert.ok(Date.now() - t0 < 3000);
  p.ledger.append("DAG", dag);
  assert.equal(p.ledger.verify().ok, true);
});
test("adopted boundary refuter round21: thrown contain every site, view DAG", async () => {
  const p = createPlus();
  assert.equal(p.huntSafety("useAfterClose", () => ({ close() {},
    read() { throw Promise.reject(new Error("thrown")); } })).verdict, "UNKNOWN");
  assert.equal(p.huntLogic(x => x, { gen: () => [1], oracle: () => 1,
    valid: () => { throw Promise.reject(new Error("thrown")); } }, { trials: 1 }).verdict, "UNKNOWN");
  const g = createPlus();
  const r = await g.guard("save", () => 1,
    () => { throw Promise.reject(new Error("thrown")); });
  assert.equal(r.ran, false); assert.equal(r.held, true);
  await new Promise(res => setTimeout(res, 20));
  let dag = { v: 1 }; for (let i = 0; i < 25; i++) dag = { a: dag, b: dag };
  const t0 = Date.now();
  assert.equal(p.huntSafety("mutateWhileView", () => dag, [1, 2]).verdict, "UNKNOWN");
  assert.ok(Date.now() - t0 < 3000);
});
test("adopted boundary refuter round22: secondary contain, iterator, council accessor", async () => {
  const p = createPlus();
  const spec = {};
  Object.defineProperty(spec, "gen", { get() { throw Promise.reject(new Error("thrown")); } });
  spec.oracle = () => 1;
  assert.equal(p.huntLogic(x => x, spec, { trials: 1 }).verdict, "UNKNOWN");
  await new Promise(res => setTimeout(res, 20));
  const ev = [{ kind: "t", ok: true }];
  Object.defineProperty(ev, Symbol.iterator, { value: function* () { while (true) yield ev[0]; } });
  const t0 = Date.now();
  adjudicate({ finder: "a", judge: "b", evidence: ev, unknowns: [] });
  assert.ok(Date.now() - t0 < 3000);
  let n = 0;
  const seats = Object.fromEntries(["modder","agi-way","ledger-safety","refuter","owner-eye"].map(id =>
    [id, { verdict: "PASS", proof: { for: id, claim: "c", falsifier: "f",
      evidence: [{ kind: "test", ok: true }] } }]));
  Object.defineProperty(seats.refuter, "veto",
    { enumerable: true, get() { return ++n < 3 ? undefined : "real veto"; } });
  assert.notEqual(p.council({ card: "c", finder: "a", judge: "b", seats }).verdict, "PASS");
});
test("adopted boundary refuter round23: council hidden veto, good throws clear, ledger DAG switch", () => {
  const p = createPlus();
  const ids = ["modder","agi-way","ebi","ledger-safety","tools-unknown"];
  const seats = Object.fromEntries(ids.map(id => [id, { verdict: "PASS",
    proof: { for: id, claim: "c", falsifier: "f", evidence: [{ kind: "test", ok: true }] } }]));
  Object.defineProperty(seats.ebi, "veto", { value: "real veto", enumerable: false });
  assert.notEqual(p.council({ card: "c", finder: "a", judge: "b", seats }).verdict, "PASS");
  // canonical good candidates clear (throw-as-good), throwing bug caught
  assert.equal(p.huntSafety("useAfterClose", () => { let c = false;
    return { close() { c = true; }, read() { if (c) throw new Error("closed"); return 1; } }; }).caught, false);
  assert.equal(p.huntSafety("oobSilent", (a, i) => { if (i >= a.length) throw new RangeError("oob"); return a[i]; }, [1]).caught, false);
  assert.equal(p.huntSafety("swallowedError", dep => dep()).caught, false);
  assert.ok(p.huntLogic(() => { throw new Error("bug"); },
    { gen: () => [1], oracle: () => 1 }, { trials: 1 }).caught);
  let dag = { v: 1 }; for (let i = 0; i < 28; i++) dag = { a: dag, b: dag };
  const t0 = Date.now();
  p.ledger.append("DAG", { toJSON: () => dag });
  assert.ok(Date.now() - t0 < 3000);
  assert.equal(p.ledger.verify().ok, true);
});
test("adopted boundary refuter round24: nested container size, deep-proto evidence", () => {
  const p = createPlus();
  assert.equal(p.huntLogic(() => 1,
    { gen: () => [{ buf: new ArrayBuffer(5000000) }], oracle: () => 1 },
    { trials: 20 }).verdict, "UNKNOWN");
  let proto = {}; for (let i = 0; i < 20000; i++) proto = Object.create(proto);
  const entry = Object.create(proto); entry.kind = "test"; entry.ok = true;
  const t0 = Date.now();
  assert.equal(p.proof({ claim: "c", falsifier: "f",
    evidence: Array(2000).fill(entry) }).verdict, "UNJUDGED");
  assert.ok(Date.now() - t0 < 3000);
  assert.notEqual(adjudicate({ finder: "a", judge: "b",
    evidence: Array(2000).fill(entry) }).verdict, "PASS");
});
test("adopted boundary refuter round25: accessor rejection contain, fanout, shrink budget", async () => {
  const p = createPlus();
  const src = [1, 2];
  Object.defineProperty(src, "0", { enumerable: true,
    get() { return Promise.reject(new Error("hidden")); } });
  assert.equal(p.huntSafety("mutateWhileView", s => ({ copy: 1 }), src).verdict, "UNKNOWN");
  assert.equal(p.proof({ claim: "c", falsifier: "f",
    evidence: [{ kind: "test", get ok() { return Promise.reject(new Error("hidden")); } }] }).verdict,
    "UNJUDGED");
  await new Promise(res => setTimeout(res, 20));
  const t0 = Date.now();
  const r = p.huntLogic(a => a.length === 1000 && a.filter(x => x).length >= 940 ? 0 : 1,
    { gen: () => [Array(1000).fill(1)], oracle: () => 1 }, { trials: 100000 });
  assert.ok(Date.now() - t0 < 10000, "shrink work must be budget-bounded");
  assert.ok(r.caught || r.verdict === "UNKNOWN");
});
test("adopted boundary refuter round26: shrink gen cap, shared rescan, deep proto, accessor proof", async () => {
  const p = createPlus();
  const t0 = Date.now();
  p.huntLogic(() => 0, { gen: () => Array.from({ length: 10 }, () => Array(400).fill(0)),
    oracle: () => 1 }, { trials: 1 });
  assert.ok(Date.now() - t0 < 5000);
  let proto = {}; for (let i = 0; i < 50000; i++) proto = Object.create(proto);
  const input = Object.create(proto);
  input.claim = "c"; input.falsifier = "f";
  input.evidence = [{ kind: "test", ok: true }];
  const t1 = Date.now();
  p.proof(input);
  assert.ok(Date.now() - t1 < 5000);
  assert.equal(p.proof({ get claim() { return Promise.reject(new Error("x")); },
    falsifier: "f", evidence: [{ kind: "test", ok: true }] }).verdict, "UNJUDGED");
  await new Promise(res => setTimeout(res, 20));
});
test("adopted boundary refuter round27: boundary input contain, mutate src, cap drain", async () => {
  const p = createPlus();
  assert.equal(adjudicate({ finder: Promise.reject(new Error("x")), judge: "b",
    evidence: [{ kind: "t", ok: true }] }).verdict, "UNKNOWN");
  assert.equal(p.huntSafety("mutateWhileView",
    s => JSON.parse(JSON.stringify(s)), [{ x: Promise.reject(new Error("x")) }]).caught, false);
  let n = 0;
  p.huntSafety("swallowedError", () => ({ get error() {
    return n++ ? Promise.reject(new Error("x")) : "e"; } }));
  const big = Array(200005).fill(1); big[0] = Promise.reject(new Error("x"));
  p.huntSafety("swallowedError", () => big);
  await new Promise(res => setTimeout(res, 30));
  assert.ok(p.huntLogic(a => a.length, { gen: () => [Array(20).fill(1)],
    oracle: () => 20 }).caught === false);
});
test("adopted boundary refuter round28: entry contain, sparse, contain budget", async () => {
  const p = createPlus();
  p.hunt.submit({ id: "r28", title: "t", rootCause: "rc", finder: "a" });
  assert.equal(p.hunt.reproduce("r28", { by: Promise.reject(new Error("x")), ok: true, evidence: "log" }).ok, false);
  const t0 = Date.now();
  adjudicate({ finder: Array(50000000), judge: "b", evidence: [{ kind: "t", ok: true }] });
  assert.ok(Date.now() - t0 < 2000);
  let deep = { v: 1 }; for (let i = 0; i < 60000; i++) deep = { n: deep };
  const t1 = Date.now();
  const r = p.huntLogic(() => deep, { gen: () => [1], oracle: () => deep, eq: () => true });
  assert.ok(Date.now() - t1 < 5000);
  await new Promise(res => setTimeout(res, 30));
});
