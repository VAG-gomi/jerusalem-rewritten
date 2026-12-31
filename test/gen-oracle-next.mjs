// Generates test/oracle-next.json from Jerusalem 0.52.0 oracle.
// Oracle is paused/unmodified; this script only reads + runs it.
// Usage: node test/gen-oracle-next.mjs [oracle-src-dir]
import { writeFileSync, mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
// Inert under the Node test runner: test discovery executes every
// .mjs under test/ (as main, so argv cannot distinguish it), and
// the 0.52.0 oracle is not in this repo (CI run #10 failed
// ERR_MODULE_NOT_FOUND; locally the sibling oracle masked it and
// inflated the test count by one file). NODE_TEST_CONTEXT is set
// only in test-runner children; manual generation is unaffected.
if (process.env.NODE_TEST_CONTEXT) process.exit(0);
const oracleDir = process.argv[2] ||
  join(here, "..", "..", "jerusalem-npm052", "node_modules",
    "jerusalem-language", "src");
const imp = (f) => import(join(oracleDir, f));
const { parse, format } = await imp("parser.mjs");
const { validate } = await imp("validator.mjs");
const { narrate } = await imp("narrator.mjs");
const jepa = await imp("jepa.mjs");
const ml = await imp("ml.mjs");
const pkg = await imp("pkg.mjs");
const eco = await imp("ecosystem.mjs");
const proof = await imp("proof.mjs");

const out = { oracle: "jerusalem-language 0.52.0", agent: [], jepa: {},
  ml: {}, pkg: {}, ecosystem: {} };

// ---- agent ----
const GOOD = `ASL [creator: demo task]
GOAL [finish demo work]
HOLD [delete, spend, send]
ACT [compile: demo]
VERIFY ? [same answer]
REPORT [ledger, proof]`;
const agentTexts = [
  GOOD,
  GOOD.replace("compile", "delete file"),
  GOOD.replace("compile", "removeFile"),
  GOOD.replace("compile", "send-money"),
  GOOD.replace("compile", "publish report"),
  GOOD.replace("compile", "buy supplies"),
  GOOD.replace("creator", "external"),
  GOOD.replace("creator", "nobody"),
  GOOD.replace("GOAL [finish demo work]\n", ""),
  GOOD.replace("REPORT [ledger, proof]", "REPORT [done]"),
  GOOD.replace("VERIFY ? [same answer]\n", ""),
  GOOD.replace("HOLD [delete, spend, send]\n", ""),
  `ASL [system: x]\nGOAL [g]\nCONTEXT [state]\nTARGET [next]\nHOLD [delete]\nPREDICT [embedding]\nENERGY [below 0.5]\nCOST [max 10]\nREPORT [ledger, proof]`,
  `ASL [system: x]\nGOAL [g]\nTARGET [next]\nREPORT [ledger, proof]`,
  `ASL [system: x]\nGOAL [g]\nCONTEXT [s]\nHOLD [delete]\nENERGY [below 1]\nREPORT [ledger, proof]`,
  `ASL [system: x]\nGOAL [g]\nCONTEXT [s]\nPREDICT [delete it]\nREPORT [ledger, proof]`,
  `ASL [agent: x]\nGOAL [g]\nSHK [doubt]\nREPORT [ledger, proof]`,
  `ASL [agent: x]\nGOAL [g]\nSHK @S [doubt]\nTNQ @K [paradox]\nREPORT [ledger, proof]`,
  `ASL [agent: x]\nGOAL [g]\nSTOP [halt]\nREPORT [ledger, proof]`,
  `ASL [agent: x]\nGOAL [g]\nSTOP [halt]`,
  `GOAL [g]\nREPORT [ledger, proof]`,
  `ASL [creator: x]\nASL [creator: y]\nGOAL [g]\nREPORT [ledger, proof]`,
  `ASL [creator: x]\nGOAL [g]\nBOGUS [x]\nREPORT [ledger, proof]`,
  `ASL [creator: x]\nGOAL g\nREPORT [ledger, proof]`,
  `ASL [creator: x]\nGOAL []\nREPORT [ledger, proof]`,
  `ASL [creator: x]\nGOAL [a [b]]\nREPORT [ledger, proof]`,
  ``,
  `# comment\n\n${GOOD}`,
  `ASL [creator: shop]\nGOAL [total]\nHOLD [delete]\nSET [total = 0]\nLOOP [i from 1 to 10]\nSET [total = total + i]\nEND\nPRINT [total]\nVERIFY [total == 55]\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [total]\nSET [total = ]\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [x]\nSET [x = 1 < 2 < 3]\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [x]\nSET [x = Math]\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [x]\nFN [add a b]\nRETURN [a + b]\nEND\nSET [y = add(1, 2)]\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [x]\nFN [add a a]\nRETURN [a]\nEND\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [x]\nRETURN [1]\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [x]\nWHEN [x > 1]\nPRINT ["big"]\nELSE\nPRINT ["small"]\nEND\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [x]\nELSE\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [x]\nWHEN [true]\nPRINT [1]\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [x]\nMODULE [mathlib]\nFN [dbl n]\nRETURN [n * 2]\nEND\nEND\nIMPORT [mathlib]\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [x]\nMODULE [m]\nSET [x = 1]\nEND\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [x]\nLIST [xs = 1, 2, 3]\nPUSH [xs, 4]\nSETAT [xs, 0, 9]\nRECORD [r = name: "a", n: 2]\nSETF [r, n, 3]\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [x]\nLIST [xs = 1,, 2]\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [x]\nSET [x = len(1, 2)]\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [x]\nSET [x = 1.2.3]\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [x]\nINTERFACE [Point = x: number, y: number]\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [x]\nINTERFACE [point]\nREPORT [ledger, proof]`,
  `ASL [creator: shop]\nGOAL [x]\nIMPORT [Bad Name]\nREPORT [ledger, proof]`,
  `ASL [creator: x] >\nGOAL [g]\nREPORT [ledger, proof]`,
  `ASL [creator: x]\nGOAL ! @S [g]\nJSD ! [evidence]\nHOLD [delete]\nACT [compile]\nVERIFY ? [ok]\nREPORT [ledger, proof]`,
  GOOD.replace("compile", "deleting old files"),
  GOOD.replace("compile", "forwarding mail"),
  GOOD.replace("compile", "purchases"),
  GOOD.replace("HOLD [delete, spend, send]", "HOLD [reveal]") +
    "",
  `ASL [creator: x]\nGOAL [g]\nHOLD [reveal]\nACT [leak secret]\nVERIFY ? [ok]\nREPORT [ledger, proof]`,
  `ASL [creator: x]\nGOAL [g]\nHOLD [delete]\nDELEGATE [compile]\nVERIFY ? [ok]\nREPORT [ledger, proof]`,
  `ASL [external: x]\nGOAL [g]\nHOLD [delete]\nDELEGATE [compile]\nVERIFY ? [ok]\nREPORT [ledger, proof]`,
];
for (const text of agentTexts) {
  const v = validate(text);
  let parsed = null, parseError = null, formatted = null, narration = null;
  try { parsed = parse(text); formatted = format(parsed); }
  catch (e) { parseError = e.message; }
  if (v.verdict === "PASS") narration = narrate(v.ast);
  out.agent.push({ text, verdict: v.verdict, reason: v.reason,
    source: v.source ?? null, held: v.held ?? null,
    lines: parsed ? parsed.lines : null, parseError, formatted,
    narration });
}

// ---- JEPA ----
out.jepa.features = [
  "ASL [creator: code task]", "GOAL [finish code work]",
  "JSD ! [evidence over surface]", "HOLD [delete, spend, send]",
  "ACT [compile: code]", "VERIFY ? [same answer]",
  "SHK @S [doubt here]", "CONTEXT [state]", "PREDICT [next thought]",
  "REPORT [ledger, proof]",
].map((line) => ({ line, features: jepa.lineFeatures(line) }));
out.jepa.generate = { n: 3, seed: 5, programs: jepa.generatePrograms(3, 5) };
out.jepa.pairs = { programs: jepa.generatePrograms(2, 1),
  pairs: jepa.toPairs(jepa.generatePrograms(2, 1)) };
{
  const j = jepa.createJepa({ dim: 8, seed: 42, ema: 0.99 });
  const ctx = ["ASL [creator: code task]", "GOAL [finish code work]"];
  out.jepa.small = { dim: 8, seed: 42, ema: 0.99, weights: j.weights(),
    context: ctx, target: "HOLD [delete, spend, send]",
    energy: j.energy(ctx, "HOLD [delete, spend, send]"),
    embedding: j.encode(ctx),
    ranked: j.rankCandidates(ctx,
      ["ACT [compile: code]", "HOLD [delete, spend, send]",
       "REPORT [ledger, proof]"])
      .map(({ candidate, index, energy }) => ({ candidate, index, energy })) };
  const pairs = jepa.toPairs(jepa.generatePrograms(20, 3));
  const j2 = jepa.createJepa({ dim: 8, seed: 42 });
  const trained = j2.train(pairs, { epochs: 10, lr: 0.05, batchSize: 16, seed: 7 });
  out.jepa.train = { dim: 8, seed: 42, pairs, epochs: 10, lr: 0.05,
    batchSize: 16, trainSeed: 7, ...trained,
    energyAfter: j2.energy(ctx, "HOLD [delete, spend, send]") };
}

// ---- ML ----
const X = [[0,0],[0,1],[1,0],[1,1],[5,5],[5,6],[6,5],[6,6],[0,5],[1,6],[6,0],[5,1]];
const y = ["a","a","a","a","b","b","b","b","c","c","d","d"];
const rows = [[0,0],[6,6],[0,6],[6,0],[3,3]];
{
  const t = ml.trainDecisionTree(X, y, {});
  out.ml.tree = { X, y, opts: {}, rows, classes: t.classes, depth: t.depth,
    n: t.n, featureImportance: t.featureImportance, accuracy: t.accuracy,
    tree: t.tree, predictions: rows.map((r) =>
      ({ label: t.predict(r), proba: t.predictProba(r) })) };
  const f = ml.trainRandomForest(X, y, { trees: 15, seed: 3 });
  out.ml.forest = { X, y, opts: { trees: 15, seed: 3 }, rows,
    classes: f.classes, n: f.n, seed: f.seed,
    featureImportance: f.featureImportance, oobAccuracy: f.oobAccuracy,
    accuracy: f.accuracy, predictions: rows.map((r) =>
      ({ label: f.predict(r), proba: f.predictProba(r) })) };
  const m = ml.trainMlp(X, y, { hidden: [6], epochs: 200, seed: 2 });
  out.ml.mlp = { X, y, opts: { hidden: [6], epochs: 200, seed: 2 }, rows,
    classes: m.classes, loss: m.loss, hidden: m.hidden, seed: m.seed,
    n: m.n, accuracy: m.accuracy, mean: m.mean, std: m.std,
    predictions: rows.map((r) =>
      ({ label: m.predict(r), proba: m.predictProba(r) })) };
  out.ml.evaluate = { yTrue: ["a","a","b","b","c"], yPred: ["a","b","b","b","c"],
    result: ml.evaluateClassifier(["a","a","b","b","c"], ["a","b","b","b","c"]) };
  out.ml.evaluateTyped = { yTrue: [1,"1",1], yPred: [1,1,"1"],
    result: ml.evaluateClassifier([1,"1",1],[1,1,"1"]) };
  out.ml.split = { X, y, testRatio: 0.25, seed: 4,
    result: ml.trainTestSplit(X, y, { testRatio: 0.25, seed: 4 }) };
  out.ml.crossvalTree = { X, y, folds: 3, seed: 1,
    result: ml.crossValidate((a,b) => ml.trainDecisionTree(a,b), X, y,
      { folds: 3, seed: 1 }) };
  const mlErrors = [];
  for (const [op, fn] of [
    ["tree-bad-opts", () => ml.trainDecisionTree(X, y, { bogus: 1 })],
    ["tree-bad-depth", () => ml.trainDecisionTree(X, y, { maxDepth: -1 })],
    ["forest-bad-trees", () => ml.trainRandomForest(X, y, { trees: 0 })],
    ["mlp-bad-hidden", () => ml.trainMlp(X, y, { hidden: [] })],
    ["mlp-lr-disagree", () => ml.trainMlp(X, y, { lr: 0.1, learningRate: 0.2 })],
    ["mlp-one-class", () => ml.trainMlp([[0],[1]], ["a","a"])],
    ["split-bad-ratio", () => ml.trainTestSplit(X, y, { testRatio: 1 })],
    ["evaluate-mismatch", () => ml.evaluateClassifier(["a"], ["a","b"])],
  ]) { try { fn(); mlErrors.push({ op, error: null }); }
       catch (e) { mlErrors.push({ op, error: e.message }); } }
  out.ml.errors = mlErrors;
}

// ---- packages ----
out.pkg.names = ["greet","shop-math","a","Bad","1abc","a_b","a b","", "a".repeat(80)]
  .map((name) => ({ name, valid: pkg.isValidPackageName(name) }));
out.pkg.versions = ["0.1.0","1.2.3","01.2.3","1.2","1.2.3.4","v1.2.3","10.20.30"]
  .map((version) => ({ version, valid: pkg.isValidPackageVersion(version) }));
const ranges = ["*","x","1","1.2","1.2.3","^1.2.3","^0.2.3","^0.0.3","~1.2.3",
  "~1","~1.2",">=1.2.3","<2.0.0",">1.0.0","<=1.2.3","=1.2.3","^0","^0.2",
  "bogus","^","1.x","1.2.x","x.2","01.2.3",">=1.2",""];
out.pkg.ranges = ranges.map((range) => ({ range, valid: pkg.isValidRange(range) }));
out.pkg.satisfies = [];
for (const version of ["0.0.3","0.0.4","0.2.3","0.2.9","0.3.0","1.2.3","1.2.9","1.3.0","2.0.0"])
  for (const range of ["^0.0.3","^0.2.3","^1.2.3","~1.2.3","~1","1.2.x","*","<1.3.0",">=0.2.0"])
    out.pkg.satisfies.push({ version, range,
      satisfies: pkg.satisfies(version, range) });
out.pkg.compare = [["1.2.3","1.2.3"],["1.2.3","1.2.4"],["2.0.0","1.9.9"],["0.1.0","0.10.0"]]
  .map(([a,b]) => ({ a, b, cmp: Math.sign(pkg.compareVersions(a,b)) }));
out.pkg.cannotAct = [
  "MODULE [m]\nFN [f x]\nRETURN [x]\nEND\nEND",
  "ACT [compile]", "DELEGATE [x]", "ASK [x]", "BOGUS [x]", "",
  "GOAL [g]\nACT [x]",
].map((source) => { let error = null;
  try { pkg.assertPackageCannotAct(source); } catch (e) { error = e.message; }
  return { source, error }; });
{
  const id = proof.createIdentity();
  const dir = mkdtempSync(join(tmpdir(), "jr-oracle-pkg-"));
  const reg = join(dir, "registry"), inst = join(dir, "install");
  const greetSrc = "MODULE [greet]\nFN [hello name]\nRETURN [name]\nEND\nEND";
  const shopSrc = "MODULE [shopmath]\nFN [total a b]\nRETURN [a + b]\nEND\nEND";
  const m1 = pkg.publishPackage({ name: "greet", version: "1.0.0",
    source: greetSrc, registryDir: reg, identity: id });
  const m2 = pkg.publishPackage({ name: "greet", version: "1.1.0",
    source: greetSrc, registryDir: reg, identity: id });
  const m3 = pkg.publishPackage({ name: "shopmath", version: "2.0.0",
    source: shopSrc, registryDir: reg, identity: id,
    dependencies: { greet: "^1.0.0" } });
  const installed = pkg.installPackage({ name: "shopmath", version: "2.0.0",
    registryDir: reg, installDir: inst });
  out.pkg.scenario = { publicKey: id.publicKey,
    packages: [
      { name: "greet", version: "1.0.0", source: greetSrc, manifest: m1 },
      { name: "greet", version: "1.1.0", source: greetSrc, manifest: m2 },
      { name: "shopmath", version: "2.0.0", source: shopSrc, manifest: m3 },
    ],
    list: pkg.listPackages(reg), installed,
    manifestValid: pkg.verifyPackageManifest(m3, shopSrc),
    manifestTampered: pkg.verifyPackageManifest(m3, shopSrc + "\n"),
    manifestExtraField: pkg.verifyPackageManifest({ ...m3, extra: 1 }, shopSrc),
  };
}

// ---- ecosystem ----
out.ecosystem.map = eco.ECOSYSTEM;
{
  const dir = mkdtempSync(join(tmpdir(), "jr-oracle-eco-"));
  const proj = join(dir, "demo-proj");
  const r = eco.initProject(proj, {});
  out.ecosystem.init = { name: r.name, files: r.files,
    contents: Object.fromEntries(r.files.filter((f) => !f.endsWith("/"))
      .map((f) => [f, readFileSync(join(proj, f), "utf8")])),
    listing: readdirSync(proj).sort() };
  const errs = [];
  for (const [label, fn] of [
    ["bad-name", () => eco.initProject(join(dir, "x"), { name: "Bad Name" })],
    ["non-empty", () => eco.initProject(proj, {})],
  ]) { try { fn(); errs.push({ label, error: null }); }
       catch (e) { errs.push({ label, error: e.message }); } }
  out.ecosystem.errors = errs;
}

writeFileSync(join(here, "oracle-next.json"), JSON.stringify(out, null, 1));
console.log("oracle-next.json written",
  "agent", out.agent.length,
  "satisfies", out.pkg.satisfies.length);
