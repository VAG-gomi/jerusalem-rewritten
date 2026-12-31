#!/usr/bin/env node
// Thin CLI: argv + file/stdin in, JSON out, honest exit code.
// All semantics in the Blood/Wasm engine (host/host.mjs moves bytes).
// `program <file.jerusalem>`: host only reads file bytes — the
// program text plus every std/*.jerusalem and
// packages/*/package.jerusalem as a modules map. Blood decides
// which imports are allowed, declaration-only and detained.
import { readFile, readdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { call } from "./host.mjs";

const [cmd, file, ...extraArgs] = process.argv.slice(2);
if (extraArgs.length > 0) {
  console.error(JSON.stringify(
    { ok: false, error: "unexpected extra arguments" }));
  process.exit(1);
}
const COMMANDS = ["version", "laws", "bind", "eval", "run", "adjudicate",
  "adjudicate-laws", "adjudicate-plus", "headline", "ownership",
  "effects", "property", "json-parse", "json-stringify", "proof-verify",
  "hunt", "controls", "plus", "sha", "agent-validate", "agent-parse",
  "agent-narrate", "agent-format", "jepa", "ml", "pkg", "registry",
  "ecosystem", "mcp-server", "program", "lsp", "lsp-diagnostics",
  "lsp-lint", "lsp-completions", "lsp-explain", "lsp-format", "compile",
  "debug"];
if (!cmd || cmd === "--help" || cmd === "-h") {
  console.log(`jerusalem-rewritten — pure Blood/Wasm Jerusalem Rewritten
usage: jerusalem-rewritten <command> [payload-file]
commands: ${COMMANDS.join(" ")}
payload: file contents, else stdin (JSON for most, raw text for laws/json-parse/sha)
examples:
  jerusalem-rewritten version
  echo '{"source":"return 6*7;"}' | jerusalem-rewritten eval
  jerusalem-rewritten program examples/stdlib.jerusalem
  jerusalem-rewritten lsp   (LSP server over stdio, for editors)
  jerusalem-rewritten laws law.txt`);
  process.exit(cmd ? 0 : 1);
}
if (!COMMANDS.includes(cmd)) {
  console.error(JSON.stringify({ ok: false, error: `unknown_command:${cmd}` }));
  process.exit(1);
}
if (cmd === "lsp" && file) {
  console.error(JSON.stringify(
    { ok: false, error: "lsp takes no file argument" }));
  process.exit(1);
} else if (cmd === "lsp") {
  const { runLspServerStdio } = await import("./lsp.mjs");
  try {
    // Exit explicitly: stdin may stay open after the exit
    // notification; host/lsp.mjs flushed every response first.
    process.exit(await runLspServerStdio());
  } catch (err) {
    console.error(JSON.stringify({ ok: false, error: err.message }));
    process.exit(1);
  }
} else if (cmd === "mcp-server") {
  const { runMcpServerStdio } = await import("./next.mjs");
  await runMcpServerStdio();
  // No process.exit: let stdout drain fully (large MCP responses
  // were truncated mid-JSON by abrupt exit — refuter R-2).
  process.exitCode = 0;
} else {
let payload = "";
if ((cmd === "program" || cmd === "debug") && file && !file.endsWith(".json")) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const modules = {};
  for (const dir of ["std", "packages"]) {
    let entries = [];
    try { entries = await readdir(join(root, dir),
      { withFileTypes: true }); } catch { entries = []; }
    for (const e of entries) {
      try {
        if (dir === "std" && e.isFile()
            && e.name.endsWith(".jerusalem")) {
          modules[e.name.slice(0, -".jerusalem".length)] =
            await readFile(join(root, dir, e.name), "utf8");
        } else if (dir === "packages" && e.isDirectory()) {
          modules[e.name] = await readFile(
            join(root, dir, e.name, "package.jerusalem"), "utf8");
        }
      } catch { /* unreadable module bytes: Blood reports not found */ }
    }
  }
  let programText;
  try {
    programText = await readFile(file, "utf8");
  } catch (err) {
    console.error(JSON.stringify(
      { ok: false, error: `cannot read program file: ${err.code || err.message}` }));
    process.exit(1);
  }
  payload = JSON.stringify({ text: programText, modules, demoTools: true });
} else if (file) {
  try {
    payload = await readFile(file, "utf8");
  } catch (err) {
    console.error(JSON.stringify(
      { ok: false, error: `cannot read payload file: ${err.code || err.message}` }));
    process.exit(1);
  }
}
else if (cmd !== "version" && cmd !== "controls") {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  payload = Buffer.concat(chunks).toString("utf8");
}
const result = await call(cmd, payload);
await new Promise((res) =>
  process.stdout.write(JSON.stringify(result, null, 2) + "\n", res));
// Exit honesty: refusal/abstention/failure/findings are never success
// in a shell pipeline. PASS/PERMITTED/VERIFIED/CONSISTENT/
// NO_FINDINGS_BOUNDED/CONTROLS_PASS_BOUNDED remain exit 0.
const failed = result?.ran === false || result?.trapped === true
  || result?.ok === false || result?.detained === true
  || result?.abstain === true
  || ["REFUSED", "UNKNOWN", "FAIL", "UNJUDGED", "UNVERIFIABLE",
    "FINDINGS", "REPAIR"].includes(result?.verdict)
  || ["FAIL", "REPAIR", "NEED_TOOL", "WAITING", "STOPPED"]
      .includes(result?.status)
  || result?.diagnostics?.some((d) => d.severity === "error")
  || result?.warnings?.some((w) => w.level === "error");
process.exitCode = failed ? 1 : 0;
}
