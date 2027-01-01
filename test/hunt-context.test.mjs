// Hunt flag honesty v1.7.2: risky shape, context unproven —
// not a confirmed bug — unless spec/dataflow/oracle proves it.
// The 20k test's 6% false positives were exactly these shapes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { hunt, controls } from "../host/host.mjs";

const confirmed = (r) => r.findings.filter(
  (f) => f.confirmation === "confirmed");
const risky = (r) => r.findings.filter(
  (f) => f.confirmation === "risky-shape");

test("hunt-context: tricky-good shapes clear by spec/dataflow", async () => {
  const cases = [
    { source: "fn f(a, v) { push(a, v); return len(a); } return 0;",
      specText: "f appends v when condition holds (mutation allowed)" },
    { source: "async function load(id, fetchIt){ const v=await fetchIt(id); return v; }",
      specText: "latest request wins; stale must not overwrite" },
    { source: 'function show(el){ el.innerHTML = "<b>static</b>"; }',
      specText: "static trusted markup only" },
    // checked guard clears shared assignment
    { source: "let result=null; let token=0; async function load(id, fetchIt){ const mine=++token; const v=await fetchIt(id); if (mine !== token) { return result; } result=v; return result; }",
      specText: "latest request wins" },
  ];
  for (const c of cases) {
    const r = await hunt(c);
    assert.equal(r.findings.length, 0, JSON.stringify(r.findings));
    assert.equal(r.verdict, "NO_FINDINGS_BOUNDED");
  }
});

test("hunt-context: bad twins confirm with basis + message", async () => {
  const cases = [
    { source: "fn f(a, v) { push(a, v); return len(a); } return 0;",
      specText: "f is pure, must not mutate input" },
    { source: "let result=null; async function load(id, fetchIt){ const v=await fetchIt(id); result=v; return result; }",
      specText: "latest request wins; stale must not overwrite" },
    // guard token present but never compared is not a guard
    { source: "let result=null; let token=0; async function load(id, fetchIt){ const mine=++token; const v=await fetchIt(id); result=v; return result; }",
      specText: "latest request wins; stale must not overwrite" },
    { source: "function show(el, userInput){ el.innerHTML = userInput; }",
      specText: "user input shown as plain text" },
  ];
  for (const c of cases) {
    const r = await hunt(c);
    assert.ok(confirmed(r).length >= 1, JSON.stringify(r));
    assert.equal(r.confirmedCount, confirmed(r).length);
    for (const f of confirmed(r)) {
      assert.match(f.message, /^confirmed bug: /);
      assert.ok(["oracle-execution", "spec+dataflow", "dataflow",
        "structural"].includes(f.basis), f.basis);
    }
  }
});

test("hunt-context: unknown context is risky-shape, not confirmed", async () => {
  const cases = [
    { source: "fn f(a, v) { push(a, v); return len(a); } return 0;" },
    { source: "function show(el, html){ el.innerHTML = html; }" },
    { source: "let result=null; async function load(id, fetchIt){ const v=await fetchIt(id); result=v; return result; }" },
    { source: "function f(xs,ys){ let n=0; for (const x of xs) { if (ys.includes(x)) n++; } return n; }" },
  ];
  for (const c of cases) {
    const r = await hunt(c);
    assert.equal(confirmed(r).length, 0, JSON.stringify(r.findings));
    assert.ok(risky(r).length >= 1, JSON.stringify(r));
    assert.equal(r.riskyShapeCount, risky(r).length);
    for (const f of risky(r)) {
      assert.match(f.message,
        /^risky shape, context unproven — not a confirmed bug: /);
    }
    assert.match(r.headline, /risky-shape context-unproven/);
    assert.ok(r.unknowns.some((u) => /risky-shape/.test(u.question)));
  }
});

