// Generates test/oracle-repltypes.json from Jerusalem 0.52.0
// oracle: createRepl, checkTypes, registry server HTTP.
// Oracle is paused/unmodified; this script only reads + runs it.
// Usage: node test/gen-oracle-repltypes.mjs [oracle-src-dir]
import { writeFileSync, mkdtempSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import fs from "node:fs";

const here = dirname(fileURLToPath(import.meta.url));
if (process.env.NODE_TEST_CONTEXT) process.exit(0);
const oracleDir = process.argv[2] ||
  join(here, "..", "..", "jerusalem-npm052", "node_modules",
    "jerusalem-language", "src");
const imp = (f) => import(join(oracleDir, f));
const { createRepl } = await imp("tools.mjs");
const { checkTypes } = await imp("types.mjs");
const { createRegistryServer } = await imp("registry-server.mjs");

const P = (body) =>
  `ASL [creator: repltypes]\nGOAL [g]\n${body}\nREPORT [ledger, proof]`;

// ---- REPL sequences ----
const replSeqs = [
  ["basic", P("HOLD [delete]\nPRINT [6 * 7]").split("\n")
    .concat(["REPORT [ledger, proof]"])],
  ["reportx-accumulates",
    ["ASL [creator: t]", "GOAL [g]", "REPORTX [no]",
     "REPORT [ledger, proof]"]],
  ["operator-depth", ["ASL [creator: t]", "GOAL [g]",
    "PRINT [1]", "REPORT ! @N [ledger]"]],
  ["bare-report", ["ASL [creator: t]", "GOAL [g]",
    "PRINT [2]", "REPORT"]],
  ["two-programs",
    P("PRINT [1]").split("\n").concat(P("PRINT [2]").split("\n"))],
  ["detained-act", P(
    "HOLD [delete]\nACT [echo: hi]\nVERIFY [contains: hi]")
    .split("\n")],
  ["held-capability", P(
    "HOLD [compute]\nACT [echo: hi]\nVERIFY [1 == 1]")
    .split("\n")],
  ["waiting-only", ["ASL [creator: t]", "GOAL [g]"]],
  ["report-in-frame", ["ASL [creator: t]", "GOAL [g]",
    "PRINT [REPORT]", "REPORT [ledger, proof]"]],
];
const pick = (r) => r.waiting ? { waiting: true } : {
  status: r.status, reason: r.reason ?? null, output: r.output,
  outputText: r.outputText, proof: r.proof, steps: r.steps,
  memory: r.memory, traceValid: r.traceValid,
};
const replCases = [];
for (const [name, lines] of replSeqs) {
  const repl = createRepl();
  const expect = [];
  for (const line of lines) expect.push(pick(await repl.feed(line)));
  replCases.push({ name, lines, expect });
}

// ---- types cases ----
const typePrograms = [
  ["clean", P("SET [x: number = 1]\nLIST [xs: number = 1, 2]\nPUSH [xs, 3]\nVERIFY [x == 1]")],
  ["annotated-mismatch", P("SET [x: number = \"s\"]")],
  ["type-change", P("SET [y = 1]\nSET [y = \"s\"]")],
  ["string-arith", P("SET [x = \"a\" - 1]")],
  ["string-concat", P("SET [x = \"a\" + 1]\nSET [y = x + true]")],
  ["string-plus-list", P("LIST [xs = 1]\nSET [x = \"a\" + xs]")],
  ["list-elem", P("LIST [xs: number = 1, \"s\"]\nPUSH [xs, \"t\"]")],
  ["list-ann-change", P("SET [xs: list<number> = 1]\nSET [xs: list<string> = 2]")],
  ["record-shape", P("RECORD [p = age: 30, name: \"x\"]\nSETF [p, age, \"old\"]\nSETF [p, nope, 1]")],
  ["interface", P("INTERFACE [Shape = area: number, name: string]\nRECORD [p: Shape = area: 30, name: \"x\"]")],
  ["interface-bad", P("INTERFACE [Shape = area: number]\nRECORD [p: Shape = area: \"big\", extra: 1]\nRECORD [q: Shape = name: \"x\"]")],
  ["interface-extends", P("INTERFACE [Shape = area: number]\nINTERFACE [Named extends Shape = label: string]\nRECORD [p: Named = area: 1, label: \"x\"]")],
  ["interface-unknown", P("INTERFACE [Named extends Nope = label: string]\nRECORD [p: Nope = a: 1]")],
  ["interface-bad-field", P("INTERFACE [Shape = area number]")],
  ["fn-scope", P("SET [x = 1]\nFN [f a]\nSET [x = \"s\"]\nRETURN [x]\nEND\nSET [y = x + 1]")],
  ["loop-var", P("LOOP [i from 1 to 3]\nSET [x = i + 1]\nEND")],
  ["builtins", P("SET [a = len(\"abc\")]\nSET [b = upper(\"x\")]\nSET [c = contains(\"abc\", \"b\")]\nSET [d = split(\"a,b\", \",\")]")],
  ["field-access", P("RECORD [p = age: 30]\nSET [a = p.age + 1]\nSET [b = p.name - 1]")],
  ["getf", P("RECORD [p = age: 30]\nSET [a = getf(p, \"age\")]\nSET [b = a - \"s\"]")],
  ["neg-bool", P("SET [x = -true]\nSET [y = !1]")],
  ["compare-logic", P("SET [x = 1 < 2]\nSET [y = x && true]")],
  ["unknown-stays", P("SET [x = mystery + 1]\nSET [x = \"s\"]")],
  ["record-reshape", P("RECORD [p = age: 30]\nRECORD [p = age: \"old\"]")],
  ["verify-arith", P("SET [s = \"x\"]\nVERIFY [s - 1 == 0]")],
  ["parse-error", "FOO [x]"],
  ["empty", ""],
  ["exponent", P("SET [x = 1e3 + .5]")],
];
const typeCases = typePrograms.map(([name, text]) => ({
  name, text, expect: checkTypes(text),
}));

// ---- registry HTTP fixture ----
export function makeRegistryFixture() {
  const root = mkdtempSync(join(tmpdir(), "jr-reg-"));
  const reg = join(root, "registry");
  const greet = join(reg, "greet", "1.0.0");
  mkdirSync(greet, { recursive: true });
  fs.writeFileSync(join(greet, "manifest.json"),
    JSON.stringify({ name: "greet", version: "1.0.0" }));
  fs.writeFileSync(join(greet, "package.jerusalem"),
    "MODULE [greet]\nFN [hi]\nRETURN [1]\nEND\nEND");
  const half = join(reg, "half", "1.0.0");
  mkdirSync(half, { recursive: true });
  fs.writeFileSync(join(half, "manifest.json"),
    JSON.stringify({ name: "half", version: "1.0.0" }));
  const esc = join(reg, "esc", "1.0.0");
  mkdirSync(esc, { recursive: true });
  fs.writeFileSync(join(esc, "manifest.json"),
    JSON.stringify({ name: "esc", version: "1.0.0" }));
  fs.writeFileSync(join(root, "outside.txt"), "SECRET-OUTSIDE");
  try {
    fs.symlinkSync(join(root, "outside.txt"),
      join(esc, "package.jerusalem"));
  } catch { /* symlink may be unavailable; case still recorded */ }
  return { root, reg };
}
const { reg } = makeRegistryFixture();
const server = createRegistryServer(reg);
await new Promise((res) => server.listen(0, "127.0.0.1", res));
const base = `http://127.0.0.1:${server.address().port}`;
const httpCases = [];
for (const [method, path] of [
  ["GET", "/packages"],
  ["GET", "/packages/greet/1.0.0/manifest.json"],
  ["GET", "/packages/greet/1.0.0/package.jerusalem"],
  ["GET", "/packages/half/1.0.0/manifest.json"],
  ["GET", "/packages/esc/1.0.0/package.jerusalem"],
  ["GET", "/packages/greet/1.0.0/evil"],
  ["GET", "/packages/greet/9.9.9/manifest.json"],
  ["GET", "/nope"],
  ["POST", "/packages"],
]) {
  const r = await fetch(base + path, { method });
  httpCases.push({
    method, path, status: r.status,
    contentType: r.headers.get("content-type"),
    allow: r.headers.get("allow"),
    body: await r.text(),
  });
}
server.close();

writeFileSync(join(here, "oracle-repltypes.json"),
  JSON.stringify({
    oracle: "jerusalem-language 0.52.0",
    replCases, typeCases, httpCases,
  }, null, 2) + "\n");
console.log(`repl ${replCases.length} types ${typeCases.length} ` +
  `http ${httpCases.length}`);
