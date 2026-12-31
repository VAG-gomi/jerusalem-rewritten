#!/usr/bin/env node
// Thin CLI: argv + file/stdin in, JSON out, honest exit code.
// All semantics in the Blood/Wasm engine (host/host.mjs moves bytes).
import { readFile } from "node:fs/promises";
import { call } from "./host.mjs";

const [cmd, file] = process.argv.slice(2);
const COMMANDS = ["version", "laws", "bind", "eval", "run", "adjudicate",
  "adjudicate-laws", "adjudicate-plus", "headline", "ownership",
  "effects", "property", "json-parse", "json-stringify", "proof-verify",
  "hunt", "controls", "plus", "sha"];
if (!cmd || cmd === "--help" || cmd === "-h") {
  console.log(`jerusalem — pure Blood/Wasm Jerusalem Rewritten
usage: jerusalem <command> [payload-file]
commands: ${COMMANDS.join(" ")}
payload: file contents, else stdin (JSON for most, raw text for laws/json-parse/sha)
examples:
  jerusalem version
  echo '{"source":"return 6*7;"}' | jerusalem eval
  jerusalem laws law.txt`);
  process.exit(cmd ? 0 : 1);
}
if (!COMMANDS.includes(cmd)) {
  console.error(JSON.stringify({ ok: false, error: `unknown_command:${cmd}` }));
  process.exit(1);
}
let payload = "";
if (file) payload = await readFile(file, "utf8");
else if (cmd !== "version" && cmd !== "controls") {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  payload = Buffer.concat(chunks).toString("utf8");
}
const result = await call(cmd, payload);
console.log(JSON.stringify(result, null, 2));
// Exit honesty: refusal/abstention/failure/findings are never success
// in a shell pipeline. PASS/PERMITTED/VERIFIED/CONSISTENT/
// NO_FINDINGS_BOUNDED/CONTROLS_PASS_BOUNDED remain exit 0.
const failed = result?.ran === false || result?.trapped === true
  || result?.ok === false || result?.detained === true
  || result?.abstain === true
  || ["REFUSED", "UNKNOWN", "FAIL", "UNJUDGED", "UNVERIFIABLE",
    "FINDINGS"].includes(result?.verdict);
process.exit(failed ? 1 : 0);
