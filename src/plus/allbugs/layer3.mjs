// Jerusalem Plus allbugs layer3 — next shape (CARD18): real host +
// supplied spec/oracle per target. Composes layer2 (AST/text/UI/claims)
// WITHOUT its spec (oracle3 owns execution, kind-classified by evidence),
// plus static3 generalised classes and ui3. Zero deps.
// Bound: oracle proves only supplied spec coverage; unprobed = UNKNOWN.
import vm from "node:vm";
import { huntAll2, KINDS } from "./layer2.mjs";
export { KINDS };

const F = (kind, rule, evidence, cls = "REAL") =>
  ({ kind, rule, line: 0, evidence: String(evidence ?? "").trim().slice(0, 200), class: cls, layer: "layer3" });
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const typeOf = v => v === null ? "null" : Array.isArray(v) ? "array" : typeof v;

export const CATEGORY_KIND = {
  value: "logic", logic: "logic", boundary: "logic",
  type: "type", coercion: "type",
  trap: "safety", safety: "safety", crash: "safety", guard: "safety",
  data: "data", roundtrip: "data", serialization: "data", parse: "data", format: "data",
  effect: "effect", purity: "effect", cleanup: "effect", leak: "effect",
  ordering: "concurrency", race: "concurrency", concurrency: "concurrency", stale: "concurrency",
  auth: "security", injection: "security", escape: "security", security: "security", xss: "security",
  claim: "claims", claims: "claims",
  ui: "ui", accessibility: "ui", contrast: "ui",
  scaling: "performance", performance: "performance", complexity: "performance",
};
const kindOfCat = c => CATEGORY_KIND[String(c || "value").toLowerCase()] || "logic";

