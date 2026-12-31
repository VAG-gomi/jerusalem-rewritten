// Generates test/oracle-serial.json from Jerusalem 0.52.0 oracle
// (serial 1-3: stdlib parity + program executor differential).
// Oracle is paused/unmodified; this script only reads + runs it.
// Usage: node test/gen-oracle-serial.mjs [oracle-src-dir]
import { writeFileSync, mkdtempSync, readFileSync, readdirSync }
  from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
if (process.env.NODE_TEST_CONTEXT) process.exit(0);
const oracleDir = process.argv[2] ||
  join(here, "..", "..", "jerusalem-npm052", "node_modules",
    "jerusalem-language", "src");
const oracleRoot = join(oracleDir, "..");
const { createRuntime, displayValue } =
  await import(join(oracleDir, "runtime.mjs"));

// importDir with package modules as <name>.jerusalem for oracle
const importDir = mkdtempSync(join(tmpdir(), "jr-oracle-import-"));
for (const pkg of ["greet", "shopmath"]) {
  writeFileSync(join(importDir, `${pkg}.jerusalem`),
    readFileSync(join(oracleRoot, "packages", pkg,
      "package.jerusalem"), "utf8"));
}
// synthetic import modules (also shipped in vectors for rewritten)
const synthModules = {
  evilprint: "PRINT [1]\n",
  evilact: "MODULE [evilact]\nFN [go]\nRETURN [1]\nEND\nEND\nACT [send: x]\n",
  cyclea: "IMPORT [cycleb]\nMODULE [cyclea]\nFN [f]\nRETURN [1]\nEND\nEND\n",
  cycleb: "IMPORT [cyclea]\nMODULE [cycleb]\nFN [g]\nRETURN [2]\nEND\nEND\n",
  mathx: "MODULE [mathx]\nFN [double n]\nRETURN [n * 2]\nEND\nEND\n",
};
for (const [name, src] of Object.entries(synthModules))
  writeFileSync(join(importDir, `${name}.jerusalem`), src);

const run = async (text) => {
  const rt = createRuntime({ importDir });
  const r = await rt.run(text);
  return {
    status: r.status, reason: r.reason ?? null,
    outputText: r.output.map((v) => displayValue(v)),
    memory: r.memory, proof: r.proof, steps: r.steps,
    traceValid: r.traceValid,
  };
};
const prog = (body) =>
  `ASL [creator: differential]\nGOAL [probe]\nHOLD [delete, spend, send]\n${body}\nREPORT [ledger, proof]`;

const out = { oracle: "jerusalem-language 0.52.0",
  std: [], builtins: [], programs: [], files: [] };

// ---- every std function (110 modules) ----
const stdDir = join(oracleRoot, "std");
for (const file of readdirSync(stdDir).sort()) {
  if (!file.endsWith(".jerusalem")) continue;
  const mod = file.slice(0, -".jerusalem".length);
  const src = readFileSync(join(stdDir, file), "utf8");
  for (const m of src.matchAll(/^FN \[(\S+)((?: [^\]]*)?)\]/gm)) {
    const fn = m[1];
    const params = m[2].trim() ? m[2].trim().split(/\s+/) : [];
    const nums = [36, 12, 4];
    const args = params.map((p, i) => {
      if (p === "xs" || p === "scores") return "xs";
      if (p === "s" && (mod === "text" || mod === "words"))
        return '"jerusalem"';
      if (p === "name") return '"item"';
      if (p === "value") return "42";
      return String(nums[i] ?? 3);
    });
    const text = prog(
      `IMPORT [${mod}]\nLIST [xs = 70, 85, 92, 60]\nPRINT [${mod}.${fn}(${args.join(", ")})]`);
    out.std.push({ mod, fn, text, ...(await run(text)) });
  }
}

