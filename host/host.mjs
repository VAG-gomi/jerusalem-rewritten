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
