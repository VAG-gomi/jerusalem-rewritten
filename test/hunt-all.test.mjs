// Integrated all-kinds hunt (layer3) — UNKNOWN prompt architecture tests.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createPlus, huntAll, runAllBugsControls, ALLBUGS_KINDS, VERSION } from "../src/plus/index.mjs";

test("version is the integrated release", () => assert.equal(VERSION, "0.15.0"));
test("ten kinds", () => assert.equal(ALLBUGS_KINDS.length, 10));

test("unprobed input abstains UNKNOWN, never PASS/clean", async () => {
  const r = await huntAll({});
  assert.equal(r.verdict, "UNKNOWN"); assert.equal(r.abstain, true);
  assert.match(r.nextPrompt, /Resolve UNKNOWN/);
});

test("malformed input abstains UNKNOWN", async () => {
  for (const bad of [null, [], { source: 3 }, { bogus: 1 }, { oracle: [] }]) {
    const r = await huntAll(bad);
    assert.equal(r.verdict, "UNKNOWN", JSON.stringify(bad));
  }
});

test("oracle-probed logic bug is a finding with fix prompt", async () => {
  const r = await huntAll({ source: "function clamp(v){ return v; }",
    specText: "clamp caps at 3",
    oracle: { fn: "clamp", cases: [{ input: [5], expect: 3 }] } });
  assert.equal(r.verdict, "FINDINGS");
  assert.ok(r.byKind.logic.length > 0);
  assert.match(r.nextPrompt, /Fix \+ re-verify/);
  assert.ok(r.unknowns.some(u => u.loadBearing === false)); // coverage bound kept
});

test("clean within coverage is NO_FINDINGS_BOUNDED, never PASS", async () => {
  const r = await huntAll({ source: "function clamp(v){ return Math.min(v,3); }",
    specText: "clamp caps at 3",
    oracle: { fn: "clamp", cases: [{ input: [5], expect: 3 }, { input: [2], expect: 2 }] } });
  assert.equal(r.verdict, "NO_FINDINGS_BOUNDED");
  assert.match(r.bound, /NOT proof/);
  assert.match(r.nextPrompt, /owner eye/);
});

test("no oracle: static-only result carries load-bearing UNKNOWN prompt", async () => {
  const r = await huntAll({ source: "function f(x){ return x + 1; }" });
  assert.equal(r.oracleRan, false);
  assert.match(r.nextPrompt, /Resolve UNKNOWN/);
});

test("instance huntAll registers unknowns into the leash register", async () => {
  const plus = createPlus({ name: "t" });
  const r = await plus.huntAll({});
  assert.equal(r.verdict, "UNKNOWN");
  assert.ok(plus.unknowns.open().length > 0);
  assert.match(plus.nextPrompt({ cycle: 0, cap: 5 }).prompt, /UNKNOWN|Controls/);
});

test("builtin all-kinds controls: 10 bad found, 0 good flagged", async () => {
  const c = await runAllBugsControls();
  assert.equal(c.pass, true, JSON.stringify(c.detail));
  assert.equal(c.badFound, 10); assert.equal(c.goodFlagged, 0);
});