// ---- builtins (35) ----
const builtinExprs = [
  "get(xs, 1)", "len(xs)", "sum(xs)", "getf(user, \"level\")",
  "abs(0 - 9)", "min(3, 7)", "max(3, 7)", "sqrt(144)",
  "floor(3.7)", "ceil(3.2)", "round(3.5)", "pow(2, 10)",
  "upper(\"jerusalem\")", "lower(\"JERUSALEM\")",
  "trim(\"  hi  \")", "tlen(\"jerusalem\")",
  "contains(\"jerusalem\", \"sale\")", "starts(\"jerusalem\", \"jer\")",
  "ends(\"jerusalem\", \"lem\")", "split(\"a-b-c\", \"-\")",
  "join(xs, \"-\")", "reverse(xs)", "sort(xs)", "avg(xs)",
  "maxlist(xs)", "minlist(xs)", "tojson(user)",
  "fromjson('{\"a\": 1}')", "substr(\"jerusalem\", 0, 3)",
  "indexof(\"jerusalem\", \"sale\")", "charat(\"jerusalem\", 0)",
  "chr(65)", "codeat(\"jerusalem\", 0)",
  "pow(9, 0.5)", "sqrt(2)",
];
for (const expr of builtinExprs) {
  const text = prog(
    `LIST [xs = 70, 85, 92, 60]\nRECORD [user = name: "shariya", level: 9]\nPRINT [${expr}]`);
  out.builtins.push({ expr, text, ...(await run(text)) });
}

// ---- synthetic programs ----
const programs = [
  ["else-branch", prog("SET [x = 3]\nWHEN [x > 5]\nPRINT [\"big\"]\nELSE\nPRINT [\"small\"]\nEND")],
  ["nested-loop", prog("SET [t = 0]\nLOOP [i from 1 to 3]\nLOOP [j from 1 to 3]\nSET [t = t + i * j]\nEND\nEND\nPRINT [t]")],
  ["closure", prog("SET [base = 100]\nFN [addbase n]\nRETURN [base + n]\nEND\nSET [base = 200]\nPRINT [addbase(1)]")],
  ["shadow-builtin", prog("FN [sum a b]\nRETURN [a + b]\nEND\nPRINT [sum(20, 22)]")],
  ["record-field", prog("RECORD [p = x: 3, y: 4]\nPRINT [p.x + p.y]\nSETF [p, x, 10]\nPRINT [p]")],
  ["list-mutate", prog("LIST [xs = 1, 2]\nPUSH [xs, 3]\nSETAT [xs, 0, 9]\nPRINT [xs]")],
  ["string-concat", prog("PRINT [\"n=\" + 42]\nPRINT [\"a\" + true]")],
  ["bool-logic", prog("PRINT [1 < 2 && 3 > 2]\nPRINT [false || 0]\nPRINT [!0]")],
  ["verify-last", prog("PRINT [42]\nVERIFY [last == 42]")],
  ["verify-contains", prog("PRINT [\"hello proof\"]\nVERIFY [contains: proof]")],
  ["verify-fail", prog("VERIFY [1 == 2]")],
  ["div-zero", prog("PRINT [1 / 0]")],
  ["mod-zero", prog("PRINT [1 % 0]")],
  ["unknown-var", prog("PRINT [nope]")],
  ["arity", prog("FN [f a]\nRETURN [a]\nEND\nPRINT [f(1, 2)]")],
  ["not-callable", prog("SET [x = 3]\nPRINT [x(1)]")],
  ["type-error", prog("PRINT [\"a\" - 1]")],
  ["index-oob", prog("LIST [xs = 1, 2]\nPRINT [get(xs, 5)]")],
  ["remember-link", prog("REMEMBER [city: cumilla]\nLINK [city = town]\nPRINT [\"done\"]")],
  ["ask", prog("ASK [which one]")],
  ["stop", "ASL [creator: differential]\nGOAL [probe]\nHOLD [delete]\nPRINT [1]\nSTOP [halt]"],
  ["repair-detention",
    "ASL [creator: differential]\nGOAL [probe]\nHOLD [delete, spend, send]\nACT [delete: old]\nVERIFY [1 == 1]\nREPORT [ledger, proof]"],
  ["act-unregistered", prog("ACT [compile: demo]\nVERIFY [1 == 1]")],
  ["import-mathx", prog("IMPORT [mathx]\nPRINT [mathx.double(21)]")],
  ["import-notfound", prog("IMPORT [nosuchmod]\nPRINT [1]")],
  ["import-cycle", prog("IMPORT [cyclea]\nPRINT [1]")],
  ["import-print-detained", prog("IMPORT [evilprint]\nPRINT [1]")],
  ["import-act-detained", prog("IMPORT [evilact]\nPRINT [1]")],
  ["float-format", prog("PRINT [1 / 3]\nPRINT [0.1 + 0.2]\nPRINT [1000000 * 1000000]")],
  ["neg-mod", prog("PRINT [(0 - 7) % 3]\nPRINT [7 % (0 - 3)]")],
  ["recursion", prog("FN [fact n]\nWHEN [n <= 1]\nRETURN [1]\nEND\nRETURN [n * fact(n - 1)]\nEND\nPRINT [fact(10)]")],
  ["while-loop", prog("SET [i = 0]\nSET [t = 0]\nLOOP [while i < 5]\nSET [t = t + i]\nSET [i = i + 1]\nEND\nPRINT [t]")],
  ["module-conditional-fn", prog("MODULE [m]\nWHEN [1 < 2]\nFN [f]\nRETURN [7]\nEND\nEND\nEND\nPRINT [m.f()]")],
  ["interface", prog("INTERFACE [Shape = area: number]\nPRINT [\"ok\"]")],
  ["cost-context", prog("CONTEXT [demo]\nTARGET [PRINT words]\nCOST [max 5]\nPRINT [\"ok\"]")],
  ["predict-no-jepa", prog("CONTEXT [demo]\nTARGET [PRINT words]\nPREDICT [target]")],
  ["empty-list", prog("LIST [xs =]\nPRINT [len(xs)]\nPRINT [sum(xs)]\nPRINT [avg(xs)]")],
  ["null-return", prog("FN [f]\nSET [x = 1]\nEND\nPRINT [f()]")],
];
for (const [name, text] of programs) {
  const modules = {};
  for (const [k, v] of Object.entries(synthModules))
    if (text.includes(`IMPORT [${k}]`)) modules[k] = v;
  // cycle imports need both modules present
  if (name === "import-cycle") {
    modules.cyclea = synthModules.cyclea;
    modules.cycleb = synthModules.cycleb;
  }
  out.programs.push({ name, text, modules, ...(await run(text)) });
}

