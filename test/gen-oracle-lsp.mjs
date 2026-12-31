// Generates test/oracle-lsp.json from Jerusalem 0.52.0 oracle
// (Serial 4 editor/LSP: diagnostics, completions, lint, explain,
// format). Oracle is paused/unmodified; this script only reads +
// runs it. Usage: node test/gen-oracle-lsp.mjs [oracle-src-dir]
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
if (process.env.NODE_TEST_CONTEXT) process.exit(0);
const oracleDir = process.argv[2] ||
  join(here, "..", "..", "jerusalem-npm052", "node_modules",
    "jerusalem-language", "src");
const { diagnostics, completions } =
  await import(join(oracleDir, "lsp.mjs"));
const { lintProgram, explainError, formatProgram } =
  await import(join(oracleDir, "tools.mjs"));

const P = (...lines) => lines.join("\n");
const GOOD = P("ASL [creator: t]", "GOAL [g]", "SHK @N [doubt]",
  "SET [x = 1]", "PRINT [x]", "REPORT [ledger, proof]");
const longFrame = "x".repeat(101);

const texts = [
  GOOD,
  "",
  "# only a comment",
  "FOO [x]",
  P("GOAL [g]", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]"),
  P("ASL [creator: t]", "GOAL [g]", "PRINT [1]"),
  P("ASL [creator: t]", "ASL [creator: t]", "GOAL [g]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "GOAL [h]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "REPORT [ledger, proof]",
    "REPORT [ledger, proof]"),
  P("ASL [nobody: t]", "GOAL [g]", "REPORT [ledger, proof]"),
  P("ASL [external: t]", "GOAL [g]", "HOLD [delete]",
    "ACT [write file]", "VERIFY [done]", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "ACT [write file]",
    "VERIFY [done]", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "HOLD [delete]",
    "ACT [delete file]", "VERIFY [done]", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "HOLD [delete]",
    "ACT [write file]", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "REPORT [proof]"),
  P("ASL [creator: t]", "GOAL [g]", "REPORT [no ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "STOP [halt]", "PRINT [1]"),
  P("ASL [creator: t]", "GOAL [g]", "SHK [doubt]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "TNQ [paradox]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "TARGET [next]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "CONTEXT [state]",
    "PREDICT [next]", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "CONTEXT [state]",
    "HOLD [delete]", "PREDICT [next]", "ENERGY [soon]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "ENERGY [below 3]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "COST [cheap]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "WHEN [true]", "PRINT [1]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "FN [f]", "RETURN [1]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "ELSE", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "END", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "RETURN [1]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "MODULE [m]", "PRINT [1]",
    "END", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "SET [x]", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "PRINT [missing + 1]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", `PRINT ["${longFrame}"]`,
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "SET [unused = 1]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "FN [f a b]", "RETURN [a]",
    "END", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "LOOP [i from 0 to 3]",
    "PRINT [1]", "END", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "SET [x = 1]",
    "FN [f x]", "RETURN [x]", "END", "PRINT [f(2)]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "MODULE [m]", "FN [f a]",
    "RETURN [a]", "END", "END", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [x]", "SET [x = 1]",
    "PRINT [\"x\"]", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "RECORD [p = age: 3]",
    "PRINT [p.age]", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "SET [x = 1]",
    "SET [x = x + 1]", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "SET [i = 9]",
    "LOOP [i from i to 3]", "PRINT [i]", "END",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "LIST [xs = 1, 2]",
    "PUSH [xs, 3]", "PRINT [xs]", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "SET [x: int = 1]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "VERIFY ? [looks right]",
    "VERIFY [contains: done]", "REPORT [ledger, proof]"),
  GOOD.replaceAll("\n", "\r\n"),
  P("ASL [creator: t]", "GOAL [😀😀]", "REPORT [proof]"),
  P("", "# note", "  ASL [creator: t]", "\tGOAL [g]", "  FOO [x]"),
  P("ASL [creator: t]   ", "GOAL [g]", "ACT [write]  ",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "WHEN [true]", "WHEN [true]",
    "PRINT [1]", "END", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "IMPORT [Bad Name]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "INTERFACE [x]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "LOOP [forever]",
    "END", "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "FN [f a a]", "RETURN [a]",
    "END", "REPORT [ledger, proof]"),
];

const prefixes = [
  "", "V", "VE", "verify", "REPORT [led", GOOD + "\nVE",
  GOOD + "\n", "A", "AS", "S", "SH", "  VE", "VE ", "1", "ZZZ",
  "GOAL [g]\nPR", "GOAL [g]\r\nPR", "x", "CONT", "I", "IN",
  "SET [x = 1]\n", "# comment\nVE", "VE\n", "e",
];

const reasons = [
  "HOLD detention must come before ACT",
  "ASL gate must be first",
  "VERIFY must follow every ACT and DELEGATE",
  "REPORT must carry [ledger, proof]",
  "external source cannot command ACT; ASK the creator",
  "unknown variable x",
  "division by zero",
  "something else entirely",
  "HOLD and REPORT both named",
  "external REPORT",
  "",
  "hold lowercase does not match",
];

const formatTexts = [
  GOOD,
  P("# c", "ASL [creator: t]", "GOAL [g]", "WHEN [true]",
    "PRINT [1]", "# inner", "ELSE", "PRINT [2]", "END",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "", "", "GOAL [g]", "MODULE [m]",
    "FN [f a]", "RETURN [a]", "END", "END", "REPORT [ledger, proof]"),
  P("    ASL [creator: t]", "        GOAL [g]",
    "    WHEN [true]", "PRINT [1]", "        END",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "SHK @N [doubt]",
    "VERIFY ? [ok]", "REPORT [ledger, proof]"),
  GOOD.replaceAll("\n", "\r\n"),
  P("ASL [creator: t]", "GOAL [g]", "LOOP [i from 0 to 2]",
    "# before end", "PRINT [i]", "END", "# trailing",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "WHEN [true]", "PRINT [1]",
    "# before else", "ELSE", "PRINT [2]", "END",
    "REPORT [ledger, proof]"),
  "FOO [x]",
  "",
  "# only",
  P("ASL [creator: t]", "GOAL [g]", "STOP [halt]"),
  P("ASL [creator: t]", "GOAL [g]", "FN [f]", "WHEN [true]",
    "RETURN [1]", "ELSE", "RETURN [2]", "END", "END",
    "REPORT [ledger, proof]"),
  GOOD + "\n",
  P("# one", "# two", "ASL [creator: t]", "GOAL [g]",
    "REPORT [ledger, proof]"),
  P("ASL [creator: t]", "GOAL [g]", "END", "REPORT [ledger, proof]"),
];

const vectors = {
  diagnostics: texts.map((text) => ({ text, want: diagnostics(text) })),
  lint: texts.map((text) => ({ text, want: lintProgram(text) })),
  completions: prefixes.map((prefix) =>
    ({ prefix, want: completions(prefix) })),
  explain: reasons.map((reason) =>
    ({ reason, want: explainError(reason) })),
  format: formatTexts.map((text) => {
    try {
      return { text, want: { ok: true, text: formatProgram(text) } };
    } catch (e) {
      return { text, want: { ok: false, error: e.message } };
    }
  }),
};
writeFileSync(join(here, "oracle-lsp.json"),
  JSON.stringify(vectors, null, 1) + "\n");
console.log("oracle-lsp.json",
  Object.entries(vectors).map(([k, v]) => `${k}=${v.length}`).join(" "));
