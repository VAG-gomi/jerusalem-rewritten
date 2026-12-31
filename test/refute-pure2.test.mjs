// Regressions: blind-refuter candidates A/B/C reproduced 2026-12-31,
// ledger-fixed (detention type confusion, headline malformed-clean,
// CLI exit dishonesty). Controls: good still runs, held still detains.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import * as cand from "../src/index.mjs";
import { call } from "../host/host.mjs";
const SRC = "return 7;";
const bind = cand.bindToken(cand.parseSource(SRC));
const LAW = `ASL [source: creator]\nGOAL [x]\nHOLD [secret]\nACT [go bind:${bind}]\nVERIFY [ok]\nREPORT [d proof: abc123]`;
const guarded = (extra) =>
  call("run", JSON.stringify({ law: LAW, source: SRC, ...extra }));

function cli(cmd, payload) {
  return new Promise((resolve, reject) => {
    const p = spawn("node", ["host/cli.mjs", cmd]);
    let stdout = "";
    p.stdout.on("data", (d) => { stdout += d; });
    p.on("error", reject);
    p.on("close", (code) => resolve({ code, out: JSON.parse(stdout) }));
    p.stdin.end(payload);
  });
}

test("pure2 detention type confusion fails closed", async () => {
  assert.equal((await guarded({})).ran, true); // control good
  assert.equal((await guarded(
    { action: "save", heldActions: ["save"] })).ran, false); // control held
  for (const extra of [
    { action: "save", heldActions: "save" },
    { action: 123, heldActions: ["save"] },
    { action: ["save"], heldActions: ["save"] },
    { action: "save", heldActions: [123] },
    { route: 123 },
    { law: 123 },
    { source: 123 },
  ]) {
    const got = await guarded(extra);
    assert.equal(got.ran, false, JSON.stringify(extra));
    assert.match(got.why, /^malformed_/);
  }
});

test("pure2 headline malformed never clean", async () => {
  for (const payload of ["not json", "{}", '{"classes":"x"}',
                         '{"classes":[123]}']) {
    const got = await call("headline", payload);
    assert.equal(got.ok, false, payload);
    assert.equal(got.verdict, "UNKNOWN", payload);
    assert.match(got.headline, /UNKNOWN/);
  }
  const good = await call("headline",
    JSON.stringify({ classes: ["REAL", "EDGE"] }));
  assert.match(good.headline, /1 REAL \+ 1 EDGE/); // control
});

test("pure2 CLI exit honesty", async () => {
  const unknown = await cli("adjudicate", JSON.stringify({
    finder: "a", judge: "b", evidence: [{ kind: "test", ok: true }],
    falsifier: "x", unknowns: ["big"] }));
  assert.equal(unknown.out.verdict, "UNKNOWN");
  assert.equal(unknown.code, 1);
  const fail = await cli("property", JSON.stringify(
    { name: "broken_clamp", seed: 1, trials: 500 }));
  assert.equal(fail.out.verdict, "FAIL");
  assert.equal(fail.code, 1);
  const hunt = await cli("hunt", "{}");
  assert.equal(hunt.out.verdict, "UNKNOWN");
  assert.equal(hunt.code, 1);
  const good = await cli("eval", '{"source":"return 6*7;"}');
  assert.equal(good.out.value, 42);
  assert.equal(good.code, 0); // control
});
