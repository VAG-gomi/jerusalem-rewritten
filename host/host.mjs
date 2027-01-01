// Thin host ONLY: load wasm, move bytes. No Jerusalem semantics here.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
let instance = null;

export async function loadEngine(wasmPath) {
  if (instance) return instance;
  const path = wasmPath || join(here, "..", "dist", "jerusalem.wasm");
  const bytes = await readFile(path);
  ({ instance } = await WebAssembly.instantiate(bytes, {}));
  if (instance.exports.__wasm_call_ctors) instance.exports.__wasm_call_ctors();
  return instance;
}

// One protocol call: "command\npayload" -> parsed JSON result.
export async function call(command, payload = "", outCapHint = 0) {
  const e = (await loadEngine()).exports;
  const input = new TextEncoder().encode(
    payload ? `${command}\n${payload}` : command);
  let outCap = Math.min(1 << 28, Math.max(1 << 20,
    input.length * 4 + 65536, outCapHint));
  for (;;) {
    const inPtr = e.blood_alloc(input.length, 16) >>> 0;
    const outPtr = e.blood_alloc(outCap, 16) >>> 0;
    if (!inPtr || !outPtr) throw new Error("wasm alloc failed");
    new Uint8Array(e.memory.buffer).set(input, inPtr);
    let n;
    try {
      n = e.jerusalem_run(inPtr, input.length, outPtr, outCap);
    } catch (err) {
      // Blood guide: discard instance after escaping trap.
      instance = null;
      return { ok: false, error: `engine_trap:${err.message}` };
    }
    if (n === -1) { // output buffer too small: grow and retry
      e.blood_free(inPtr, input.length);
      e.blood_free(outPtr, outCap);
      outCap *= 4;
      if (outCap > (1 << 28)) throw new Error("wasm output too large");
      continue;
    }
    if (n < 0) throw new Error(`wasm engine error ${n}`);
    const text = new TextDecoder().decode(
      new Uint8Array(e.memory.buffer).slice(outPtr, outPtr + n));
    e.blood_free(inPtr, input.length);
    e.blood_free(outPtr, outCap);
    return JSON.parse(text);
  }
}
export const version = () => call("version");
export const laws = (text) => call("laws", text);
export const bind = (source, stdlib = false) =>
  call("bind", JSON.stringify({ source, stdlib }));
export const evalSource = (source, opts = {}) =>
  call("eval", JSON.stringify({ source, ...opts }));
export const run = (arg) => call("run", JSON.stringify(arg));
export const adjudicate = (claim) => call("adjudicate", JSON.stringify(claim));
export const hunt = (input) => call("hunt", JSON.stringify(input));
export const controls = () => call("controls");
export const plus = (arg) => call("plus", JSON.stringify(arg));
export const compile = (source, opts = {}) =>
  // Compiled module + base64 can reach ~42x source size (scat/seq stmts);
  // size the output buffer so the engine does not re-run the
  // whole compile on a too-small buffer (blind round 2).
  call("compile", JSON.stringify({ source, ...opts }),
    Math.min(1 << 28, source.length * 48 + 65536));
// Execution adapter: Blood compiles source to a real .wasm
// module (no imports); the host only instantiates those bytes
// (runtime primitive, like Ed25519 in host) and calls run().
// No proof hash chain and no fuel cap on this route — compiled
// execution is the speed path; eval/run remain proof/detention.
export const buildElf = (source, opts = {}) =>
  call("build", JSON.stringify({ source, ...opts,
    target: "linux" }),
    Math.min(1 << 28, source.length * 48 + 65536));
export const buildPe = (source, opts = {}) =>
  call("build", JSON.stringify({ source, ...opts,
    target: "windows" }),
    Math.min(1 << 28, source.length * 48 + 65536));
export const buildNative = (source, opts = {}) =>
  call("build", JSON.stringify({ source, ...opts }),
    Math.min(1 << 28, source.length * 48 + 65536));
export async function compileRun(source, opts = {}) {
  const c = await compile(source, opts);
  if (!c.ok) return { ran: false, why: c.error, compile: c };
  const bytes = Buffer.from(c.wasmBase64, "base64");
  try {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const raw = instance.exports.run();
    const value = raw <= 9007199254740991n
      && raw >= -9007199254740991n ? Number(raw) : String(raw);
    return { ran: true, value, valueStr: String(raw),
      bind: c.bind, byteLength: c.byteLength, sha256: c.sha256 };
  } catch (err) {
    return { ran: true, trapped: true,
      error: `wasm_trap:${err.message}`,
      bind: c.bind, byteLength: c.byteLength, sha256: c.sha256 };
  }
}

