// Serial 5 native differential: native binary (no Node) vs
// Node/Wasm CLI — stdout, stderr and exit code byte-equal.
// Binary: $JERUSALEM_NATIVE or native/jerusalem (CI builds it
// before the suite and asserts it exists, so CI cannot skip).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, copyFileSync, writeFileSync }
  from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const EXE = process.platform === "win32" ? ".exe" : "";
const native = process.env.JERUSALEM_NATIVE
  || join(root, "native", "jerusalem" + EXE);
const haveNative = existsSync(native);

function runNode(args, input = "") {
  const r = spawnSync(process.execPath,
    [join(root, "host", "cli.mjs"), ...args],
    { input, encoding: "utf8", cwd: root, timeout: 120000,
      maxBuffer: 64 * 1024 * 1024 });
  return { stdout: r.stdout, stderr: r.stderr, status: r.status };
}
function runNative(args, input = "", cwd = root) {
  const r = spawnSync(native, args,
    { input, encoding: "utf8", cwd, timeout: 120000,
      maxBuffer: 64 * 1024 * 1024 });
  return { stdout: r.stdout, stderr: r.stderr, status: r.status };
}
const J = JSON.stringify;
const LAW = "ASL [creator: t]\nGOAL [g]\nACT [compute]\nHOLD [delete]\nREPORT [ledger, proof]";
const PROG = "ASL [creator: t]\nGOAL [g]\nHOLD [delete]\nPRINT [6 * 7]\nREPORT [ledger, proof]";
const CASES = [
  ["version"], ["--help"], ["-h"], [], ["bogus-cmd"], [""],
  ["version", "x", "y"], ["lsp", "file"],
  ["eval", null, J({ source: "return 6*7;" })],
  ["eval", null, J({ source: "return 1/0;" })],
  ["eval", null, J({ source: "return \"a\" + 1;" })],
  ["eval", null, "not json"],
  ["bind", null, J({ source: "return 1;" })],
  ["laws", null, LAW],
  ["laws", null, "FOO [x]"],
  ["run", null, J({ law: LAW, source: "return 6*7;" })],
  ["run", null, J({ law: LAW, source: "return 1;",
    action: "delete", heldActions: ["delete"] })],
  ["adjudicate", null, J({ claims: [] })],
  ["adjudicate-laws", null, J({})],
  ["adjudicate-plus", null, J({})],
  ["headline", null, J({ classes: ["REAL", "EDGE"] })],
  ["headline", null, J({ classes: "x" })],
  ["ownership", null, J({ ops: [] })],
  ["effects", null, J({})],
  ["property", null, J({ name: "x", seed: 1, trials: 3 })],
  ["json-parse", null, "{\"b\":1,\"a\":[1,2.5,null]}"],
  ["json-parse", null, "{bad"],
  ["json-parse", null, "-0"],
  ["json-stringify", null, "{\"value\":-0}"],
  ["json-parse", null, "1e21"],
  ["json-stringify", null, J({ value: { b: 1, a: 2 },
    canonical: true })],
  ["json-stringify", null, J({})],
  ["proof-verify", null, J({ exported: null })],
  ["hunt", null, J({})],
  ["controls"],
  ["plus", null, J({ op: "hash53", value: "abc" })],
  ["plus", null, J({ op: "normalize", value: "ＡＢＣ" })],
  ["plus", null, J({ op: "bogus" })],
  ["sha", null, "abc"],
  ["sha", null, ""],
  ["agent-validate", null, J({ text: PROG })],
  ["agent-validate", null, J({ text: "FOO [x]" })],
  ["agent-parse", null, J({ text: PROG })],
  ["agent-narrate", null, J({ text: PROG })],
  ["agent-format", null, J({ text: PROG })],
  ["jepa", null, J({ op: "features", line: "PRINT [1]" })],
  ["jepa", null, "not json"],
  ["ml", null, J({ op: "split", data: [[1, 0], [2, 1]],
    ratio: 0.5, seed: 1 })],
  ["pkg", null, J({ op: "valid-name", name: "greet" })],
  ["pkg", null, J({ op: "valid-name", name: "Bad Name!" })],
  ["registry", null, J({ op: "bogus" })],
  ["ecosystem", null, J({ op: "bogus" })],
  ["program", "examples/stdlib.jerusalem"],
  ["program", "examples/packages.jerusalem"],
  ["program", "examples/detention-refused.jerusalem"],
  ["program", "examples/program.jerusalem"],
  ["program", "examples/fib.jerusalem"],
  ["program", "examples/data.jerusalem"],
  ["program", null, J({ text: PROG, modules: {} })],
  ["program", "examples/no-such.jerusalem"],
  ["eval", "examples/no-such.json"],
  ["lsp-diagnostics", null, J({ text: PROG })],
  ["lsp-diagnostics", null, J({ text: "FOO [x]" })],
  ["lsp-lint", null, J({ text: PROG })],
  ["lsp-completions", null, J({ prefix: "PR" })],
  ["lsp-completions", null, J({ prefix: "" })],
  ["lsp-explain", null, J({ reason: "detention violation" })],
  ["lsp-format", null, J({ text: PROG })],
  ["lsp-diagnostics", null, J({})],
];

