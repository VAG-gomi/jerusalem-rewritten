// Thin IO adapters for NEXT organs (JEPA/MCP/packages/ecosystem).
// Decisions live in Blood/Wasm (blood/agent.blood, jepa.blood,
// pkg.blood). This file only: frames stdio lines, spawns processes,
// moves HTTP bytes, performs filesystem syscalls, and provides the
// Ed25519 sign/verify primitive Blood 0.0.28 std does not carry.
// No Jerusalem policy is decided here; every verdict comes from
// call() into the engine.
import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID, sign, verify, createPublicKey,
  generateKeyPairSync } from "node:crypto";
import { call } from "./host.mjs";

const MAX_LINE_BYTES = 8 * 1024 * 1024;
const isPlainObject = (o) => !!o && typeof o === "object" && !Array.isArray(o);

// ---- MCP server stdio framing (decisions: Blood mcp_server_line) ----
export async function runMcpServerStdio(input = process.stdin,
  output = process.stdout) {
  let buffer = Buffer.alloc(0), discarding = false;
  const handle = async (line) => {
    const r = await call("mcp-server-line", line);
    if (r.response !== null && r.response !== undefined) {
      // Await drain: large responses must flush before exit (R-2).
      if (!output.write(r.response + "\n"))
        await new Promise((res) => output.once("drain", res));
    }
  };
  const queue = [];
  let busy = false;
  const pump = async () => {
    if (busy) return; busy = true;
    while (queue.length) await handle(queue.shift());
    busy = false;
  };
  await new Promise((resolve) => {
    input.on("data", (chunk) => {
      let data = chunk;
      while (data.length) {
        if (discarding) {
          const idx = data.indexOf(0x0a);
          if (idx < 0) return;
          discarding = false; data = data.subarray(idx + 1); continue;
        }
        const idx = data.indexOf(0x0a);
        if (idx < 0) {
          buffer = Buffer.concat([buffer, data]);
          if (buffer.length > MAX_LINE_BYTES) {
            buffer = Buffer.alloc(0); discarding = true;
            queue.push("x".repeat(MAX_LINE_BYTES + 1)); pump();
          }
          return;
        }
        const line = Buffer.concat([buffer, data.subarray(0, idx)])
          .toString("utf8");
        buffer = Buffer.alloc(0); data = data.subarray(idx + 1);
        queue.push(line); pump();
      }
    });
    input.on("end", async () => {
      if (!discarding && buffer.length) queue.push(buffer.toString("utf8"));
      buffer = Buffer.alloc(0);
      await pump();
      const wait = () => busy ? setTimeout(wait, 1) : resolve();
      wait();
    });
  });
}