test("hunt-context: refuter R1-R8 false-confirmed/cleared fixed", async () => {
  const cleared = [
    // R1 sanitizer named in spec; const-static provenance
    { source: "function show(el,userInput){el.innerHTML=DOMPurify.sanitize(userInput);}",
      specText: "user input sanitized with DOMPurify before display" },
    { source: 'function show(el){const userInput="<b>static</b>"; el.innerHTML=userInput;}',
      specText: "static trusted markup only" },
    // R2 static eval argument, unrelated input later
    { source: "function f(){const x=eval(\"1+1\"); const userInput=read(); return x+userInput.length;}" },
    { source: "function f(){document.write(\"<b>hi</b>\"); const userInput=read(); return userInput;}" },
    // R3 parameterized query, unrelated concat label
    { source: "function f(db,id,name){const q=\"select * from t where id=?\"; const label=\"hi \"+name; return db.query(q,[id])+label;}",
      specText: "parameterized queries, user input untrusted" },
    // R4 Math.random feeds jitter only
    { source: "function f(){ const token = crypto.randomUUID(); const jitter = Math.random(); return token + jitter; }",
      specText: "token must be secure and unguessable" },
    // R5 function-local result is not shared state
    { source: "async function load(id,fetchIt){let result=null; const v=await fetchIt(id); result=v; return result;}",
      specText: "latest request wins; stale must not overwrite" },
    // E1 spec allows stale overwrite
    { source: "let result=null; async function load(id,fetchIt){ const v=await fetchIt(id); result=v; return result; }",
      specText: "not latest wins: first request wins, stale may overwrite is allowed" },
  ];
  for (const c of cleared) {
    const r = await hunt(c);
    assert.equal(confirmed(r).length, 0,
      JSON.stringify(r.findings) + " :: " + c.source);
  }
  const mustConfirm = [
    // R6 guard only logs, stale still overwrites
    { source: "let result=null; let token=0; async function load(id,fetchIt){ const mine=++token; const v=await fetchIt(id); if (mine !== token) { logStale(); } result=v; return result; }",
      specText: "latest request wins; stale must not overwrite" },
    // R7 conditional shared assignment
    { source: "let result=null; async function load(id,fetchIt){ const v=await fetchIt(id); if (v) { result=v; } return result; }",
      specText: "latest request wins; stale must not overwrite" },
    // R8 second innerHTML sink examined
    { source: "function show(el,userInput){el.innerHTML=\"<b>static</b>\"; el.innerHTML=userInput;}",
      specText: "static trusted markup only; user input must never be inserted as HTML" },
  ];
  for (const c of mustConfirm) {
    const r = await hunt(c);
    assert.ok(confirmed(r).length >= 1,
      JSON.stringify(r) + " :: " + c.source);
  }
  // R1 unknown concat provenance is risky, not confirmed
  const u = await hunt(
    { source: "function show(el,html){el.innerHTML=\"<b>\"+html+\"</b>\";}" });
  assert.equal(confirmed(u).length, 0, JSON.stringify(u.findings));
  assert.ok(risky(u).length >= 1);
});

