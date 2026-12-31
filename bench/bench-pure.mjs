// Bench pure Blood/Wasm vs candidate routes, same-day, exact first.
import * as cand from "../src/index.mjs";
import { call, compile } from "../host/host.mjs";
const SRC = {
  T1: { src: "let s=0; let i=1; while(i<=200000){ s=s+i*i; i=i+1; } return s;",
        expected: 2666686666700000 },
  T3: { src: "array a(30000); let i=0; while(i<20000){ push(a,i*2); i=i+1; } let s=0; i=0; while(i<len(a)){ s=s+a[i]; i=i+1; } return s;",
        expected: 399980000 },
  T4: { src: "fn fib(n){ if(n<2){ return n; } return fib(n-1)+fib(n-2); } return fib(21);",
        expected: 10946 },
};
const med = a => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
async function timeit(fn, reps = 15) {
  await fn(); await fn();
  const ts = [];
  for (let i = 0; i < reps; i++) {
    const t = performance.now(); const v = await fn();
    ts.push(performance.now() - t); timeit.last = v;
  }
  return med(ts);
}
for (const [name, { src, expected }] of Object.entries(SRC)) {
  const pureMs = await timeit(async () =>
    (await call("eval", JSON.stringify({ source: src }))).value);
  if (timeit.last !== expected) throw new Error(`${name} pure ${timeit.last} != ${expected}`);
  const prog = cand.parseSource(src);
  const wasmMs = await timeit(async () => (await cand.runWasm(prog)).value);
  if (timeit.last !== expected) throw new Error(`${name} cand wasm mismatch`);
  const interpMs = await timeit(() => cand.interpret(prog).value, 5);
  if (timeit.last !== expected) throw new Error(`${name} cand interp mismatch`);
  // Blood compiler codegen: compile once (timed separately),
  // then execute the emitted module (no proof chain, no fuel).
  const compileMs = await timeit(async () =>
    (await compile(src)).byteLength, 15);
  const compiled = await compile(src);
  const bytes = Buffer.from(compiled.wasmBase64, "base64");
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const codegenMs = await timeit(() => Number(instance.exports.run()), 15);
  if (timeit.last !== expected) throw new Error(`${name} codegen mismatch`);
  console.log(`${name} expected=${expected} pure_blood_wasm_median_ms=${pureMs.toFixed(3)} blood_codegen_run_median_ms=${codegenMs.toFixed(3)} blood_compile_median_ms=${compileMs.toFixed(3)} compiled_bytes=${compiled.byteLength} candidate_wasm_median_ms=${wasmMs.toFixed(3)} candidate_interp_median_ms=${interpMs.toFixed(3)}`);
}
