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
if (extraArgs.length > (cmd === "registry-serve" ? 1 : 0)) {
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
  "lsp-lint", "lsp-completions", "lsp-explain", "lsp-format", "compile", "build",
  "debug", "types", "repl", "registry-serve", "serve"];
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
  jerusalem-rewritten laws law.txt
  jerusalem-rewritten types program.jerusalem
  jerusalem-rewritten repl   (lines in, REPORT submits)
  jerusalem-rewritten serve 8080   (playground hosting)
  jerusalem-rewritten registry-serve ./registry 8081`);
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
} else if (cmd === "serve" || cmd === "registry-serve") {
  const portArg = cmd === "serve" ? file : extraArgs[0];
  const port = portArg === undefined ? 8080
    : /^\d+$/.test(portArg) ? Number(portArg) : NaN;
  if (!Number.isInteger(port) || port < 0 || port > 65535
      || (cmd === "registry-serve" && !file)) {
    console.error(JSON.stringify({ ok: false,
      error: cmd === "serve"
        ? "usage: serve [port]"
        : "usage: registry-serve <registry-dir> [port]" }));
    process.exit(1);
  }
  const host = process.env.JERUSALEM_HOST || "127.0.0.1";
  let server;
  if (cmd === "serve") {
    const { createPlaygroundServer } = await import("./serve.mjs");
    server = createPlaygroundServer();
  } else {
    const { statSync } = await import("node:fs");
    let isDir = false;
    try { isDir = statSync(file).isDirectory(); } catch {}
    if (!isDir) {
      console.error(JSON.stringify({ ok: false,
        error: `registry directory not found: ${file}` }));
      process.exit(1);
    }
    const { createRegistryServer } = await import("./next.mjs");
    server = createRegistryServer(file);
  }
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  }).catch((err) => {
    console.error(JSON.stringify(
      { ok: false, error: `listen failed: ${err.message}` }));
    process.exit(1);
  });
  console.log(JSON.stringify({ ok: true, serving: cmd,
    url: `http://${host.includes(":") ? `[${host}]` : host}:${server.address().port}/` }));
  // Serve until killed (operator / reverse proxy owns lifetime).
  await new Promise(() => {});
} else if (cmd === "repl") {
  if (file) {
    console.error(JSON.stringify(
      { ok: false, error: "repl takes no file argument" }));
    process.exit(1);
  }
  const { createRepl } = await import("./host.mjs");
  const { StringDecoder } = await import("node:string_decoder");
  const repl = createRepl();
  let failed = false;
  // Own line splitter, not node:readline: readline's
  // U+2028/U+2029 splitting is Node-version dependent
  // (absent on Node 20 CI, present on Node 24), which
  // diverged from the native framing (CI #34). Split on
  // CR, LF, CRLF, U+2028 and U+2029 alike, chunk-safe.
  async function* replLines() {
    const decoder = new StringDecoder("utf8");
    // Council hardening: accumulate chunk parts in an array
    // and scan only each newly arrived chunk. A single
    // growing string (buf += chunk, then index/slice) forces
    // V8 to flatten/materialize the whole line per chunk —
    // quadratic on drip-fed long lines (fresh refuter R9-2).
    // Join once at the terminator; drop overflow past the
    // 4MiB REPL cap so a never-terminated line cannot grow
    // memory unbounded; the truncated cap+1 line still
    // fails closed in Blood.
    const CAP = 4 * 1024 * 1024;
    let parts = [];
    let partsLen = 0;
    let skipLf = false;
    const pushSeg = (seg) => {
      if (seg.length === 0 || partsLen > CAP) return;
      const take = Math.min(seg.length, CAP + 1 - partsLen);
      parts.push(take === seg.length ? seg : seg.slice(0, take));
      partsLen += take;
    };
    for await (const chunk of process.stdin) {
      const s = decoder.write(chunk);
      let start = 0;
      for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (skipLf) {
          skipLf = false;
          if (c === "\n") { start = i + 1; continue; }
        }
        if (c === "\n" || c === "\r"
            || c === "\u2028" || c === "\u2029") {
          pushSeg(s.slice(start, i));
          const line = parts.join("");
          parts = [];
          partsLen = 0;
          if (c === "\r") skipLf = true;
          start = i + 1;
          yield line;
        }
      }
      pushSeg(s.slice(start));
    }
    // A trailing CR already yielded its line; decoder.end()
    // can only add replacement chars, never a terminator.
    pushSeg(decoder.end());
    if (partsLen > 0) yield parts.join("");
  }
  // Council hardening (fresh refuter): respect stdout
  // backpressure. Ignoring write()'s false queued unbounded
  // output in memory when the reader stalled (RSS blowup,
  // then EINVAL crash with output loss); native blocks.
  // Await drain so backpressure reaches stdin. EPIPE (reader
  // closed early) exits 141 like native SIGPIPE death, no
  // unhandled stack trace.
  process.stdout.on("error", (err) => {
    if (err && err.code === "EPIPE") process.exit(141);
    throw err;
  });
  for await (const line of replLines()) {
    const result = await repl.feed(line);
    if (!process.stdout.write(JSON.stringify(result) + "\n"))
      await new Promise((resolve) =>
        process.stdout.once("drain", resolve));
    if (!result.waiting) {
      failed = result?.ok === false
        || ["FAIL", "REPAIR", "WAITING", "STOPPED"]
          .includes(result?.status);
    }
  }
  process.exitCode = failed ? 1 : 0;
} else if (cmd === "types") {
  const { checkTypes } = await import("./host.mjs");
  let text = "";
  if (file) {
    try {
      text = await readFile(file, "utf8");
    } catch (err) {
      console.error(JSON.stringify(
        { ok: false,
          error: `cannot read program file: ${err.code || err.message}` }));
      process.exit(1);
    }
  } else {
    const chunks = [];
    for await (const c of process.stdin) chunks.push(c);
    text = Buffer.concat(chunks).toString("utf8");
  }
  const result = await checkTypes(text);
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  process.exitCode = result.ok ? 0 : 1;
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