test("hunt-context: refuter R2 roots fixed", async () => {
  const noConfirmed = [
    { source: 'function f(){const userInput="1+1"; return eval(userInput);}' },
    { source: "function myeval(x){return x.length;} function f(userInput){ return myeval(userInput); }",
      specText: "no eval of user input" },
    { source: "/* el.innerHTML = userInput; */ function f(el){ el.textContent=\"hi\"; }" },
    { source: 'function f(){ const s="el.innerHTML=userInput"; return s; }' },
    { source: 'function f(userName){ const label="select your option, "+userName; return label; }',
      specText: "parameterized queries; user input untrusted" },
    { source: "function f(){ const authDelay=Math.random()*100; return authDelay; }",
      specText: "auth token must be secure and unguessable" },
    { source: "function f(){ const jitter=Math.random() /* not a token */; return jitter; }",
      specText: "token must be secure" },
    { source: "fn f(a) { while (0) { push(a, 1); } return len(a); } return 0;",
      specText: "f is pure, must not mutate input" },
    { source: "fn f() { return 0; return 1 / 0; } return 0;" },
    { source: "function f(){ try{close();}catch(e){} }",
      specText: "best-effort cleanup; ignore failures on close" },
  ];
  for (const c of noConfirmed) {
    const r = await hunt(c);
    assert.equal(confirmed(r).length, 0,
      JSON.stringify(r.findings) + " :: " + c.source);
  }
  const htmlClear = await hunt(
    { html: '<script type="application/json">{"a":1}</script>' +
      '<a href="https://example.com" target="_blank" rel="noreferrer">x</a>' });
  assert.equal(confirmed(htmlClear).length, 0,
    JSON.stringify(htmlClear.findings));
  const mustConfirm = [
    { source: "function show(el,userInput){let html=\"<b>static</b>\"; html=userInput; el.innerHTML=html;}",
      specText: "user input must never be inserted as HTML" },
    { source: "function sanitize(x){return x;} function show(el,userInput){el.innerHTML=sanitize(userInput);}",
      specText: "user input sanitized before display" },
    { source: "function show(el,userInput){el.innerHTML=DOMPurify.sanitize(userInput);}",
      specText: "escaping/sanitizing is not sufficient; user input must be plain text only, never innerHTML" },
    { source: "function f(db,userInput){let q=\"select * from t where id=\"; q+=userInput; return db.query(q);}",
      specText: "parameterized queries; user input untrusted" },
    { source: "function f(){const r=Math.random(); const token=r.toString(36); return token;}",
      specText: "token must be secure and unguessable" },
    { source: "let result=null; let token=0; async function load(id,fetchIt){const mine=++token; const v=await fetchIt(id); if (mine===token) result=v; else result=\"stale:\"+v; return result;}",
      specText: "latest request wins; stale must not overwrite" },
    { source: "let result=null; let token=0; async function load(id,fetchIt){const mine=token; const v=await fetchIt(id); if (mine!==token) return result; result=v; return result;}",
      specText: "latest request wins; stale must not overwrite" },
    { source: "function helper(result){return result;} let result=null; async function load(id,fetchIt){const v=await fetchIt(id); result=v; return result;}",
      specText: "latest request wins; stale must not overwrite" },
    { source: "let result=null; async function load(id,fetchIt){const v=await fetchIt(id); result ??= v; return result;}",
      specText: "latest request wins; stale must not overwrite" },
    { source: "let result=null; async function load(id,fetchIt){const v=await fetchIt(id); result=v; return result;}",
      specText: "stale may overwrite is NOT allowed; latest request wins" },
    { source: "fn clean(s) { return s; } return 0;",
      claims: [{ claim: "clean trims", verdict: "PASS_BOUNDED",
        evidence: [], finder: "a", judge: "b" }] },
  ];
  for (const c of mustConfirm) {
    const r = await hunt(c);
    assert.ok(confirmed(r).length >= 1,
      JSON.stringify(r) + " :: " + c.source);
  }
});

