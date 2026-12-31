// Jerusalem Rewritten browser playground protocol.
// Same byte protocol as host/host.mjs ("command\npayload" ->
// JSON), no Jerusalem semantics in JS: the Blood/Wasm engine
// decides. Works in a browser (fetch the wasm) and in Node
// tests (pass wasm bytes). No external resources.
export async function createEngine(source) {
  let bytes;
  if (source instanceof Uint8Array || source instanceof ArrayBuffer) {
    bytes = source;
  } else {
    const url = source ||
      new URL("../dist/jerusalem.wasm", import.meta.url);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`wasm fetch failed: ${res.status}`);
    bytes = await res.arrayBuffer();
  }
  let { instance } = await WebAssembly.instantiate(bytes, {});
  if (instance.exports.__wasm_call_ctors)
    instance.exports.__wasm_call_ctors();
  async function call(command, payload = "") {
    const e = instance.exports;
    const input = new TextEncoder().encode(
      payload ? `${command}\n${payload}` : command);
    let outCap = Math.min(1 << 28, Math.max(1 << 20,
      input.length * 4 + 65536));
    for (;;) {
      const inPtr = e.blood_alloc(input.length, 16) >>> 0;
      const outPtr = e.blood_alloc(outCap, 16) >>> 0;
      if (!inPtr || !outPtr) throw new Error("wasm alloc failed");
      new Uint8Array(e.memory.buffer).set(input, inPtr);
      let n;
      try {
        n = e.jerusalem_run(inPtr, input.length, outPtr, outCap);
      } catch (err) {
        // Discard trapped instance; next call rebuilds lazily.
        ({ instance } = await WebAssembly.instantiate(bytes, {}));
        if (instance.exports.__wasm_call_ctors)
          instance.exports.__wasm_call_ctors();
        return { ok: false, error: `engine_trap:${err.message}` };
      }
      if (n === -1) {
        e.blood_free(inPtr, input.length);
        e.blood_free(outPtr, outCap);
        outCap *= 4;
        if (outCap > (1 << 28))
          throw new Error("wasm output too large");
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
  return {
    call,
    version: () => call("version"),
    // Browser route registers demo tools only (classified
    // compute, run in Blood): no host hands in a web page.
    program: (text, opts = {}) => call("program", JSON.stringify(
      { text, modules: opts.modules || {}, demoTools: true,
        ...(opts.jepaWeights
          ? { jepaWeights: opts.jepaWeights } : {}) })),
    debug: (text, opts = {}) => call("debug", JSON.stringify(
      { text, modules: opts.modules || {},
        ...(opts.jepaWeights
          ? { jepaWeights: opts.jepaWeights } : {}) })),
    evalSource: (source) =>
      call("eval", JSON.stringify({ source })),
    compile: (source) =>
      call("compile", JSON.stringify({ source })),
  };
}