// ---- shipped files (examples/tutorials/cookbook) ----
const repoRoot = join(here, "..");
const fileList = [
  "examples/program.jerusalem", "examples/stdlib.jerusalem",
  "examples/data.jerusalem", "examples/packages.jerusalem",
  "examples/detention-refused.jerusalem",
  "examples/cookbook/countdown-sum.jerusalem",
  "examples/cookbook/grade-report.jerusalem",
  "examples/cookbook/shop-total.jerusalem",
  "examples/cookbook/text-shout.jerusalem",
  "tutorials/01-hello-proof.jerusalem",
  "tutorials/02-compute.jerusalem",
  "tutorials/03-data.jerusalem",
  "tutorials/04-stdlib.jerusalem",
  "tutorials/05-detention.jerusalem",
  "tutorials/06-packages.jerusalem",
];
for (const file of fileList) {
  const text = readFileSync(join(repoRoot, file), "utf8");
  out.files.push({ file, ...(await run(text)) });
}

writeFileSync(join(here, "oracle-serial.json"),
  JSON.stringify(out, null, 1) + "\n");
console.log(`std=${out.std.length} builtins=${out.builtins.length} ` +
  `programs=${out.programs.length} files=${out.files.length}`);
for (const c of [...out.std, ...out.builtins, ...out.programs,
  ...out.files]) {
  if (c.status !== "DONE")
    console.log(" non-DONE:", c.mod || c.expr || c.name || c.file,
      c.fn || "", c.status, c.reason);
}