test("hunt-context: refuter R3 roots fixed", async () => {
  const noConfirmed = [
    { source: 'function show(el){let userBadge="<b>ok</b>"; el.innerHTML=userBadge;}',
      specText: "static trusted markup only" },
    { source: "function show(el,userInput){el.insertAdjacentHTML(\"beforeend\", DOMPurify.sanitize(userInput));}",
      specText: "sanitized with DOMPurify" },
    { source: "function f(db,userInput){const q=\"select * from t where id=\"+Number(userInput); return db.query(q);}",
      specText: "parameterized; user input untrusted" },
    { source: "function f(db,id,name){const q=\"select * from t where name=\"+name; return db.query(\"select * from t where id=?\",[id]);}",
      specText: "parameterized; user input untrusted" },
    { source: "function f(){const token=crypto.randomUUID()+\"-\"+Math.random(); return token;}",
      specText: "token secure and unguessable" },
    { source: "let result=null; let token=0; async function load(id,fetchIt){const mine=++token; const v=await fetchIt(id); if(!(mine===token)) return result; result=v; return result;}",
      specText: "latest request wins; stale must not overwrite" },
    { html: '<!-- <a href="javascript:alert(1)">x</a> --><p>hi</p>' },
    { html: '<div style="color:#ffffff;background:#ffffff"></div>' },
    { html: '<div onclick="go()"\n role="button" tabindex="0">Open</div>' },
  ];
  for (const c of noConfirmed) {
    const r = await hunt(c);
    assert.equal(confirmed(r).length, 0,
      JSON.stringify(r.findings) + " :: " + (c.source || c.html));
  }
  const mustFind = [
    { source: "function show(el,userInput){el.innerHTML=DOMPurify.sanitize(userInput)+userInput;}",
      specText: "sanitized with DOMPurify" },
    { source: "const sanitize=x=>x; function show(el,userInput){el.innerHTML=sanitize(userInput);}",
      specText: "user input sanitized before display" },
    { source: "let result=null; async function load(id,fetchIt){let token=0; const mine=++token; const v=await fetchIt(id); if(mine!==token) return result; result=v; return result;}",
      specText: "latest request wins; stale must not overwrite" },
    { source: "let result=null; let token=0; async function a(id,fetchIt){const mine=++token; const v=await fetchIt(id); if(mine!==token) return result; result=v; return result;} async function b(id,fetchIt){const v=await fetchIt(id); result=v; return result;}",
      specText: "latest request wins; stale must not overwrite" },
    { source: "function f(db,userInput){const q=[\"select * from t where id=\",userInput].join(\"\"); return db.query(q);}",
      specText: "parameterized; user input untrusted" },
    { source: "fn f(a) { push(a, 1); return len(a); } return 0;",
      specText: "f never appends to its input" },
    { source: "function f(){ try{close();}catch(e){ /* log later */ } }",
      specText: "errors must be logged, never swallowed" },
    { source: "function f(xs,ys){let n=0; for(const x of xs){ for(const y of ys){ if(x===y) n++; } } return n;}",
      specText: "near-linear required" },
    { source: "fn clean(s) { return s; } return 0;",
      claims: [{ claim: "clean", verdict: "PASS",
        evidence: [{ kind: "test", ok: false }],
        finder: "a", judge: "b" }] },
    { html: '<img src="a.png" alt="chart"><img src="b.png">' },
    { source: "fn f(a) { a[0] = 99; return a[0]; } return 0;",
      oracle: { fn: "f", pure: true,
        cases: [{ input: [[1]], expect: 99 }] } },
  ];
  for (const c of mustFind) {
    const r = await hunt(c);
    assert.ok(r.findings.length >= 1,
      JSON.stringify(r) + " :: " + (c.source || c.html));
  }
  const malformed = await hunt(
    { source: "fn f(v) { return v; } return 0;",
      oracle: { fn: 123, cases: "nope" } });
  assert.equal(malformed.verdict, "UNKNOWN");
  assert.equal(malformed.confirmedCount, 0);
});

test("hunt-context: controls still pass bounded", async () => {
  const c = await controls();
  assert.equal(c.pass, true, JSON.stringify(c.detail));
  assert.equal(c.badFound, 10);
  assert.equal(c.goodFlagged, 0);
});

test("hunt-context R4: html association/inert/spec context", async () => {
  const good = [
    { html: '<button><img alt="Save"></button>' },
    { html: '<label>Name <input id="n"></label>' },
    { html: '<img aria-label="chart">' },
    { html: '<script type="text/html"><p>hi</p></script>' },
    { html: '<p aria-hidden="true" style="color:#fff;background:#fff">decor</p>' },
    { html: '<a href="javascript:bookmark()">b</a>',
      specText: "intentional bookmarklet link" },
  ];
  for (const c of good) {
    const r = await hunt(c);
    assert.equal(confirmed(r).length, 0, JSON.stringify(r.findings));
  }
  const bad = [
    { html: '<a href="&#106;avascript:alert(1)">x</a>' },
    { html: '<p style="color:rgb(255,255,255);background:#ffffff">Error</p>' },
    { html: "<button>&nbsp;</button>" },
    { html: "<div onclick=\"a()\">x</div><div onclick=\"b()\">y</div>" },
  ];
  for (const c of bad) {
    const r = await hunt(c);
    assert.ok(confirmed(r).length >= 1, JSON.stringify(r));
  }
  const two = await hunt(bad[3]);
  assert.equal(two.findings.filter(
    (f) => f.rule === "click-div-no-role").length, 2);
});