// ---- MCP client transport (decisions: Blood mcp_client_core) ----
export async function connectMcpServer(command, args = [],
  { timeoutMs = 10000 } = {}) {
  if (typeof command !== "string" || !command)
    throw new Error("connectMcpServer needs a command");
  if (!Array.isArray(args) || args.some((a) => typeof a !== "string"))
    throw new Error("connectMcpServer args must be strings");
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0)
    throw new Error("connectMcpServer timeoutMs must be positive");
  const proc = spawn(command, args, { stdio: ["pipe", "pipe", "pipe"] });
  const pending = new Map(); let nextId = 1, dead = null, stderrTail = "";
  const failAll = (e) => {
    if (!dead) dead = e;
    for (const p of pending.values()) p.reject(dead);
    pending.clear();
  };
  proc.on("error", failAll);
  proc.on("exit", (code) => failAll(new Error(`MCP server exited ${code}` +
    (stderrTail ? `: ${stderrTail.trim().slice(-200)}` : ""))));
  proc.stderr.on("data", (chunk) => {
    stderrTail = (stderrTail + chunk.toString("utf8")).slice(-4096);
  });
  proc.stderr.on("error", () => {});
  proc.stdin.on("error", () => {});
  const send = (o) => {
    try { proc.stdin.write(JSON.stringify(o) + "\n"); return true; }
    catch { return false; }
  };
  const handleLine = async (line) => {
    if (!line.trim()) return;
    if (Buffer.byteLength(line) > MAX_LINE_BYTES) {
      failAll(new Error("MCP server sent oversized message"));
      try { proc.kill(); } catch {}
      return;
    }
    let msg; try { msg = JSON.parse(line); } catch { return; }
    const verdict = await call("mcp-client-core", JSON.stringify({
      op: "classify-response", msg,
      pendingIds: [...pending.keys()] }));
    if (verdict.action === "respond-error") {
      send({ jsonrpc: "2.0", id: verdict.id,
        error: { code: -32601, message: "method not supported by client" } });
      return;
    }
    if (verdict.action !== "resolve" && verdict.action !== "reject") return;
    const p = pending.get(verdict.id);
    if (!p) return;
    pending.delete(verdict.id);
    if (verdict.action === "reject") p.reject(new Error(verdict.message));
    else p.resolve(msg.result);
  };
  let buffer = Buffer.alloc(0);
  proc.stdout.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    let idx;
    while ((idx = buffer.indexOf(0x0a)) >= 0) {
      const line = buffer.subarray(0, idx).toString("utf8");
      buffer = buffer.subarray(idx + 1);
      handleLine(line);
    }
    if (buffer.length > MAX_LINE_BYTES) {
      buffer = Buffer.alloc(0);
      failAll(new Error("MCP server sent oversized message"));
      try { proc.kill(); } catch {}
    }
  });
  proc.stdout.on("error", () => {});
  const request = (method, params = {}) => new Promise((resolve, reject) => {
    if (dead) return reject(dead);
    const id = nextId++;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`MCP timeout ${method}`));
    }, timeoutMs);
    pending.set(id, {
      resolve: (v) => { clearTimeout(timer); resolve(v); },
      reject: (e) => { clearTimeout(timer); reject(e); } });
    if (!send({ jsonrpc: "2.0", id, method, params })) {
      pending.delete(id); clearTimeout(timer);
      reject(dead || new Error("MCP server stdin closed"));
    }
  });
  const kill = () => {
    try { proc.stdin.end(); } catch {}
    try { proc.kill(); } catch {}
    const t = setTimeout(() => { try { proc.kill("SIGKILL"); } catch {} }, 1000);
    t.unref?.();
  };
  let init;
  try {
    const v = await call("version");
    init = await request("initialize", { protocolVersion: "2024-11-05",
      capabilities: {}, clientInfo: { name: "jerusalem-rewritten",
        version: v.version } });
    if (!isPlainObject(init))
      throw new Error("MCP initialize returned malformed result");
  } catch (e) { kill(); throw e; }
  send({ jsonrpc: "2.0", method: "notifications/initialized" });
  return { init, proc,
    listTools: async () => {
      const result = await request("tools/list");
      if (!isPlainObject(result) || !Array.isArray(result.tools))
        throw new Error("MCP tools/list returned malformed result");
      const verdict = await call("mcp-client-core", JSON.stringify({
        op: "validate-tools", tools: result.tools }));
      if (!verdict.ok) throw new Error(verdict.error);
      return result.tools;
    },
    callTool: (name, args = {}) => {
      if (typeof name !== "string" || !name)
        return Promise.reject(new Error("MCP callTool needs a tool name"));
      if (!isPlainObject(args))
        return Promise.reject(
          new Error("MCP callTool arguments must be an object"));
      return request("tools/call", { name, arguments: args });
    },
    close: kill };
}