test("native differential vs Node/Wasm CLI (stdout/stderr/exit)",
  { skip: !haveNative && "native binary not built" }, () => {
    assert.ok(CASES.length >= 60, `cases=${CASES.length}`);
    for (const [cmd, file, input] of CASES) {
      const args = file ? [cmd, file] : (cmd ? [cmd] : []);
      const a = runNative(args, input ?? "");
      const b = runNode(args, input ?? "");
      assert.deepEqual(a, b,
        `native != node for ${JSON.stringify(args)} input=${input}`);
    }
  });

test("native standalone: empty dir, binary + program only",
  { skip: !haveNative && "native binary not built" }, () => {
    const dir = mkdtempSync(join(tmpdir(), "jerusalem-native-"));
    copyFileSync(native, join(dir, "jerusalem" + EXE));
    writeFileSync(join(dir, "p.jerusalem"),
      "ASL [creator: t]\nGOAL [g]\nHOLD [delete]\n"
      + "IMPORT [math]\nIMPORT [greet]\n"
      + "PRINT [math.gcd(48, 36)]\nPRINT [greet.answer()]\n"
      + "REPORT [ledger, proof]\n");
    const r = spawnSync(join(dir, "jerusalem" + EXE),
      ["program", "p.jerusalem"],
      { encoding: "utf8", cwd: dir, timeout: 60000 });
    assert.equal(r.status, 0, r.stderr);
    const out = JSON.parse(r.stdout);
    assert.equal(out.status, "DONE");
    assert.deepEqual(out.outputText, ["12", "42"]);
  });

function frame(msg) {
  const body = typeof msg === "string" ? msg : J(msg);
  return `Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`;
}
async function transcript(args, chunks, useNative) {
  const proc = useNative
    ? spawn(native, args, { cwd: root })
    : spawn(process.execPath, [join(root, "host", "cli.mjs"),
        ...args], { cwd: root });
  let out = "", err = "";
  proc.stdout.on("data", (d) => { out += d; });
  proc.stderr.on("data", (d) => { err += d; });
  const closed = new Promise((r) => proc.on("close", r));
  for (const c of chunks) {
    proc.stdin.write(c);
    await new Promise((r) => setTimeout(r, 60));
  }
  proc.stdin.end();
  const status = await closed;
  return { stdout: out, stderr: err, status };
}

test("native LSP transcript == Node LSP (streaming, exit code)",
  { skip: !haveNative && "native binary not built" }, async () => {
    const msgs = [
      { jsonrpc: "2.0", id: 1, method: "initialize",
        params: { capabilities: {} } },
      { jsonrpc: "2.0", method: "initialized", params: {} },
      { jsonrpc: "2.0", method: "textDocument/didOpen",
        params: { textDocument: { uri: "file:///x.jerusalem",
          languageId: "jerusalem", version: 1, text: "FOO [x]" } } },
      { jsonrpc: "2.0", id: 2, method: "textDocument/completion",
        params: { textDocument: { uri: "file:///x.jerusalem" },
          position: { line: 0, character: 2 } } },
      { jsonrpc: "2.0", id: 3, method: "bogus/method", params: {} },
      // duplicate keys last-wins (Node JSON.parse parity)
      "{\"jsonrpc\":\"2.0\",\"id\":4,\"id\":5,\"method\":\"shutdown\"}",
      { jsonrpc: "2.0", method: "exit" },
    ];
    const chunks = msgs.map(frame);
    // UTF-8 BOM in frame body: Node TextDecoder strips it.
    chunks.splice(1, 0, frame("\ufeff" + J(
      { jsonrpc: "2.0", id: 99, method: "bogus/bom" })));
    const a = await transcript(["lsp"], chunks, true);
    const b = await transcript(["lsp"], chunks, false);
    assert.deepEqual(a, b);
    assert.equal(a.status, 0);
    assert.ok(a.stdout.includes('"id":5'), a.stdout);
  });

test("native LSP framing refusals == Node (stderr + exit 1)",
  { skip: !haveNative && "native binary not built" }, async () => {
    for (const bad of [
      "Content-Length: 2\n\n{}",
      "Content-Length: 2\r\nContent-Length: 2\r\n\r\n{}",
      "X-Bad: 1\r\n\r\n{}",
      "Content-Length: 99999999\r\n\r\n{}",
      "Content-Length: 5\r\n\r\n{}",
      "Content-Length: 2\r\n\r\nxx",
    ]) {
      const a = await transcript(["lsp"], [bad], true);
      const b = await transcript(["lsp"], [bad], false);
      assert.deepEqual(a, b, `framing ${JSON.stringify(bad)}`);
      assert.equal(a.status, 1);
    }
  });

test("native MCP transcript == Node MCP",
  { skip: !haveNative && "native binary not built" }, async () => {
    const lines = [
      J({ jsonrpc: "2.0", id: 1, method: "initialize",
        params: {} }),
      J({ jsonrpc: "2.0", method: "notifications/initialized" }),
      J({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
      J({ jsonrpc: "2.0", id: 3, method: "ping" }),
      "not json",
      J({ jsonrpc: "2.0", id: 4, method: "bogus" }),
    ];
    const chunks = [lines.join("\n") + "\n",
      J({ jsonrpc: "2.0", id: 5, method: "ping" })]; // no \n at EOF
    const a = await transcript(["mcp-server"], chunks, true);
    const b = await transcript(["mcp-server"], chunks, false);
    assert.deepEqual(a, b);
    assert.equal(a.status, 0);
  });