// ---- Host ACT / debugger / JEPA-in-program (v1.6.0) ----
// Detention decisions are Blood's: the host sends only a tool
// manifest {name: capabilities}; Blood validates held name,
// registration, canonical capabilities and held capability
// before it ever returns NEED_TOOL. Only then does the host
// execute the registered function (once), supply the JSON
// result, and Blood replays deterministically. A detained,
// unregistered or unclassified tool never reaches host code.
export const CANONICAL_CAPABILITIES = Object.freeze(
  ["compute", "read", "write", "delete", "spend", "send",
   "delegate", "reveal"]);
export function validateCapabilities(capabilities) {
  if (!Array.isArray(capabilities) || capabilities.length === 0 ||
      capabilities.some((c) => typeof c !== "string" ||
        !CANONICAL_CAPABILITIES.includes(c))) return null;
  return [...new Set(capabilities)];
}
export function classifyTool(fn, capabilities) {
  if (typeof fn !== "function")
    throw new Error("classifyTool needs a function");
  const caps = validateCapabilities(capabilities);
  if (!caps) throw new Error(
    `classifyTool needs non-empty canonical capabilities: ${CANONICAL_CAPABILITIES.join("/")}`);
  Object.defineProperty(fn, "capabilities",
    { value: Object.freeze(caps), enumerable: true });
  return fn;
}
// Demo tools run in Blood (demo:true entries are not executed
// host-side); this registry mirrors the oracle shape so hosts
// can pass demoTools as opts.tools.
export const demoTools = {
  echo: classifyTool((args) => args.join(", "), ["compute"]),
  add: classifyTool((args) =>
    args.reduce((a, x) => a + Number(x), 0), ["compute"]),
  upper: classifyTool((args) =>
    args.join(" ").toUpperCase(), ["compute"]),
  count: classifyTool((args) => args.join(" ").length, ["compute"]),
};
const DEMO_NAMES = new Set(Object.keys(demoTools));
// Detention-gated file tools (oracle fileTools semantics): paths
// cannot escape the given directory, symlink components below
// the root are refused. Registered by the host, detained by
// Blood capability law before any filesystem touch.
export function fileTools(dir) {
  return {
    readfile: classifyTool(async (args) => {
      const fs = await import("node:fs");
      const path = await import("node:path");
      return fs.readFileSync(safeFilePath(fs, path, dir, args[0]),
        "utf8");
    }, ["read"]),
    writefile: classifyTool(async (args) => {
      const fs = await import("node:fs");
      const path = await import("node:path");
      const file = safeFilePath(fs, path, dir, args[0]);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file, args.slice(1).join(" "));
      return "written";
    }, ["write"]),
    listfiles: classifyTool(async () => {
      const fs = await import("node:fs");
      return fs.existsSync(dir) ? fs.readdirSync(dir).join(",") : "";
    }, ["read"]),
  };
}
function safeFilePath(fs, path, dir, name) {
  const root = path.resolve(String(dir));
  const file = path.resolve(root, String(name));
  if (file !== root && !file.startsWith(root + path.sep))
    throw new Error("path escapes file directory");
  let cur = root;
  try { cur = fs.realpathSync(root); } catch { return file; }
  for (const part of path.relative(root, file).split(path.sep)) {
    if (!part) continue;
    cur = path.join(cur, part);
    let st;
    try { st = fs.lstatSync(cur); } catch { break; }
    if (st.isSymbolicLink())
      throw new Error("path escapes file directory");
  }
  return file;
}
export function clockTools(now = () => new Date()) {
  return {
    today: classifyTool(() => now().toISOString().slice(0, 10),
      ["read"]),
    nowms: classifyTool(() => now().getTime(), ["read"]),
  };
}
// Snapshot the registry at run start (oracle snapReg): the
// function executed is the function that was classified, even
// if the host mutates its registry object during the run.
function snapshotRegistry(registry) {
  const snap = new Map();
  for (const [name, entry] of Object.entries(registry || {})) {
    const caps = typeof entry === "function"
      ? entry.capabilities : entry?.capabilities;
    snap.set(name, {
      fn: typeof entry === "function" ? entry : entry?.run,
      capabilities: Array.isArray(caps) ? [...caps] : caps ?? null,
    });
  }
  return snap;
}
function toolManifest(snap) {
  const manifest = {};
  for (const [name, entry] of snap)
    manifest[name] = { capabilities: entry.capabilities };
  return manifest;
}
// Run a bracket program. opts: {modules, tools, delegates,
// demoTools, jepaWeights, maxSteps, timeoutMs}. tools/delegates
// are oracle-shaped registries {name: fn|{capabilities, run}}.
export async function runProgram(text, opts = {}) {
  const timeoutMs = opts.timeoutMs ?? 5000;
  if (typeof timeoutMs !== "number" || !Number.isFinite(timeoutMs)
      || timeoutMs < 0)
    throw new Error(
      `createRuntime: timeoutMs must be a finite non-negative number, got ${typeof timeoutMs === "string" ? JSON.stringify(timeoutMs) : String(timeoutMs)}`);
  const tools = snapshotRegistry(opts.tools);
  const delegates = snapshotRegistry(opts.delegates);
  // Demo tools in Blood only when explicitly requested or the
  // exact full demoTools registry is passed; a subset registry
  // stays exact (unregistered demo names remain unregistered).
  const demo = opts.demoTools === true ||
    (opts.demoTools !== false && tools.size === DEMO_NAMES.size &&
     [...DEMO_NAMES].every((n) => tools.get(n)?.fn === demoTools[n]));
  const payload = {
    text,
    modules: opts.modules || {},
    tools: toolManifest(tools),
    delegates: toolManifest(delegates),
    demoTools: demo,
  };
  if (opts.maxSteps !== undefined) payload.maxSteps = opts.maxSteps;
  if (opts.jepaWeights !== undefined)
    payload.jepaWeights = opts.jepaWeights;
  const toolResults = [];
  for (;;) {
    const result = await call("program",
      JSON.stringify({ ...payload, toolResults }));
    if (result.status !== "NEED_TOOL") return result;
    const need = result.needTool;
    const registry = need.kind === "delegate" ? delegates : tools;
    const fn = registry.get(need.name)?.fn;
    if (typeof fn !== "function") {
      toolResults.push({ ok: false,
        error: `tool ${need.name} has no runnable function` });
      continue;
    }
    let timer;
    try {
      const value = await Promise.race([
        fn(need.args, { memory: need.memory, held: need.held }),
        new Promise((_, rej) => {
          timer = setTimeout(() => rej(new Error(
            `tool timeout ${timeoutMs}ms`)), timeoutMs);
        }),
      ]);
      // Tool results must be JSON values (replay protocol bound).
      toolResults.push({ ok: true,
        value: value === undefined ? null
          : JSON.parse(JSON.stringify(value)) });
    } catch (err) {
      toolResults.push({ ok: false,
        error: err && err.message ? err.message : String(err) });
    } finally {
      clearTimeout(timer);
    }
  }
}
// Debugger (oracle debugProgram): demo tools by default, walkable
// steps {i, head, frame, result} plus status/output/proof.
export async function debugProgram(text, opts = {}) {
  const runOpts = { ...opts };
  if (runOpts.tools === undefined && runOpts.demoTools === undefined)
    runOpts.demoTools = true;
  const r = await runProgram(text, runOpts);
  return {
    status: r.status,
    reason: r.reason ?? null,
    output: r.output,
    outputText: r.outputText,
    proof: r.proof,
    steps: (r.trace || []).map((e) => ({ i: e.i, head: e.head,
      frame: e.frame, result: e.result })),
    results: r.results || [],
  };
}