export async function mcpToolsAsRuntime(client,
  { allow = null, capabilities = {} } = {}) {
  if (!client || typeof client.listTools !== "function" ||
     typeof client.callTool !== "function")
    throw new Error("mcpToolsAsRuntime needs an MCP client");
  if (allow !== null && (!Array.isArray(allow) ||
     allow.some((a) => typeof a !== "string")))
    throw new Error("mcpToolsAsRuntime allow must be an array of names");
  if (!isPlainObject(capabilities))
    throw new Error("mcpToolsAsRuntime capabilities must be an object");
  const tools = await client.listTools();
  const verdict = await call("mcp-client-core", JSON.stringify({
    op: "allowlist", tools, allow, capabilities }));
  if (!verdict.ok) throw new Error(verdict.error);
  const byName = new Map(tools.map((t) => [t.name, t]));
  const out = {};
  for (const entry of verdict.tools) {
    const t = byName.get(entry.name);
    const fn = async (args) => {
      if (!Array.isArray(args))
        throw new Error(`MCP tool ${t.name} arguments must be an array`);
      const mapped = await call("mcp-client-core", JSON.stringify({
        op: "coerce-map", tool: t, args }));
      if (!mapped.ok) throw new Error(mapped.error);
      const r = await client.callTool(t.name, mapped.arguments);
      const text = await call("mcp-client-core", JSON.stringify({
        op: "result-text", toolName: t.name, result: r }));
      if (!text.ok) throw new Error(text.error);
      return text.value;
    };
    if (entry.capabilities)
      Object.defineProperty(fn, "capabilities",
        { value: Object.freeze(entry.capabilities), enumerable: true });
    Object.defineProperty(out, t.name, { value: fn, enumerable: true,
      writable: true, configurable: true });
  }
  return out;
}

// ---- Ed25519 primitive + key canonicalisation (host primitive) ----
export function createIdentity() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  return { publicKey: publicKey.export({ type: "spki", format: "pem" }),
    privateKey: privateKey.export({ type: "pkcs8", format: "pem" }) };
}
export function canonicalPublicKey(key) {
  try {
    if (typeof key !== "string" || !key.trim()) return null;
    return createPublicKey(key).export({ type: "spki", format: "pem" });
  } catch { return null; }
}
const edVerify = (payload, key, sigB64) => {
  try { return verify(null, Buffer.from(payload), key,
    Buffer.from(sigB64, "base64")); } catch { return false; }
};

// ---- filesystem syscalls (mechanics only; policy in Blood) ----
function lstatOrNull(p) {
  try { return fs.lstatSync(p); } catch { return null; }
}
function readRegular(p) {
  const st = fs.lstatSync(p);
  if (st.isSymbolicLink() || !st.isFile())
    throw new Error(`refusing symlink or non-file path ${p}`);
  return fs.readFileSync(p, "utf8");
}
function ensureRealDir(dir) {
  const st = lstatOrNull(dir);
  if (st) {
    if (st.isSymbolicLink() || !st.isDirectory())
      throw new Error(`refusing symlink or non-directory path ${dir}`);
    return dir;
  }
  fs.mkdirSync(dir);
  return dir;
}
function writeFileNoFollow(file, text, mode = 0o644) {
  const dir = path.dirname(file);
  const tmp = path.join(dir, `.tmp-${process.pid}-${randomUUID()}`);
  let fd;
  try {
    fd = fs.openSync(tmp, "wx", mode);
    fs.writeFileSync(fd, text);
    fs.closeSync(fd); fd = undefined;
    fs.renameSync(tmp, file);
  } catch (e) {
    if (fd !== undefined) try { fs.closeSync(fd); } catch {}
    try { fs.rmSync(tmp, { force: true }); } catch {}
    throw e;
  }
}
function assertRegularOrAbsent(file) {
  const st = lstatOrNull(file);
  if (st && (st.isSymbolicLink() || !st.isFile()))
    throw new Error(`refusing symlink or non-file path ${file}`);
}
const pkgCall = (arg) => call("pkg", JSON.stringify(arg));

