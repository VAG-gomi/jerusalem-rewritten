// Generates test/oracle-remaining.json from Jerusalem 0.52.0
// oracle: debugger, host ACT/DELEGATE, JEPA verbs in program.
// Oracle is paused/unmodified; this script only reads + runs it.
// Usage: node test/gen-oracle-remaining.mjs [oracle-src-dir]
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
if (process.env.NODE_TEST_CONTEXT) process.exit(0);
const oracleDir = process.argv[2] ||
  join(here, "..", "..", "jerusalem-npm052", "node_modules",
    "jerusalem-language", "src");
const imp = (f) => import(join(oracleDir, f));
const { createRuntime, demoTools, classifyTool } =
  await imp("runtime.mjs");
const { debugProgram } = await imp("tools.mjs");
const { createJepa } = await imp("jepa.mjs");

const P = (body) =>
  `ASL [creator: remaining]\nGOAL [g]\n${body}\nREPORT [ledger, proof]`;
const pick = (r) => ({
  status: r.status, reason: r.reason ?? null, output: r.output,
  proof: r.proof, trace: r.trace, results: r.results,
  steps: r.steps, memory: r.memory, traceValid: r.traceValid,
});
const greet = classifyTool((args) => `hello ${args[0]}`, ["compute"]);
const clean = classifyTool(() => "cleaned", ["delete"]);
const boom = classifyTool(() => { throw new Error("kaboom"); },
  ["compute"]);
const jepa = createJepa({ dim: 8, seed: 7 });

const cases = [];
async function runCase(name, text, opts = {}, host = {}) {
  const r = await createRuntime(opts).run(text);
  cases.push({ name, text, host, expect: pick(r) });
}
await runCase("act-demo", P(
  "HOLD [delete, spend, send]\nACT [echo: fate locked]\n" +
  "ACT [add: 20, 22]\nACT [upper: fate locked]\n" +
  "ACT [count: fate]\nVERIFY [last == 4]"),
  { tools: demoTools }, { demoTools: true });
await runCase("act-custom", P(
  "HOLD [delete]\nREMEMBER [who: world]\nACT [greet: world]\n" +
  "VERIFY [contains: hello]"),
  { tools: { greet } }, { tools: ["greet"] });
await runCase("act-delegate", P(
  "HOLD [delete]\nDELEGATE [greet: moon]\nVERIFY [contains: hello]"),
  { delegates: { greet } }, { delegates: ["greet"] });
await runCase("act-held-capability", P(
  "HOLD [delete]\nACT [clean: all]\nVERIFY [1 == 1]"),
  { tools: { clean } }, { tools: ["clean"] });
await runCase("act-unclassified", P(
  "HOLD [delete]\nACT [greet: world]\nVERIFY [1 == 1]"),
  { tools: { greet: (args) => `hello ${args[0]}` } },
  { tools: ["greet-plain"] });
await runCase("act-unregistered", P(
  "HOLD [delete]\nACT [nosuch: x]\nVERIFY [1 == 1]"),
  { tools: demoTools }, { demoTools: true });
await runCase("act-malformed", P(
  "HOLD [delete]\nACT [just words]\nVERIFY [1 == 1]"),
  { tools: demoTools }, { demoTools: true });
await runCase("act-tool-throws", P(
  "HOLD [delete]\nACT [boom: x]\nVERIFY [1 == 1]"),
  { tools: { boom } }, { tools: ["boom"] });
await runCase("act-no-tools", P(
  "HOLD [delete]\nACT [echo: x]\nVERIFY [1 == 1]"), {}, {});
const JP = (body) => P(
  `CONTEXT [ready]\nHOLD [delete, spend, send]\n${body}`);
await runCase("jepa-predict-energy", JP(
  "TARGET [ACT compile code]\nCOST [100]\nPREDICT [target]\n" +
  "ENERGY [below 100]"), { tools: demoTools, jepa },
  { demoTools: true, jepa: true });
await runCase("jepa-rollout", JP(
  "COST [100]\nROLLOUT [ACT compile code, VERIFY same answer]"),
  { tools: demoTools, jepa }, { demoTools: true, jepa: true });
await runCase("jepa-energy-surprise", JP(
  "PREDICT [ACT compile code]\nENERGY [below 0.000001]"),
  { tools: demoTools, jepa }, { demoTools: true, jepa: true });
await runCase("jepa-cost-predict", JP(
  "COST [0.000001]\nPREDICT [ACT compile code]"),
  { tools: demoTools, jepa }, { demoTools: true, jepa: true });
await runCase("jepa-cost-rollout", JP(
  "COST [0.000001]\nROLLOUT [ACT compile code, VERIFY same answer]"),
  { tools: demoTools, jepa }, { demoTools: true, jepa: true });
await runCase("jepa-absent", JP("PREDICT [ACT compile code]"),
  { tools: demoTools }, { demoTools: true });
await runCase("jepa-bad-candidate", JP("PREDICT [lowercase words]"),
  { tools: demoTools, jepa }, { demoTools: true, jepa: true });
await runCase("jepa-act-after-predict", JP(
  "PREDICT [ACT compile code]\nACT [echo: fate]\n" +
  "VERIFY [contains: fate]"),
  { tools: demoTools, jepa }, { demoTools: true, jepa: true });

const debugCases = [];
for (const [name, text] of [
  ["debug-demo", P("HOLD [delete, spend, send]\n" +
    "ACT [echo: fate locked]\nPRINT [6 * 7]\nVERIFY [last == 42]")],
  ["debug-verify-fail", P("HOLD [delete]\nPRINT [1]\nVERIFY [1 == 2]")],
  ["debug-repair", "GOAL [g]\nREPORT [ledger, proof]"],
]) {
  const d = await debugProgram(text);
  debugCases.push({ name, text, expect: d });
}

writeFileSync(join(here, "oracle-remaining.json"), JSON.stringify({
  oracle: "jerusalem-language 0.52.0",
  jepaWeights: jepa.weights(),
  cases, debugCases,
}, null, 1) + "\n");
console.log(`wrote ${cases.length} run cases, ` +
  `${debugCases.length} debug cases`);