// ---- REPL + types (v1.7.0) ----
// REPL session (oracle createRepl): accumulate lines, submit on
// a real REPORT head line. The trigger decision is Blood's
// (repl-feed, buffer state round-trips as plain data); the host
// only holds the buffer and runs the submitted program with
// demo tools. Buffer caps fail-closed in Blood (named bound).
// Lone surrogates cannot cross the UTF-8 protocol: replace
// with U+FFFD host-side (named bound mechanism, blind R6).
export function replaceLoneSurrogates(text) {
  return String(text).replace(
    /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g,
    "\uFFFD");
}
export function createRepl(opts = {}) {
  let buffer = [];
  let bytes = 0;
  // Serialize feed/reset: un-awaited concurrent feed() calls
  // must still accumulate in call order (blind R2 REAL).
  let chain = Promise.resolve();
  const enqueue = (fn) => {
    const run = chain.then(fn);
    chain = run.catch(() => {});
    return run;
  };
  return {
    feed(line) { return enqueue(() => feedInner(line)); },
    reset() { enqueue(() => { buffer = []; bytes = 0; }); },
  };
  async function feedInner(line) {
      if (typeof line !== "string")
        throw new TypeError("repl feed line must be a string");
      line = replaceLoneSurrogates(line);
      const decision = await call("repl-feed",
        JSON.stringify({ count: buffer.length, bytes, line }));
      if (decision.ok === false) {
        buffer = [];
        bytes = 0;
        return decision;
      }
      buffer.push(line);
      bytes += Buffer.byteLength(line) + 1;
      if (decision.waiting) return { waiting: true };
      const program = buffer.join("\n");
      buffer = [];
      bytes = 0;
      return runProgram(program, { demoTools: true, ...opts });
  }
}
// Bounded static type checker (oracle checkTypes): inference and
// errors decided in Blood; unknown stays unknown.
export const checkTypes = (text) => {
  text = replaceLoneSurrogates(text);
  // Interface extends chains make output O(n^2) fields; size
  // the buffer so the engine does not re-run on retry (R3).
  return call("types", JSON.stringify({ text }),
    Math.min(1 << 28, text.length * 128 + 65536));
};