// Gather registry facts (files + crypto primitive results) for Blood.
function registryFacts(registryDir, installDir, trustedKeys) {
  const entries = [];
  const names = (() => { try {
    return fs.readdirSync(registryDir, { withFileTypes: true });
  } catch { return []; } })();
  for (const nameEnt of names) {
    if (!nameEnt.isDirectory()) continue;
    let versions = [];
    try { versions = fs.readdirSync(path.join(registryDir, nameEnt.name),
      { withFileTypes: true }); } catch { continue; }
    for (const verEnt of versions) {
      if (!verEnt.isDirectory()) continue;
      const dir = path.join(registryDir, nameEnt.name, verEnt.name);
      let manifest = null, source = null;
      try { manifest = JSON.parse(readRegular(path.join(dir, "manifest.json"))); }
      catch (e) { if (/refusing symlink/.test(e.message)) throw e; }
      try { source = readRegular(path.join(dir, "package.jerusalem")); }
      catch (e) { if (/refusing symlink/.test(e.message)) throw e; }
      entries.push({ name: nameEnt.name, version: verEnt.name,
        manifest, source });
    }
  }
  // pinned keys per name + installed sidecar pin + crypto facts
  const pinnedByName = {};
  for (const e of entries) {
    const k = e.manifest && e.manifest.name === e.name &&
      e.manifest.version === e.version
      ? canonicalPublicKey(e.manifest.publicKey) : null;
    if (k) (pinnedByName[e.name] ??= new Set()).add(k);
  }
  for (const e of entries) {
    e.pinnedKeys = [...(pinnedByName[e.name] ?? [])];
    e.canonicalPublicKey = e.manifest
      ? canonicalPublicKey(e.manifest.publicKey) : null;
    e.trustedKeysCanonical = canonicalTrusted(trustedKeys);
    e.installedPinnedKey = null;
    if (installDir) {
      const sidecar = path.join(installDir, `${e.name}.manifest.json`);
      const st = lstatOrNull(sidecar);
      if (st && st.isFile()) {
        try {
          const prev = JSON.parse(fs.readFileSync(sidecar, "utf8"));
          if (isPlainObject(prev) && prev.name === e.name)
            e.installedPinnedKey = canonicalPublicKey(prev.publicKey);
        } catch {}
      }
    }
    e.signatureValid = false; e.legacySignatureValid = false;
    if (e.manifest && typeof e.source === "string" &&
        e.canonicalPublicKey && typeof e.manifest.signature === "string") {
      // payloads decided by Blood; host only runs the primitive
      e._payloads = null; // filled by caller via Blood signing-payload
    }
  }
  return entries;
}
function canonicalTrusted(trustedKeys) {
  if (trustedKeys === undefined || trustedKeys === null) return null;
  const canonList = (v) => {
    const list = typeof v === "string" ? [v] : v;
    if (!Array.isArray(list)) throw new Error("bad trustedKeys option");
    return list.map((k) => {
      const c = canonicalPublicKey(k);
      if (!c) throw new Error("bad trustedKeys option: invalid public key");
      return c;
    });
  };
  if (typeof trustedKeys === "string" || Array.isArray(trustedKeys))
    return canonList(trustedKeys);
  if (isPlainObject(trustedKeys)) {
    const out = {};
    for (const [k, v] of Object.entries(trustedKeys)) out[k] = canonList(v);
    return out;
  }
  throw new Error("bad trustedKeys option");
}
async function fillSignatureFacts(entries) {
  for (const e of entries) {
    if (!e.manifest || typeof e.source !== "string" ||
        !e.canonicalPublicKey ||
        typeof e.manifest.signature !== "string" ||
        !e.manifest.signature) continue;
    const hash = createHash("sha256").update(e.source).digest("hex");
    const p = await pkgCall({ op: "signing-payload",
      name: e.manifest.name, version: e.manifest.version,
      hash: e.manifest.hash, dependencies: e.manifest.dependencies });
    if (!p.ok) continue;
    e.signatureValid = edVerify(p.payload, e.canonicalPublicKey,
      e.manifest.signature);
    e.legacySignatureValid = edVerify(p.legacyPayload,
      e.canonicalPublicKey, e.manifest.signature);
    void hash;
  }
}