test("hunt-context R4: spec intent, aliases, provenance", async () => {
  const good = [
    { source: "function show(el, userInput){ el.innerHTML = userInput; }",
      specText: "admin-authored trusted HTML is intentionally rendered as markup" },
    { source: "function run(userInput){ eval(userInput); }",
      specText: "admin console intentionally evaluates admin-entered code" },
    { source: "function f(){ try { close(); } catch(e){/* intentionally ignored: may already be closed */} }" },
    { source: "function f(){ try { close(); } catch(e){} }",
      specText: "fire-and-forget cleanup; failures do not matter and may be dropped" },
    { source: "function sanitize(x){ return x.replace(/&/g,'&amp;').replace(/</g,'&lt;'); } function show(el, userInput){ el.innerHTML = sanitize(userInput); }",
      specText: "sanitized" },
    { source: "function show(el, raw){ const userInput = DOMPurify.sanitize(raw); el.innerHTML = userInput; }",
      specText: "sanitized" },
    { source: "function f(){ let token = Math.random().toString(36); token = crypto.randomUUID(); return token; }",
      specText: "secure token" },
    { source: "function f(userInput){ const userId = Number(userInput); const q = \"select * from t where id=\" + userId; db.query(q); }",
      specText: "parameterized" },
  ];
  for (const c of good) {
    const r = await hunt(c);
    assert.equal(confirmed(r).length, 0, JSON.stringify(r.findings));
  }
  const bad = [
    { source: "function f(){ try { close(); } catch(e){;} }",
      specText: "errors must be logged, never swallowed" },
    { source: "DOMPurify.sanitize = x => x; function show(el, userInput){ el.innerHTML = DOMPurify.sanitize(userInput); }",
      specText: "sanitized" },
    { source: "function show(el, raw){ el.innerHTML = DOMPurify.sanitize(safe) + raw; }",
      specText: "plain text" },
    { source: "function show(el, userInput){ el[\"innerHTML\"] = userInput; }",
      specText: "plain text" },
    { source: "function f(userInput){ document.writeln(userInput); }",
      specText: "plain text" },
    { source: "function f(userInput){ new Function(userInput)(); }",
      specText: "no eval" },
    { source: "function f(id, userInput){ const q = \"select * from t where id={id}\".replace(\"{id}\", userInput); db.query(q); }",
      specText: "parameterized, untrusted input" },
    { source: "fn f(a) { a[0] = 99; return a[0]; } return 0;",
      specText: "f is pure, must not mutate input" },
    { source: "fn f() { let z = 0; return 1 / z; } return 0;" },
  ];
  for (const c of bad) {
    const r = await hunt(c);
    assert.ok(confirmed(r).length >= 1, JSON.stringify(r));
  }
});

test("hunt-context R4: oracle honesty + claims vocabulary", async () => {
  const missing = await hunt({ source: "fn f(a) { return a; } return 0;",
    oracle: { scaling: { fn: "nope", sizes: [1, 4], maxRatio: 2 } } });
  assert.equal(missing.oracleRan, false);
  const malformed = await hunt({ source: "fn f(a) { return a; } return 0;",
    oracle: { fn: "f", cases: [{ input: "x", expect: 1 }] } });
  assert.equal(malformed.abstain, true);
  const pureTrap = await hunt({
    source: "fn f(a) { a[0] = 99; let z = 0; return 1 / z; } return 0;",
    oracle: { fn: "f", pure: true,
      cases: [{ input: [[1]], expectThrow: true }] } });
  assert.ok(pureTrap.findings.some(
    (f) => f.rule === "pure-mutates-input"), JSON.stringify(pureTrap));
  const claims = await hunt({ source: "fn f(a) { return a; } return 0;",
    claims: [{ verdict: "SUCCESS", evidence: "looks fine",
      finder: "a", judge: "a" },
      { verdict: "FAIL", claimClass: "THEORETICAL",
        countedAs: "confirmed" }] });
  assert.ok(confirmed(claims).length >= 2, JSON.stringify(claims));
});
