// Thin LSP transport ONLY: Content-Length framing over stdio.
// Every LSP decision (capabilities, diagnostics, completion,
// hover, symbols, formatting, lifecycle, errors) is made by the
// Blood organ via the "lsp-message" command with plain-data state
// carried opaquely here. This file moves bytes and enforces
// framing caps; it contains no Jerusalem semantics.
import { call } from "./host.mjs";

export const MAX_FRAME_BYTES = 8 * 1024 * 1024;
export const MAX_HEADER_BYTES = 8192;

// Parse one frame from the front of `buffer`.
// Returns {message, rest} | {needMore:true} | {error:string}.
export function parseFrame(buffer) {
  const headerEnd = buffer.indexOf("\r\n\r\n");
  const lfOnly = buffer.indexOf("\n\n");
  if (lfOnly >= 0 && (headerEnd < 0 || lfOnly < headerEnd))
    return { error: "lsp LF-only headers" };
  if (headerEnd < 0) {
    if (buffer.length > MAX_HEADER_BYTES)
      return { error: "lsp header too large" };
    return { needMore: true };
  }
  // Cap holds regardless of transport chunking: a complete
  // oversized header in one read is still over cap (blind R3-1).
  if (headerEnd > MAX_HEADER_BYTES)
    return { error: "lsp header too large" };
  for (let i = 0; i < headerEnd; i++) {
    if (buffer[i] === 0x0a && buffer[i - 1] !== 0x0d)
      return { error: "lsp mixed header line endings" };
    if (buffer[i] === 0x0d && buffer[i + 1] !== 0x0a)
      return { error: "lsp mixed header line endings" };
  }
  const header = buffer.subarray(0, headerEnd).toString("ascii");
  let length = null;
  for (const line of header.split("\r\n")) {
    const m = /^Content-Length:\s*(\d+)\s*$/i.exec(line);
    if (m) {
      // Duplicate Content-Length is ambiguous framing: fail
      // closed, never last-wins (blind refuter R-3).
      if (length !== null)
        return { error: "lsp duplicate Content-Length" };
      length = Number(m[1]);
    }
    else if (/^Content-Type:/i.test(line)) continue;
    else if (line.trim() !== "")
      return { error: `lsp bad header line: ${line}` };
  }
  if (length === null) return { error: "lsp missing Content-Length" };
  if (!Number.isSafeInteger(length) || length < 0
      || length > MAX_FRAME_BYTES)
    return { error: "lsp frame too large" };
  const start = headerEnd + 4;
  if (buffer.length < start + length) return { needMore: true };
  let body;
  try {
    body = new TextDecoder("utf-8", { fatal: true })
      .decode(buffer.subarray(start, start + length));
  } catch {
    return { error: "lsp frame is not valid UTF-8" };
  }
  let message;
  try {
    message = JSON.parse(body);
  } catch {
    return { error: "lsp frame is not JSON" };
  }
  return { message, rest: buffer.subarray(start + length) };
}

export function encodeFrame(message) {
  const body = Buffer.from(JSON.stringify(message), "utf8");
  return Buffer.concat([
    Buffer.from(`Content-Length: ${body.length}\r\n\r\n`, "ascii"),
    body,
  ]);
}

// Run the server until exit notification or stdin end.
// Returns the process exit code the Blood organ decided
// (0 after shutdown, 1 for exit without shutdown / bad framing).
export async function runLspServerStdio(input = process.stdin,
                                        output = process.stdout) {
  let buffer = Buffer.alloc(0);
  let state = null;
  let exitCode = null;
  const queue = [];
  let busy = false;
  const handle = async (message) => {
    const r = await call("lsp-message",
      JSON.stringify({ state, message }));
    if (!r || !Array.isArray(r.out)) {
      // Engine refused the frame itself (nesting/lone-surrogate/
      // size beyond Blood JSON caps): fail closed with a
      // JSON-RPC error for requests, drop notifications, keep
      // prior state, never hang the session (blind R4 R1).
      const id = message && (Number.isInteger(message.id)
        || typeof message.id === "string") ? message.id : null;
      if (message && "id" in message && id !== null) {
        await new Promise((res, rej) => output.write(encodeFrame({
          jsonrpc: "2.0", id,
          error: { code: -32602,
            message: "message refused by engine caps" },
        }), (err) => err ? rej(err) : res()));
      }
      return;
    }
    state = r.state;
    for (const outMessage of r.out) {
      // Await the write callback: the CLI exits the process on
      // the exit notification (stdin may stay open), so every
      // response must be flushed before that.
      await new Promise((res, rej) =>
        output.write(encodeFrame(outMessage),
          (err) => err ? rej(err) : res()));
    }
    if (r.exit !== null && r.exit !== undefined) exitCode = r.exit;
  };
  const pump = async () => {
    if (busy) return;
    busy = true;
    try {
      // Arrival order is semantic: a framing fault queued after
      // valid frames must not erase their responses, and frames
      // after exit are ignored whatever the chunking (R6 R1).
      while (queue.length && exitCode === null) {
        const item = queue.shift();
        if (item.framingError) throw new Error(item.framingError);
        await handle(item.message);
      }
    } finally {
      busy = false;
    }
  };
  await new Promise((resolve, reject) => {
    let failed = false;
    const checkExit = () => { if (exitCode !== null) resolve(); };
    const fail = (err) => {
      if (!failed) { failed = true; reject(err); }
    };
    input.on("data", (chunk) => {
      if (failed || exitCode !== null) return;
      buffer = Buffer.concat([buffer, chunk]);
      for (;;) {
        const frame = parseFrame(buffer);
        if (frame.needMore) break;
        if (frame.error) {
          queue.push({ framingError: frame.error });
          buffer = Buffer.alloc(0);
          break;
        }
        buffer = frame.rest;
        queue.push({ message: frame.message });
      }
      pump().then(checkExit, fail);
    });
    input.on("end", async () => {
      try {
        if (buffer.length > 0)
          queue.push({ framingError: "lsp truncated frame at EOF" });
        buffer = Buffer.alloc(0);
        await pump();
        const wait = () => busy ? setTimeout(wait, 1) : resolve();
        wait();
      } catch (err) { fail(err); }
    });
    input.on("error", fail);
  });
  // stdin ended without exit: editor went away. If shutdown was
  // completed that is a clean end; otherwise nonzero, honestly.
  if (exitCode === null) exitCode = state?.shutdown ? 0 : 1;
  return exitCode;
}