export async function publishPackage({ name, version, source, registryDir,
  identity, dependencies = {}, trustedKeys = null }) {
  if (typeof registryDir !== "string" || !registryDir)
    throw new Error("publishPackage needs registryDir");
  if (!isPlainObject(identity) || typeof identity.privateKey !== "string" ||
     !canonicalPublicKey(identity.publicKey))
    throw new Error("publishPackage needs identity {publicKey, privateKey}");
  const dir = path.join(registryDir, name, version);
  let existing = null;
  try { existing = JSON.parse(readRegular(path.join(dir, "manifest.json"))); }
  catch (e) { if (/refusing symlink/.test(e.message)) throw e; }
  const entries = registryFacts(registryDir, null, trustedKeys);
  const pinnedKeys = entries.find((e) => e.name === name)?.pinnedKeys ?? [];
  const check = await pkgCall({ op: "publish-check", name, version, source,
    dependencies,
    identityPublicKeyCanonical: canonicalPublicKey(identity.publicKey),
    existingManifest: existing,
    existingPublicKeyCanonical: existing
      ? canonicalPublicKey(existing.publicKey) : null,
    trustedKeysCanonical: canonicalTrusted(trustedKeys), pinnedKeys });
  if (!check.ok) throw new Error(check.error);
  let signature;
  try {
    signature = sign(null, Buffer.from(check.payload),
      identity.privateKey).toString("base64");
  } catch { throw new Error(
    "publishPackage identity privateKey is not a valid signing key"); }
  const sortedDeps = Object.fromEntries(Object.entries(dependencies)
    .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  const manifest = { name, version, hash: check.hash,
    dependencies: sortedDeps, signature, publicKey: identity.publicKey };
  const self = await pkgCall({ op: "manifest-check", manifest, source,
    signatureValid: edVerify(check.payload,
      canonicalPublicKey(identity.publicKey), signature),
    legacySignatureValid: false,
    canonicalPublicKey: canonicalPublicKey(identity.publicKey) });
  if (!self.valid) throw new Error(
    "publishPackage identity privateKey does not match publicKey");
  fs.mkdirSync(registryDir, { recursive: true });
  const realDir = ensureRealDir(path.join(
    ensureRealDir(path.join(registryDir, name)), version));
  for (const f of ["package.jerusalem", "manifest.json"])
    assertRegularOrAbsent(path.join(realDir, f));
  writeFileNoFollow(path.join(realDir, "package.jerusalem"), source);
  writeFileNoFollow(path.join(realDir, "manifest.json"),
    JSON.stringify(manifest, null, 2));
  return manifest;
}

export async function listPackages(registryDir) {
  const entries = [];
  let names = [];
  try { names = fs.readdirSync(registryDir, { withFileTypes: true }); }
  catch { return []; }
  for (const nameEnt of names) {
    let versions = [];
    try { versions = fs.readdirSync(path.join(registryDir, nameEnt.name),
      { withFileTypes: true }); } catch { continue; }
    for (const verEnt of versions) {
      const dir = path.join(registryDir, nameEnt.name, verEnt.name);
      const isReg = (f) => { const st = lstatOrNull(path.join(dir, f));
        return !!st && st.isFile(); };
      let manifest = null;
      // Never read a non-regular manifest (FIFO/device/symlink
      // would hang or escape; blind R4 REAL-1). Only complete
      // entries in real directories are read at all.
      if (nameEnt.isDirectory() && verEnt.isDirectory()
          && isReg("manifest.json")) {
        try { manifest = JSON.parse(fs.readFileSync(
          path.join(dir, "manifest.json"), "utf8")); } catch {}
      }
      entries.push({ name: nameEnt.name, version: verEnt.name,
        isDir: nameEnt.isDirectory() && verEnt.isDirectory(),
        hasManifestFile: isReg("manifest.json"),
        hasSourceFile: isReg("package.jerusalem"),
        manifestOk: isPlainObject(manifest),
        manifestName: manifest?.name ?? null,
        manifestVersion: manifest?.version ?? null });
    }
  }
  const r = await pkgCall({ op: "list-filter", entries });
  return r.packages;
}

export async function installPackage({ name, version, registryDir,
  installDir, trustedKeys = null }) {
  if (typeof registryDir !== "string" || !registryDir)
    throw new Error("installPackage needs registryDir");
  if (typeof installDir !== "string" || !installDir)
    throw new Error("installPackage needs installDir");
  // symlink components below registry root are refused (fs fact)
  for (const p of [path.join(registryDir, name),
                   path.join(registryDir, name, version)]) {
    const st = lstatOrNull(p);
    if (st && (st.isSymbolicLink() || !st.isDirectory()))
      throw new Error(`refusing symlink or non-directory path ${p}`);
  }
  const entries = registryFacts(registryDir, installDir, trustedKeys);
  await fillSignatureFacts(entries);
  const plan = await pkgCall({ op: "install-plan", name, version,
    registry: entries.map(({ _payloads, ...e }) => e) });
  if (!plan.ok) throw new Error(plan.error);
  fs.mkdirSync(installDir, { recursive: true });
  const targets = [];
  for (const entry of plan.plan) {
    for (const [file, text] of [
      [`${entry.name}.jerusalem`, entry.source],
      [`${entry.name}.manifest.json`,
        JSON.stringify(entry.manifest, null, 2)]]) {
      const target = path.join(installDir, file);
      assertRegularOrAbsent(target);
      const st = lstatOrNull(target);
      targets.push({ target, text,
        before: st && st.isFile() ? fs.readFileSync(target, "utf8") : null });
    }
  }
  try {
    for (const t of targets) writeFileNoFollow(t.target, t.text);
  } catch (e) {
    for (const t of targets) {
      try {
        if (t.before === null) fs.rmSync(t.target, { force: true });
        else writeFileNoFollow(t.target, t.before);
      } catch {}
    }
    throw e;
  }
  return plan.result;
}

// ---- registry HTTP (routing decision in Blood) ----
export function createRegistryServer(registryDir) {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://x");
      // List only for the listing route: file/404/405 routes
      // must not rescan (or hang on) the whole registry.
      const listing = req.method === "GET"
          && url.pathname === "/packages"
        ? await listPackages(registryDir) : [];
      let contained = false, filePath = null;
      const m = url.pathname.match(
        /^\/packages\/([a-z][a-z0-9_-]*)\/(\d+\.\d+\.\d+)\/(manifest\.json|package\.jerusalem)$/);
      if (m) {
        try {
          const root = fs.realpathSync(registryDir);
          const dir = path.join(registryDir, m[1], m[2]);
          contained = ["manifest.json", "package.jerusalem"].every((f) => {
            const p = path.join(dir, f);
            if (!fs.lstatSync(p).isFile()) return false;
            const real = fs.realpathSync(p);
            return real === root || real.startsWith(root + path.sep);
          });
          if (contained) filePath = path.join(dir, m[3]);
        } catch { contained = false; }
      }
      const route = await call("registry", JSON.stringify({
        op: "route", method: req.method, path: url.pathname,
        listing, contained }));
      res.statusCode = route.status;
      if (route.allow) res.setHeader("allow", route.allow);
      if (route.contentType) res.setHeader("content-type", route.contentType);
      if (route.bodyKind === "listing")
        return res.end(JSON.stringify(listing));
      if (route.bodyKind === "file" && filePath)
        return res.end(fs.readFileSync(filePath));
      return res.end(route.text ?? "");
    } catch {
      if (!res.headersSent) res.statusCode = 500;
      res.end("registry error");
    }
  });
}

