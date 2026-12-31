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
export async function call(command, payload = "") {
  const e = (await loadEngine()).exports;
  const input = new TextEncoder().encode(
    payload ? `${command}\n${payload}` : command);
  let outCap = Math.max(1 << 20, input.length * 4 + 65536);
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