// ---------- oracle3: execute target against supplied spec ----------
async function probeOracle3(source, oracle) {
  const out = []; let scalingInfo = null;
  if (!oracle || typeof oracle !== "object")
    return { findings: out, ran: false, bound: "no oracle supplied: execution UNKNOWN, not clean" };
  const names = new Set();
  if (oracle.fn) names.add(oracle.fn);
  if (oracle.roundtrip) { names.add(oracle.roundtrip.encode); names.add(oracle.roundtrip.decode); }
  if (oracle.scaling?.fn) names.add(oracle.scaling.fn);
  for (const n of oracle.fns || []) names.add(n);
  // also collect top-level function/const names so scenarios can use any
  for (const m of String(source).matchAll(/(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/g)) names.add(m[1]);
  for (const m of String(source).matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(/g)) names.add(m[1]);
  const calls = [], storageWrites = [], timers = [];
  const ctx = vm.createContext(Object.create(null));
  // Host globals (cycle 25 false class): vm context lacks Node/web
  // standard globals; code using URL/TextEncoder/etc. is correct host
  // code, not a bug. Inject the standard library surface a real host
  // provides; genuinely absent host objects (document/window) abstain
  // UNKNOWN below, never a fake REAL.
  for (const g of ["URL","URLSearchParams","TextEncoder","TextDecoder","atob","btoa",
    "structuredClone","queueMicrotask","AbortController","AbortSignal","Blob","File",
    "Headers","Request","Response","FormData","Event","EventTarget","CustomEvent",
    "MessageChannel","BroadcastChannel","performance","crypto","navigator",
    // cross-realm identity (cycle 27): host constructors so instanceof
    // in scenarios matches values returned by host APIs (TextEncoder...)
    "Uint8Array","Uint8ClampedArray","Int8Array","Uint16Array","Int16Array",
    "Uint32Array","Int32Array","Float32Array","Float64Array","BigInt64Array",
    "BigUint64Array","ArrayBuffer","SharedArrayBuffer","DataView","Map","Set",
    "WeakMap","WeakSet","Date","RegExp","Promise","Error","TypeError","RangeError",
    "SyntaxError","ReferenceError","EvalError","URIError","AggregateError","Intl"])
    if (typeof globalThis[g] !== "undefined") ctx[g] = globalThis[g];
  const envUnknown = [];
  const hostGlobalMissing = e => {
    const m = /^([A-Za-z_$][\w$]*) is not defined/.exec(String(e?.message || e));
    return m && ["document","window","location","history","alert","prompt","confirm",
      "requestAnimationFrame","cancelAnimationFrame","getComputedStyle","matchMedia",
      "XMLHttpRequest","WebSocket","Worker","indexedDB","caches","Notification"].includes(m[1])
      ? m[1] : null;
  };
  ctx.console = { log() {}, warn() {}, error() {} };
  ctx.setTimeout = setTimeout; ctx.clearTimeout = clearTimeout;
  ctx.setInterval = (...a) => { const id = setInterval(...a); timers.push(id); return id; };
  ctx.clearInterval = clearInterval;
  ctx.__calls = calls;
  const storage = () => ({ getItem: () => null, setItem: (k, v) => storageWrites.push([k, String(v)]),
    removeItem: k => storageWrites.push([k, null]), clear: () => storageWrites.push(["__clear", null]) });
  ctx.localStorage = storage(); ctx.sessionStorage = storage();
  ctx.fetch = (...a) => { calls.push(["fetch", ...a.map(String)]); return Promise.resolve({ ok: true, json: async () => ({}), text: async () => "" }); };
  let fns;
  try {
    const setup = oracle.setup ? String(oracle.setup) + "\n" : "";
    const collect = [...names].filter(Boolean)
      .map(n => `${JSON.stringify(n)}: typeof ${n}!=="undefined"?${n}:undefined`).join(",");
    fns = new vm.Script(`${setup}${source}\n;({${collect}})`, { filename: "target.js" })
      .runInContext(ctx, { timeout: 1000 });
  } catch (e) {
    return { findings: [F("safety", "oracle-load-failed", e.message || e, "EDGE")], ran: false,
      bound: "target did not load under oracle: execution UNKNOWN" };
  }
  const evalExpr = expr => { try { return new vm.Script(`(${expr})`).runInContext(ctx, { timeout: 500 }); } catch { return null; } };
  const withTimeout = (p, ms = 1500) => new Promise((resolve, reject) => {
    const id = setTimeout(() => reject(new Error("oracle timeout")), ms);
    Promise.resolve(p).then(v => { clearTimeout(id); resolve(v); },
      e => { clearTimeout(id); reject(e); });
  });
  const callSync = (fn, args, timeout = 500) => {
    ctx.__fn = fn; ctx.__args = args;
    return new vm.Script("__fn(...__args)").runInContext(ctx, { timeout });
  };
  const call = async (fn, args) => { const r = callSync(fn, args); return await withTimeout(r); };
  const fn = oracle.fn ? fns[oracle.fn] : null;
  if (oracle.fn && typeof fn !== "function" && (oracle.cases?.length || oracle.property || oracle.invariant))
    out.push(F("logic", "oracle-fn-missing", oracle.fn + " not defined by target", "EDGE"));

  const checkers = [];
  if (oracle.property) { const p = evalExpr(oracle.property); if (p) checkers.push(["property", p, kindOfCat(oracle.propertyCategory)]); }
  if (oracle.invariant) { const p = evalExpr(oracle.invariant); if (p) checkers.push(["invariant", p, kindOfCat(oracle.invariantCategory)]); }
  const domain = oracle.domain ? evalExpr(oracle.domain) : null;

  const runCase = async (rawInput, c, label) => {
    let input = Array.isArray(rawInput) ? rawInput : rawInput === undefined ? [] : [rawInput];
    // Arity disambiguation (cycle 23): fn.length===1 with input length>1
    // means input IS the single array argument, not an argument list.
    if (fn && fn.length === 1 && Array.isArray(rawInput) && rawInput.length > 1) input = [rawInput];
    if (Array.isArray(rawInput) && input.length === 0 && fn && fn.length >= 1) input = [[]];
    const before = JSON.stringify(input);
    let got, err = null;
    try { got = await call(fn, structuredClone(input)); } catch (e) { err = e; }
    if (c.expectThrow) {
      if (!err) out.push(F("safety", "expected-trap-missing", `${label} ${before} did not throw (got ${JSON.stringify(got)})`));
      return;
    }
    if (err) {
      const missing = hostGlobalMissing(err);
      if (missing) { envUnknown.push(missing); return; }
      const k = /timeout/i.test(String(err.message)) ? "performance" : "safety";
      out.push(F(k, k === "performance" ? "probe-timeout" : "probe-threw",
        `${label} ${before} -> ${String(err.message || err).slice(0, 100)}`));
      return;
    }
    if ("expect" in c && !eq(got, c.expect)) {
      // kind by evidence: type mismatch is type, else logic (data if fn is codec-shaped)
      let k = "logic";
      if (typeOf(got) !== typeOf(c.expect)) k = "type";
      else if (/parse|encode|decode|serial|format|convert|csv|json|date|money|cent/i.test(String(oracle.fn || ""))) k = "data";
      out.push(F(k, "probe-mismatch", `${label} ${before} got ${JSON.stringify(got)} want ${JSON.stringify(c.expect)}`));
    }
    if (c.expectType && typeOf(got) !== c.expectType
        && !(c.expectType === "object" && got !== null && typeof got === "object"))
      out.push(F("type", "probe-type-mismatch", `${label} ${before} got type ${typeOf(got)} want ${c.expectType}`));
    if (c.expectContains !== undefined && !String(got).includes(String(c.expectContains)))
      out.push(F(kindOfCat(c.category || "value"), "probe-missing-content", `${label} ${before} got ${JSON.stringify(got)} missing ${JSON.stringify(c.expectContains)}`));
    if (c.expectNotContains !== undefined && String(got).includes(String(c.expectNotContains)))
      out.push(F(kindOfCat(c.category || "security"), "probe-forbidden-content", `${label} ${before} got ${JSON.stringify(got)} contains forbidden ${JSON.stringify(c.expectNotContains)}`));
    for (const [name, p, k] of checkers) {
      let ok; try { ok = p(got, structuredClone(input)); } catch { ok = false; }
      if (!ok) out.push(F(k, `probe-${name}-violated`, `${label} ${before} -> ${JSON.stringify(got)}`));
    }
    if (oracle.pure) {
      const args = structuredClone(input), b = JSON.stringify(args);
      let again, err2 = null;
      try { again = await call(fn, args); } catch (e) { err2 = e; }
      if (JSON.stringify(args) !== b)
        out.push(F("effect", "oracle-arg-mutation", `${label} mutated input ${b} -> ${JSON.stringify(args)}`));
      if (!err2 && again !== undefined && !eq(again, got))
        out.push(F("effect", "oracle-nondeterminism", `${label} same input ${before}: ${JSON.stringify(got)} vs ${JSON.stringify(again)}`));
    }
  };
  if (fn) for (const c of oracle.cases || []) await runCase(c.input, c, "case");

  // boundary mutation, invariant/property-checked only (no invented expect).
  // Inferred domain (cycle 19): mutations must preserve sign and pairwise
  // ordering relations that hold in every supplied case — mutating hi
  // below lo makes a clamp property unsatisfiable, which is the
  // finder's invalid domain, not a bug. Explicit domain still applies.
  if (fn && checkers.length) {
    const normInput = c => { const a = Array.isArray(c.input) ? c.input : c.input === undefined ? [] : [c.input];
      return fn && fn.length === 1 && Array.isArray(c.input) && c.input.length > 1 ? [c.input] : a; };
    const caseInputs = (oracle.cases || []).map(normInput);
    const inferredOk = m => {
      for (let i = 0; i < m.length; i++) {
        if (typeof m[i] !== "number") continue;
        const vals = caseInputs.map(a => a[i]).filter(v => typeof v === "number");
        if (vals.length && vals.every(v => v > 0) && !(m[i] > 0)) return false;
        if (vals.length && vals.every(v => v >= 0) && !(m[i] >= 0)) return false;
        if (vals.length && vals.every(v => v < 0) && !(m[i] < 0)) return false;
        for (let j = 0; j < m.length; j++) {
          if (i === j || typeof m[j] !== "number") continue;
          const pairs = caseInputs.filter(a => typeof a[i] === "number" && typeof a[j] === "number");
          if (pairs.length >= 2 && pairs.every(a => a[i] <= a[j]) && !(m[i] <= m[j])) return false;
          if (pairs.length >= 2 && pairs.every(a => a[i] >= a[j]) && !(m[i] >= m[j])) return false;
        }
      }
      return true;
    };
    const seen = new Set();
    for (const c of oracle.cases || []) {
      const base = normInput(c);
      const muts = [];
      base.forEach((v, i) => {
        const variants = typeof v === "number" ? [0, -1, 1, v - 1, v + 1]
          : typeof v === "string" ? ["", v + " ", v.toUpperCase()]
          : Array.isArray(v) ? [[], [...v].reverse()]
          : v && typeof v === "object" ? [{}] : [];
        for (const nv of variants) { const m = structuredClone(base); m[i] = nv; muts.push(m); }
      });
      for (const m of muts) {
        const key = JSON.stringify(m); if (seen.has(key)) continue; seen.add(key);
        if (!inferredOk(m)) continue;
        if (domain) { let valid; try { valid = domain(structuredClone(m)); } catch { valid = false; } if (!valid) continue; }
        let got, err = null;
        try { got = await call(fn, structuredClone(m)); } catch (e) { err = e; }
        if (err) continue;
        for (const [name, p, k] of checkers) {
          let ok; try { ok = p(got, structuredClone(m)); } catch { ok = false; }
          if (!ok) out.push(F(k, `boundary-${name}-violated`, `mutated ${key} -> ${JSON.stringify(got)}`));
        }
      }
    }
  }

  for (const m of oracle.metamorphic || []) {
    const rel = evalExpr(m.relation); if (!rel || !fn) continue;
    for (const input of m.inputs || []) {
      let ok;
      try { ok = await withTimeout(rel((...a) => callSync(fn, a), structuredClone(input))); } catch { ok = false; }
      if (!ok) out.push(F(kindOfCat(m.category), "metamorphic-violated", `${m.name || "relation"} on ${JSON.stringify(input)}`));
    }
  }

  if (oracle.roundtrip) {
    const enc = fns[oracle.roundtrip.encode], dec = fns[oracle.roundtrip.decode];
    if (typeof enc === "function" && typeof dec === "function")
      for (const s of oracle.roundtrip.samples || []) {
        let back, err = null;
        try { back = await call(dec, [await call(enc, [structuredClone(s)])]); } catch (e) { err = e; }
        if (err) out.push(F("data", "roundtrip-threw", err.message || err));
        else if (!eq(back, s)) out.push(F("data", "roundtrip-asymmetry", `${JSON.stringify(s)} -> ${JSON.stringify(back)}`));
      }
  }

  // scenarios + claimChecks: host-stated intended behaviour, executed
  const api = { fn, fns, calls, storageWrites, eq,
    sleep: ms => new Promise(r => setTimeout(r, ms)),
    now: () => Date.now() };
  for (const s of oracle.scenarios || []) {
    const code = evalExpr(s.code);
    if (typeof code !== "function") { out.push(F(kindOfCat(s.category), "scenario-unloadable", s.name || "", "EDGE")); continue; }
    let r, err = null;
    try { r = await withTimeout(code(api), s.timeoutMs || 3000); } catch (e) { err = e; }
    const ok = !err && (r === true || (r && typeof r === "object" && r.ok === true));
    const missingS = err && hostGlobalMissing(err);
    if (missingS) envUnknown.push(missingS);
    else if (!ok) out.push(F(kindOfCat(s.category), "scenario-violated",
      `${s.name || "scenario"}${err ? " threw " + String(err.message || err).slice(0, 100) : r && r.evidence ? " " + r.evidence : ""}`));
  }
  for (const c of oracle.claimChecks || []) {
    const code = evalExpr(c.code);
    if (typeof code !== "function") continue;
    let got, err = null;
    try { got = await withTimeout(code(api), 3000); } catch (e) { err = e; }
    const missingC = err && hostGlobalMissing(err);
    if (missingC) envUnknown.push(missingC);
    else if (err || !eq(got, c.expect))
      out.push(F("claims", "claim-vs-measured", `${c.claim || "claim"} measured ${err ? "threw " + err.message : JSON.stringify(got)} want ${JSON.stringify(c.expect)}`));
  }

  // scaling probe: warmup (JIT) + interleaved median repeats, noise floor.
  // Best-of without warmup missed quadratic-by-rescan in cycle 18
  // (small-size time inflated by JIT, ratio compressed under threshold).
  if (oracle.scaling) {
    const sfn = fns[oracle.scaling.fn || oracle.fn];
    const make = evalExpr(oracle.scaling.makeInput);
    if (typeof sfn === "function" && typeof make === "function") {
      const sizes = oracle.scaling.sizes || [200, 800];
      let timedOut = false;
      const runOnce = async n => {
        let args = make(n);
        if (sfn.length === 1 && Array.isArray(args) && args.length > 1 && !Array.isArray(args[0])) args = [args];
        const t0 = performance.now();
        try { await call(sfn, Array.isArray(args) ? args : [args]); }
        catch (e) { if (/timeout/i.test(String(e.message))) timedOut = true; }
        return performance.now() - t0;
      };
      const median = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? Infinity;
      const measure = async sz => {
        await runOnce(sz[0]); // warmup, untimed
        const samples = sz.map(() => []);
        for (let rep = 0; rep < (oracle.scaling.repeats || 5); rep++)
          for (let i = 0; i < sz.length; i++) {
            samples[i].push(await runOnce(sz[i]));
            if (timedOut) break;
          }
        return samples.map(median);
      };
      // Adaptive amplification (cycle 22): supplied sizes may be too
      // small for a conclusive ratio; scale up until measurable.
      let curSizes = sizes, times = await measure(curSizes);
      for (let amp = 0; amp < 3 && !timedOut && times[times.length - 1] < 20; amp++) {
        curSizes = curSizes.map(n => n * 2);
        times = await measure(curSizes);
      }
      var scalingSizes = curSizes;
      const ratio = times[times.length - 1] / Math.max(times[0], 0.01);
      // Near-linear expectation: time ratio ~= size ratio. A supplied
      // maxRatio below that flags correct linear code (cycle 20), so
      // effective threshold is max(supplied, 1.5x linear expectation);
      // quadratic (sizeRatio^2) still clears it by a wide margin.
      const sizeRatio = scalingSizes[scalingSizes.length - 1] / scalingSizes[0];
      const maxRatio = Math.max(oracle.scaling.maxRatio || 8, sizeRatio * 1.5);
      scalingInfo = { times, ratio, sizeRatio,
        conclusiveLinear: !timedOut && times[times.length - 1] >= 20 && ratio <= sizeRatio * 1.35 };
      if (timedOut || (times[times.length - 1] > 5 && ratio > maxRatio))
        out.push(F("performance", "scaling-growth",
          `sizes ${scalingSizes.join("->")} times ${times.map(t => t.toFixed(1) + "ms").join("->")} ratio ${ratio.toFixed(1)} > ${maxRatio}${timedOut ? " (timeout)" : ""}`));
    }
  }
  for (const id of timers) clearInterval(id);
  const seen = new Set();
  return { findings: out.filter(f => { const k = f.kind + "|" + f.rule + "|" + f.evidence;
      if (seen.has(k)) return false; seen.add(k); return true; }),
    ran: true, scalingInfo, bound: "oracle: only supplied cases/properties/scenarios checked; unprobed behaviour UNKNOWN" +
      (envUnknown.length ? `; host global absent (${[...new Set(envUnknown)].join(",")}): UNKNOWN abstain/HOLD, not a finding` : "") };
}

// ---------- static3: generalised classes (ledger from cycles 13-17) ----------
function huntStatic3(source, specText, html) {
  const out = [], src = String(source || ""), spec = String(specText || ""), S = spec.toLowerCase();
  // index-at-length: always undefined (logic) — assignment excluded
  for (const m of src.matchAll(/([A-Za-z_$][\w$]*)\s*\[\s*\1\.length\s*\](?!\s*=(?!=))/g))
    out.push(F("logic", "index-at-length", `${m[1]}[${m[1]}.length] is always undefined`));
  // method on wrong primitive literal-typed var
  const prim = {};
  for (const m of src.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*("[^"]*"|'[^']*'|`[^`]*`|\d+(?:\.\d+)?|\[[^\]]*\]|\{[^}]*\}|true|false)/g))
    prim[m[1]] = m[2].startsWith("[") ? "array" : m[2].startsWith("{") ? "object"
      : /^["'`]/.test(m[2]) ? "string" : /^(true|false)$/.test(m[2]) ? "boolean" : "number";
  const methods = { string: ["push", "pop", "shift", "unshift", "splice", "sort", "toFixed"],
    number: ["push", "toUpperCase", "toLowerCase", "trim", "split", "map", "filter", "join"],
    array: ["toFixed", "toUpperCase", "trim"], object: ["push", "map", "filter", "join", "split"],
    boolean: ["push", "map", "trim"] };
  for (const [v, t] of Object.entries(prim))
    for (const meth of methods[t] || [])
      if (new RegExp(`\\b${v}\\s*\\.\\s*${meth}\\s*\\(`).test(src))
        out.push(F("type", "method-on-wrong-primitive", `${v} is ${t}, .${meth}() does not exist on it`));
  // nullable deref: spec says may be null/none, var from call dereferenced unguarded
  if (/may be null|returns null|or null|no \w+ exists|missing|not found|undefined when/.test(S))
    for (const m of src.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[^;\n]*\([^;\n]*\)\s*;/g)) {
      const v = m[1];
      if (new RegExp(`\\b${v}\\s*\\.(?!\\?)`).test(src.slice(m.index + m[0].length))
          && !new RegExp(`if\\s*\\(\\s*!?${v}\\b|${v}\\s*&&|${v}\\s*\\?\\.|${v}\\s*\\?\\?|${v}\\s*===?\\s*(null|undefined)|${v}\\s*!==?\\s*(null|undefined)`).test(src))
        out.push(F("safety", "nullable-deref-unguarded", `${v} may be null per spec, dereferenced without guard`, "EDGE"));
    }
  // timer/listener leak: created in effect/render/mount, no cleanup
  if (/setInterval\s*\(|addEventListener\s*\(|\.subscribe\s*\(/.test(src)
      && /useEffect|effect|mount|render|component/i.test(src + spec)
      && !/clearInterval|removeEventListener|unsubscribe|return\s*\(\)\s*=>|cleanup|dispose|abort/i.test(src))
    out.push(F("effect", "subscription-no-cleanup", "interval/listener/subscription created with no cleanup path", "EDGE"));
  // pure/render spec but storage/console/document write
  if (/pure|render/.test(S) && /localStorage\.|sessionStorage\.|document\.|console\.log/.test(src))
    out.push(F("effect", "pure-spec-side-effect", "pure/render spec, code writes storage/document/console", "EDGE"));
  // stale response: assign after await, spec wants latest/ordering, no token guard
  if (/latest|newest|ordering|out of order|stale|race|concurrent/.test(S)
      && /await/.test(src) && !/token|sequence|seq|requestId|generation|abort|AbortController|latestId|currentId|chain|queue|mutex|lock|serial/i.test(src)
      && /(?:result|state|current|latest|data|cache|store|value)\s*=[^=]|this\.\w+\s*=[^=]/.test(src.slice(src.indexOf("await"))))
    out.push(F("concurrency", "stale-response-no-guard", "async result assigned after await with no ordering/token guard", "EDGE"));
  // local calendar date via toISOString (UTC shift)
  if (/local|calendar date|yyyy-mm-dd|date string/.test(S) && /toISOString\s*\(\s*\)/.test(src))
    out.push(F("data", "utc-date-shift", "toISOString is UTC; local calendar date shifts near midnight", "EDGE"));
  // spec verb -> required operation absent (claims-vs-code)
  const verbs = [
    [/\btrim/, /\.trim\s*\(/, "trims"], [/\blowercase|lower-case/, /toLowerCase/, "lowercases"],
    [/\buppercase|upper-case/, /toUpperCase/, "uppercases"],
    [/\b(dedupe|deduplicate|unique|distinct)\b/, /new Set|new Map|indexOf|includes|filter|Object\.keys|reduce|hasOwnProperty|\bseen\b|\bcounts?\b|\bfreq/, "deduplicates"],
    [/\bsort/, /\.sort\s*\(|localeCompare/, "sorts"], [/\breverse/, /\.reverse\s*\(/, "reverses"],
    [/\b(escape|sanitize|sanitise)/, /replace|replaceAll|split\s*\([^)]*\)\s*\.\s*join|escape|sanitize|encode|''|""/, "escapes/sanitizes"],
    [/\bround(?!-trip|trip)(s|ed|ing)?\b/, /Math\.(round|floor|ceil|trunc)|toFixed/, "rounds"], [/\bclamp/, /Math\.min|Math\.max|clamp/, "clamps"],
    [/\bcache/, /Map|cache|memo/, "caches"], [/\b(retry|retries)\b/, /retry|attempt|for\s*\(|while\s*\(/, "retries"],
    [/\bvalidat/, /if\s*\(|throw|test\s*\(|match\s*\(/, "validates"],
  ];
  if (src && /return|=>/.test(src))
    for (const [re, op, label] of verbs)
      if (re.test(S) && !op.test(src))
        out.push(F("claims", "promised-operation-absent", `spec/claim says ${label}, code has no such operation`, "EDGE"));
  // quadratic-by-rescan: full-scan callback on the iterated collection
  // inside its own loop (filter/find/includes/indexOf/map/reduce)
  for (const m of src.matchAll(/for\s*\(\s*(?:const|let|var)\s+[A-Za-z_$][\w$]*\s+of\s+([A-Za-z_$][\w$]*)\s*\)/g)) {
    const coll = m[1], rest = src.slice(m.index, m.index + 600);
    if (new RegExp(`\\b${coll}\\s*\\.\\s*(filter|find|findIndex|includes|indexOf|map|reduce|some|every)\\s*\\(`).test(rest.slice(m[0].length)))
      out.push(F("performance", "quadratic-rescan-in-loop", `loop over ${coll} rescans ${coll} each iteration`, "EDGE"));
  }
  for (const m of src.matchAll(/for\s*\([^)]*<\s*([A-Za-z_$][\w$]*)\.length/g)) {
    const coll = m[1], rest = src.slice(m.index, m.index + 600);
    if (new RegExp(`\\b${coll}\\s*\\.\\s*(filter|find|findIndex|includes|indexOf)\\s*\\(`).test(rest.slice(m[0].length)))
      out.push(F("performance", "quadratic-rescan-in-loop", `index loop over ${coll} rescans ${coll} each iteration`, "EDGE"));
  }
  // unit claim vs ms constant: "60 seconds" / "2 minutes" / "1 hour" expiry etc.
  const unit = spec.match(/(\d+(?:\.\d+)?)\s*(seconds?|minutes?|hours?)\b/i);
  if (unit && /expir|ttl|timeout|cache|valid|session|token|refresh|interval/i.test(spec)) {
    const wantMs = Number(unit[1]) * (unit[2].startsWith("hour") ? 3600000 : unit[2].startsWith("minute") ? 60000 : 1000);
    const consts = [...src.matchAll(/\b(\d{3,})\b/g)].map(m => Number(m[1])).filter(n => n >= 1000);
    const exprs = [...src.matchAll(/(\d+(?:\.\d+)?)\s*\*\s*1000/g)].map(m => Number(m[1]) * 1000);
    const cands = [...consts, ...exprs];
    if (cands.length && !cands.includes(wantMs))
      out.push(F("claims", "unit-claim-mismatch", `spec ${unit[1]} ${unit[2]} = ${wantMs}ms, code constants ${cands.join(",")}`, "EDGE"));
  }
  return out;
}

// ---------- ui3 ----------
function luminance(hex) {
  const h = hex.replace("#", "");
  const v = h.length === 3 ? h.split("").map(c => c + c).join("") : h;
  if (!/^[0-9a-f]{6}$/i.test(v)) return null;
  const [r, g, b] = [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16) / 255)
    .map(c => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const NAMED = { white: "#ffffff", black: "#000000", red: "#ff0000", blue: "#0000ff",
  green: "#008000", gray: "#808080", grey: "#808080", yellow: "#ffff00", transparent: null };
function huntUI3(html, specText) {
  const out = [], text = String(html || ""), spec = String(specText || "");
  if (!text) return out;
  for (const m of text.matchAll(/style\s*=\s*"([^"]*)"|style\s*=\s*'([^']*)'/gi)) {
    const style = m[1] || m[2] || "";
    const fg = style.match(/(?:^|;)\s*color\s*:\s*([^;]+)/i)?.[1]?.trim().toLowerCase();
    const bg = style.match(/background(?:-color)?\s*:\s*([^;]+)/i)?.[1]?.trim().toLowerCase();
    if (fg && bg) {
      const f = NAMED[fg] ?? fg, b = NAMED[bg] ?? bg;
      if (f && b) {
        const lf = luminance(f), lb = luminance(b);
        if (lf !== null && lb !== null) {
          const ratio = (Math.max(lf, lb) + 0.05) / (Math.min(lf, lb) + 0.05);
          if (ratio < 2) out.push(F("ui", "invisible-text-contrast", `color ${fg} on background ${bg}: contrast ${ratio.toFixed(2)}`));
        }
      }
    }
    if (/outline\s*:\s*(none|0)/i.test(style) && !/:focus/.test(text))
      out.push(F("ui", "focus-outline-removed", "outline removed with no focus style", "EDGE"));
  }
  if (/<form\b/i.test(text))
    for (const m of text.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)) {
      const noType = !/type\s*=/i.test(m[1]);
      if (noType && (/must not submit|not submit|only toggles|does not submit/i.test(spec)
          || /toggle|help|show|hide|expand|collapse/i.test(m[2] + m[1])))
        out.push(F("ui", "button-default-submit", `button "${m[2].trim().slice(0, 30)}" in form has no type: defaults to submit`, "EDGE"));
    }
  for (const m of text.matchAll(/<input\b[^>]*>/gi))
    if (/placeholder\s*=/.test(m[0]) && !/aria-label|id\s*=/.test(m[0]) && !/<label/i.test(text))
      out.push(F("ui", "placeholder-only-label", m[0].slice(0, 90), "EDGE"));
  if (/disabled/.test(text) && /enabled|clickable|available/i.test(spec))
    out.push(F("claims", "promised-enabled-but-disabled", "spec enabled/clickable, html disabled", "EDGE"));
  // invisible interactive element: opacity 0 / visibility hidden / display none
  for (const m of text.matchAll(/<(button|a|input|select|textarea)\b[^>]*style\s*=\s*"([^"]*)"[^>]*>/gi))
    if (/opacity\s*:\s*0(?:\.0+)?\b|visibility\s*:\s*hidden|display\s*:\s*none/i.test(m[2])
        && !/hidden|sr-only|visually-hidden/i.test(spec))
      out.push(F("ui", "invisible-interactive", `<${m[1]}> style "${m[2]}" makes it invisible`));
  // aria-hidden container with focusable descendant (cycle 27 miss):
  // hidden from assistive tech but still keyboard-focusable.
  for (const m of text.matchAll(/<(\w+)\b[^>]*aria-hidden\s*=\s*["']true["'][^>]*>([\s\S]*?)<\/\1>/gi)) {
    const inner = m[2];
    const foc = inner.match(/<(a\b[^>]*href|button|input|select|textarea)\b[^>]*>/i)
      || inner.match(/<\w+\b[^>]*tabindex\s*=\s*["'](?!-1)\d+["'][^>]*>/i);
    if (foc && !/tabindex\s*=\s*["']-1["']|disabled/i.test(foc[0]))
      out.push(F("ui", "aria-hidden-focusable", `focusable ${foc[0].slice(0, 60)} inside aria-hidden=true`, "EDGE"));
  }
  if (/aria-hidden\s*=\s*["']true["']/i.test(text)
      && /<(a\b[^>]*href|button|input|select|textarea)\b[^>]*aria-hidden\s*=\s*["']true["']/i.test(text))
    out.push(F("ui", "aria-hidden-focusable", "focusable element itself aria-hidden=true", "EDGE"));
  // type=submit button that spec/label says must not submit.
  // Attribution matters (cycle 19): "Clear must not submit, only Save
  // submits" must not flag Save. Named allowed/forbidden labels win.
  if (/<form\b/i.test(text)) {
    const allowed = spec.match(/only\s+(?:the\s+)?([A-Za-z]+)\s+(?:button\s+)?submits/i)?.[1]?.toLowerCase();
    const forbidden = spec.match(/([A-Za-z]+)\s+(?:button\s+)?(?:must not|does not|should not|never)\s+submit/i)?.[1]?.toLowerCase();
    for (const m of text.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)) {
      if (!/type\s*=\s*["']submit["']/i.test(m[1])) continue;
      const label = m[2].replace(/<[^>]+>/g, "").trim().toLowerCase();
      const bad = (forbidden && label.includes(forbidden))
        || (allowed && !label.includes(allowed))
        || (!allowed && !forbidden
            && (/must not submit|not submit|does not submit|only (previews|toggles|shows)/i.test(spec)
              || /preview|toggle|help|show|hide|cancel|close|back/i.test(m[2])));
      if (bad)
        out.push(F("ui", "submit-type-mismatch", `button "${m[2].trim().slice(0, 30)}" type=submit but must not submit`, "EDGE"));
    }
  }
  return out;
}

// Spec gating (cycle-18 ledger): pattern-layer EDGE findings are vetoed
// when the supplied spec requires that exact behaviour, or is silent on
// the hazard the pattern assumes. With a supplied spec/oracle, the spec
// is the contract; a hazard outside it is UNKNOWN, not a bug finding.
// Oracle-executed findings (layer3 probe/scenario) are never gated.
function specGate(findings, { source = "", html = "", specText = "", oracle = null, scalingInfo = null, oracleFindings = [] }) {
  const S = String(specText || "").toLowerCase(), src = String(source || ""), text = String(html || "");
  const labelWrapped = /<label\b[^>]*>[\s\S]*?<input\b[\s\S]*?<\/label>/i.test(text);
  const allInputsLabelled = labelWrapped
    && [...text.matchAll(/<input\b[^>]*>/gi)].every(m =>
      /aria-label/.test(m[0]) || new RegExp(`<label[^>]*>[\\s\\S]*?${m[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(text)
      || (m[0].match(/\bid\s*=\s*["']([^"']+)["']/) &&
          new RegExp(`<label[^>]*for\\s*=\\s*["']${m[0].match(/\bid\s*=\s*["']([^"']+)["']/)[1]}["']`).test(text)));
  return findings.filter(f => {
    if (f.layer === "layer3" && /probe|scenario|scaling|roundtrip|claim-vs|metamorphic|boundary|expected-trap/.test(f.rule)) return true;
    // sequential await is specified behaviour, not N+1
    if (/await-in-loop|nplus1/i.test(f.rule)
        && /sequential|in order|one at a time|must wait|order matters|preserv\w* order/.test(S)) return false;
    // unguarded parse: only a defect if spec imposes malformed-input duty
    if (/unguarded-json-parse/.test(f.rule)
        && !/invalid|malformed|corrupt|fallback|never throw|must not throw|robust|untrusted|bad input|broken/.test(S)) return false;
    // never-submits button: spec says it must not submit / JS-handled
    if (f.rule === "submit-button-never-submits"
        && (/does not submit|must not submit|not submit|handled (by|in) (js|javascript|script)|onclick/.test(S + text))) return false;
    // computed-key copy: proto pollution only under untrusted-key spec
    if (f.rule === "proto-pollution-copy"
        && !/untrusted|user input|user-supplied|proto|pollution|merge|attacker/.test(S)) return false;
    // label-wrapped input is labelled
    if ((f.rule === "input-no-label" || f.rule === "input-unlabelled") && allInputsLabelled) return false;
    // measured scaling evidence beats shape patterns (cycle 21): scaling
    // oracle ran and did not flag growth => drop performance EDGE shapes
    if (f.kind === "performance" && f.class === "EDGE" && oracle?.scaling
        && scalingInfo?.conclusiveLinear) return false;
    // promise-chain/mutex serialization is the race guard (cycle 22)
    if (/read-await-write|shared-incr-across-await|stale-response/.test(f.rule)
        && /chain|queue|mutex|lock|serial/i.test(src)
        && !oracleFindings.some(g => g.kind === "concurrency")) return false;
    // intentional fallback catch (cycle 26 false): empty catch falling
    // through to a spec-mandated safe default on invalid/failure input
    // is the specified behaviour, not swallowed error — unless spec
    // also demands surfacing/throwing/reporting the error.
    if (/empty-catch-swallow|swallowed-error/.test(f.rule)
        && !/must throw|surface|report (the )?error|propagat|rethrow|must not swallow|never swallow/.test(S)
        && /catch\s*(\([^)]*\))?\s*\{\s*\}/.test(src)
        && (/fallback|default|invalid|malformed|parse failure|on failure|if .*fails|returns? [^.;]* when|safe value|never throw|must not throw|\/home|guest|anonymous|denied|refus/.test(S)
            || (/return\s+[^;]+;/.test(src.slice(src.search(/catch\s*(\([^)]*\))?\s*\{\s*\}/)))
                && oracle && !oracleFindings.some(g => g.kind === "safety" || g.kind === "effect"))))
      return false;
    // numeric text heuristic vs executed oracle clean (cycle 22)
    if (f.rule === "spec-number-mismatch" && oracle && oracleFindings.length === 0) return false;
    // ordinary linear search with no scaling duty in spec is not a bug
    if (/^linear-search-in-(filter|loop)$/.test(f.rule) && !oracle?.scaling
        && !/linear|scaling|fast|performance|efficient|large|promptly|quadratic|complexity/.test(S)) return false;
    return true;
  });
}

export async function huntAll3({ source = "", html = "", claims = [], specText = "", oracle = null } = {}) {
  const base = huntAll2({ source, html, claims, spec: null, specText });
  const ora = await probeOracle3(source, oracle);
  let findings = [...base.findings, ...huntStatic3(source, specText, html),
    ...huntUI3(html, specText), ...ora.findings];
  if (ora.findings.length && (claims?.length || oracle?.claimChecks?.length))
    findings.push(F("claims", "claim-vs-oracle", "PASS/claim contradicted by supplied-oracle probe"));
  if (oracle?.pure && /Math\.random\s*\(|Date\.now\s*\(/.test(String(source)))
    findings.push(F("effect", "nondeterminism-in-pure", `pure spec fn ${oracle.fn || ""} uses Math.random/Date.now`));
  findings = specGate(findings, { source, html, specText, oracle, scalingInfo: ora.scalingInfo, oracleFindings: ora.findings });
  // Evidence tier (cycles 18-23 ledger): EDGE shape-pattern finding in a
  // kind the supplied oracle covers and executed clean for that kind is
  // a THEORETICAL hypothesis — reported separately, never counted.
  // Executed evidence outranks shape; REAL pattern findings stay.
  const covered = new Set();
  if (oracle?.cases?.length || oracle?.property || oracle?.invariant || oracle?.metamorphic?.length)
    ["logic", "type", "safety", "data"].forEach(k => covered.add(k));
  if (oracle?.pure) covered.add("effect");
  if (oracle?.roundtrip) covered.add("data");
  if (oracle?.claimChecks?.length) covered.add("claims");
  // Same-surface coverage only (cycle 26 misses): scenarios execute the
  // JS function; they cannot cover the HTML surface, so a ui-category
  // scenario that only probes a return value must not demote direct
  // html evidence (button/input label, default-submit) to THEORETICAL.
  for (const s of oracle?.scenarios || []) { const k = kindOfCat(s.category); if (k !== "ui") covered.add(k); }
  for (const m of oracle?.metamorphic || []) covered.add(kindOfCat(m.category));
  const oracleRule = /probe|scenario|scaling|roundtrip|claim-vs|metamorphic|boundary|expected-trap/;
  const hypotheses = [];
  findings = findings.filter(f => {
    if (f.class === "EDGE" && f.kind !== "ui" && covered.has(f.kind) && !oracleRule.test(f.rule)
        && !ora.findings.some(g => g.kind === f.kind)) {
      hypotheses.push({ ...f, class: "THEORETICAL" }); return false;
    }
    return true;
  });
  const seen = new Set();
  findings = findings.filter(f => { const k = f.line ? `${f.kind}|${f.rule}|${f.line}` : `${f.kind}|${f.rule}|${f.evidence}`;
    if (seen.has(k)) return false; seen.add(k); return true; });
  const byKind = {}; for (const k of KINDS) byKind[k] = findings.filter(f => f.kind === k);
  return { findings, hypotheses, byKind, parseBound: base.parseBound, oracleBound: ora.bound, oracleRan: ora.ran,
    headline: `${findings.filter(f => f.class === "REAL").length} REAL + ${findings.filter(f => f.class === "EDGE").length} EDGE (hypotheses not counted)`,
    bound: "coverage by kind only, bounded to supplied spec/oracle; absence of findings is NOT proof of no bugs" };
}

// Controls3: bad/good per kind, oracle-driven where executable.
export async function runControls3() {
  const bad = {
    logic: { source: "function clamp(v){ return v; }", specText: "clamp caps at 3",
      oracle: { fn: "clamp", cases: [{ input: [5], expect: 3 }] } },
    safety: { source: "function f(items){ const first = items[0]; return first.name; }",
      specText: "f returns null for empty list",
      oracle: { fn: "f", cases: [{ input: [[]], expect: null }] } },
    type: { source: "function total(){ return '10' + 5; }", specText: "total returns number 15",
      oracle: { fn: "total", cases: [{ input: [], expect: 15, expectType: "number" }] } },
    effect: { source: "function f(list){ const copy = list; copy.push(1); return copy; }",
      specText: "f is pure", oracle: { fn: "f", pure: true, cases: [{ input: [[1]], expect: [1, 1] }] } },
    concurrency: { source: "let result=null; async function load(id, fetchIt){ const v=await fetchIt(id); result=v; return result; }",
      specText: "latest request wins; stale response must not overwrite newer",
      oracle: { scenarios: [{ name: "latest wins", category: "ordering",
        code: "async (api)=>{ let res=null; const slow=api.fns.load(1, async()=>{await api.sleep(30); return 'old';}); const fast=api.fns.load(2, async()=>{await api.sleep(1); return 'new';}); await Promise.all([slow,fast]); return (await fast)==='new' && (await slow)==='new'; }" }] } },
    security: { source: "function show(el, userInput){ el.innerHTML = userInput; }",
      specText: "comment is untrusted, shown as plain text",
      oracle: { scenarios: [{ name: "no raw html sink", category: "escape",
        code: "async (api)=>{ const el={}; api.fns.show(el, '<script>alert(1)</'+'script>'); return !String(el.innerHTML||'').includes('<script>'); }" }] } },
    claims: { source: "function clean(s){ return s.toLowerCase(); }",
      specText: "clean trims and lowercases; claim PASS",
      claims: [{ claim: "clean trims and lowercases", verdict: "PASS", evidence: "run 1" }],
      oracle: { fn: "clean", cases: [{ input: ["  ABC "], expect: "abc" }],
        claimChecks: [{ claim: "clean trims", code: "async (api)=>api.fns.clean('  ABC ')", expect: "abc" }] } },
    ui: { html: '<p style="color:#ffffff;background:#ffffff">Error</p>', specText: "error text visible" },
    data: { source: "function save(m){ return JSON.stringify({name:m.name}); } function load(t){ return JSON.parse(t); }",
      specText: "save/load roundtrip preserves all fields",
      oracle: { roundtrip: { encode: "save", decode: "load", samples: [{ name: "a", age: 3 }] } } },
    performance: { source: "function f(xs,ys){ let n=0; for (const x of xs) { if (ys.includes(x)) n++; } return n; }",
      specText: "f scales near-linearly",
      oracle: { scaling: { fn: "f", makeInput: "n=>[Array.from({length:n},(_,i)=>i), Array.from({length:n},(_,i)=>i+n)]",
        sizes: [400, 3200], maxRatio: 20 } } },
  };
  const good = {
    logic: { source: "function clamp(v){ return Math.min(v,3); }", specText: "clamp caps at 3",
      oracle: { fn: "clamp", cases: [{ input: [5], expect: 3 }, { input: [2], expect: 2 }] } },
    safety: { source: "function f(items){ if (items.length===0) return null; return items[0].name; }",
      specText: "f returns null for empty list",
      oracle: { fn: "f", cases: [{ input: [[]], expect: null }, { input: [[{name:'a'}]], expect: "a" }] } },
    type: { source: "function total(){ return 10 + 5; }", specText: "total returns number 15",
      oracle: { fn: "total", cases: [{ input: [], expect: 15, expectType: "number" }] } },
    effect: { source: "function f(list){ const copy=[...list]; copy.push(1); return copy; }",
      specText: "f is pure", oracle: { fn: "f", pure: true, cases: [{ input: [[1]], expect: [1, 1] }] } },
    concurrency: { source: "let result=null, token=0; async function load(id, fetchIt){ const my=++token; const v=await fetchIt(id); if (my===token) result=v; return result; }",
      specText: "latest request wins; stale response must not overwrite newer",
      oracle: { scenarios: [{ name: "latest wins", category: "ordering",
        code: "async (api)=>{ const slow=api.fns.load(1, async()=>{await api.sleep(30); return 'old';}); const fast=api.fns.load(2, async()=>{await api.sleep(1); return 'new';}); await Promise.all([slow,fast]); return (await slow)==='new'; }" }] } },
    security: { source: "function show(el, userInput){ el.textContent = userInput; }",
      specText: "comment is untrusted, shown as plain text",
      oracle: { scenarios: [{ name: "no raw html sink", category: "escape",
        code: "async (api)=>{ const el={}; api.fns.show(el, '<script>alert(1)</'+'script>'); return !String(el.innerHTML||'').includes('<script>'); }" }] } },
    claims: { source: "function clean(s){ return s.trim().toLowerCase(); }",
      specText: "clean trims and lowercases; claim PASS",
      claims: [{ claim: "clean trims and lowercases", verdict: "PASS", evidence: "run 1", evidenceKind: "test", finder: "a", judge: "b" }],
      oracle: { fn: "clean", cases: [{ input: ["  ABC "], expect: "abc" }],
        claimChecks: [{ claim: "clean trims", code: "async (api)=>api.fns.clean('  ABC ')", expect: "abc" }] } },
    ui: { html: '<p style="color:#111111;background:#ffffff">Error</p><label for="n">Name</label><input id="n">',
      specText: "error text visible" },
    data: { source: "function save(m){ return JSON.stringify(m); } function load(t){ try { return JSON.parse(t); } catch { return null; } }",
      specText: "save/load roundtrip preserves all fields",
      oracle: { roundtrip: { encode: "save", decode: "load", samples: [{ name: "a", age: 3 }] } } },
    performance: { source: "function f(xs,ys){ const s=new Set(ys); let n=0; for (const x of xs) { if (s.has(x)) n++; } return n; }",
      specText: "f scales near-linearly",
      oracle: { scaling: { fn: "f", makeInput: "n=>[Array.from({length:n},(_,i)=>i), Array.from({length:n},(_,i)=>i+n)]",
        sizes: [400, 3200], maxRatio: 20 } } },
  };
  let badFound = 0, goodFlagged = 0; const detail = {};
  for (const k of KINDS) {
    const b = await huntAll3(bad[k]), g = await huntAll3(good[k]);
    detail[k] = { bad: b.byKind[k].length > 0, goodClean: g.findings.length === 0,
      goodFindings: g.findings.map(f => f.kind + "/" + f.rule) };
    if (b.byKind[k].length) badFound++;
    if (g.findings.length) goodFlagged++;
  }
  return { badFound, badTotal: KINDS.length, goodFlagged, goodTotal: KINDS.length, detail,
    pass: badFound === KINDS.length && goodFlagged === 0 };
}