const MAX_DOWNLOAD_BYTES = 8 * 1024 * 1024;
async function download(base, name, version, file) {
  const r = await fetch(`${base}/packages/${encodeURIComponent(name)}/` +
    `${encodeURIComponent(version)}/${file}`);
  if (!r.ok) throw new Error(`registry fetch failed ${r.status}`);
  const declared = Number(r.headers?.get?.("content-length"));
  if (Number.isFinite(declared) && declared > MAX_DOWNLOAD_BYTES)
    throw new Error("registry fetch response too large");
  const text = await r.text();
  if (Buffer.byteLength(text) > MAX_DOWNLOAD_BYTES)
    throw new Error("registry fetch response too large");
  return text;
}
export async function fetchPackage(baseUrl, name, version, registryDir,
  { trustedKeys = null } = {}) {
  const base = String(baseUrl).replace(/\/+$/, "");
  const created = [], done = new Set(), stack = [];
  const fetchInner = async (n, v) => {
    const nameCheck = await pkgCall({ op: "valid-name", name: n });
    if (!nameCheck.valid) throw new Error(`bad package name ${n}`);
    const verCheck = await pkgCall({ op: "valid-version", version: v });
    if (!verCheck.valid) throw new Error(`bad version ${v}`);
    const key = `${n}@${v}`;
    const dir = path.join(registryDir, n, v);
    if (stack.includes(key))
      throw new Error(`package dependency cycle: ${[...stack, key].join(" -> ")}`);
    if (done.has(key)) return dir;
    for (const p of [path.join(registryDir, n), dir]) {
      const st = lstatOrNull(p);
      if (st && (st.isSymbolicLink() || !st.isDirectory()))
        throw new Error(`refusing symlink or non-directory path ${p}`);
    }
    stack.push(key);
    try {
      const manifestText = await download(base, n, v, "manifest.json");
      const source = await download(base, n, v, "package.jerusalem");
      let manifest = null;
      try { manifest = JSON.parse(manifestText); } catch {}
      const entries = registryFacts(registryDir, null, trustedKeys);
      const pinnedKeys = entries.find((e) => e.name === n)?.pinnedKeys ?? [];
      let signatureValid = false, legacySignatureValid = false;
      const canonKey = manifest ? canonicalPublicKey(manifest.publicKey) : null;
      if (manifest && canonKey && typeof manifest.signature === "string") {
        const p = await pkgCall({ op: "signing-payload", name: manifest.name,
          version: manifest.version, hash: manifest.hash,
          dependencies: manifest.dependencies });
        if (p.ok) {
          signatureValid = edVerify(p.payload, canonKey, manifest.signature);
          legacySignatureValid = edVerify(p.legacyPayload, canonKey,
            manifest.signature);
        }
      }
      const check = manifest ? await pkgCall({ op: "manifest-check",
        manifest, source, signatureValid, legacySignatureValid,
        canonicalPublicKey: canonKey }) : { valid: false };
      if (!isPlainObject(manifest) || manifest.name !== n ||
          manifest.version !== v || !check.valid)
        throw new Error("registry fetch refused unverified overwrite");
      const trusted = await pkgCall({ op: "trusted-resolve",
        trustedKeysCanonical: canonicalTrusted(trustedKeys), name: n,
        publicKeyCanonical: canonKey });
      if (!trusted.ok) throw new Error(trusted.error);
      let resolvedByExisting = false;
      try {
        const prev = JSON.parse(fs.readFileSync(
          path.join(dir, "manifest.json"), "utf8"));
        resolvedByExisting = prev && prev.name === n &&
          prev.version === v && prev.publicKey === manifest.publicKey;
      } catch {}
      const cont = await pkgCall({ op: "continuity", name: n,
        publicKeyCanonical: canonKey, pinnedKeys,
        explicitlyTrusted: trusted.explicitlyTrusted, resolvedByExisting });
      if (!cont.ok) throw new Error(cont.error);
      const deps = manifest.dependencies || {};
      if (!isPlainObject(deps)) throw new Error("bad package dependencies");
      const depNames = Object.keys(deps);
      if (depNames.length) {
        const r = await fetch(`${base}/packages`);
        if (!r.ok) throw new Error(`registry fetch failed ${r.status}`);
        let listed;
        try { listed = JSON.parse(await r.text()); }
        catch { throw new Error("registry fetch failed: bad package listing"); }
        for (const dep of depNames) {
          const range = deps[dep];
          // highest satisfying version: Blood decides satisfies/compare
          const candidates = [];
          for (const p of (Array.isArray(listed) ? listed : [])) {
            if (!p || p.name !== dep) continue;
            const sat = await pkgCall({ op: "satisfies",
              version: p.version, range });
            if (sat.satisfies) candidates.push(p.version);
          }
          if (!candidates.length)
            throw new Error(`no version of ${dep} satisfies ${range}`);
          let best = candidates[0];
          for (const c of candidates.slice(1)) {
            const cmp = await pkgCall({ op: "compare", a: c, b: best });
            if (cmp.cmp > 0) best = c;
          }
          await fetchInner(dep, best);
        }
      }
      const existed = fs.existsSync(dir);
      fs.mkdirSync(registryDir, { recursive: true });
      const realDir = ensureRealDir(path.join(
        ensureRealDir(path.join(registryDir, n)), v));
      for (const f of ["package.jerusalem", "manifest.json"])
        assertRegularOrAbsent(path.join(realDir, f));
      if (!existed) created.push(realDir);
      writeFileNoFollow(path.join(realDir, "package.jerusalem"), source);
      writeFileNoFollow(path.join(realDir, "manifest.json"), manifestText);
      done.add(key);
      return dir;
    } finally { stack.pop(); }
  };
  try {
    return await fetchInner(name, version);
  } catch (e) {
    for (const dir of [...created].reverse()) {
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
    }
    throw e;
  }
}

