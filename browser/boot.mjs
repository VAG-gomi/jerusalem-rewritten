// Playground boot (external module: CSP script-src 'self'
// blocks inline scripts; blind R7 REAL-1).
import { createEngine } from "./playground.mjs";
const out = document.getElementById("out");
const text = () => document.getElementById("program").value;
let engine = null;
async function ready() {
  if (!engine) engine = await createEngine();
  return engine;
}
async function show(fn) {
  out.textContent = "running…";
  try {
    const result = await fn(await ready());
    out.textContent = JSON.stringify(result, null, 2);
  } catch (err) {
    out.textContent = `error: ${err.message}`;
  }
}
document.getElementById("run").onclick = () =>
  show((e) => e.program(text()));
document.getElementById("debug").onclick = () =>
  show((e) => e.debug(text()));
document.getElementById("eval").onclick = () =>
  show((e) => e.evalSource(text()));
ready().then(async (e) => {
  const v = await e.version();
  out.textContent =
    `engine ${v.version} (${v.engine}, Blood ${v.blood}) ready`;
}).catch((err) => {
  out.textContent = `engine load failed: ${err.message}`;
});