// ---- ecosystem init (plan + refusals in Blood; fs mechanics here) ----
export async function initProject(dir, { name } = {}) {
  if (typeof dir !== "string" || !dir)
    throw new TypeError("init needs a directory");
  const st = lstatOrNull(dir);
  let parentNotDir = false;
  if (!st) {
    try { fs.lstatSync(dir); }
    catch (e) { if (e.code === "ENOTDIR") parentNotDir = true;
      else if (e.code !== "ENOENT") throw e; }
  }
  const plan = await call("ecosystem", JSON.stringify({
    op: "init-plan", dir, name: name ?? null,
    baseName: path.basename(path.resolve(dir)),
    state: { exists: !!st, isSymlink: !!st?.isSymbolicLink(),
      isDirectory: !!st?.isDirectory(),
      nonEmpty: !!st && st.isDirectory() && !st.isSymbolicLink()
        ? fs.readdirSync(dir).length > 0 : false,
      parentNotDir } }));
  if (!plan.ok) throw new Error(plan.error);
  if (!st) fs.mkdirSync(dir, { recursive: true });
  const written = [];
  for (const f of plan.files) {
    fs.writeFileSync(path.join(dir, f.path), f.text, { flag: "wx" });
    written.push(f.path);
  }
  for (const d of plan.dirs) {
    fs.mkdirSync(path.join(dir, d));
    written.push(d + "/");
  }
  return { dir: path.resolve(dir), name: plan.name, files: written,
    next: `node host/cli.mjs program ${path.join(dir, "main.jerusalem")}` };
}
export const ecosystemMap = () =>
  call("ecosystem", JSON.stringify({ op: "map" }));
