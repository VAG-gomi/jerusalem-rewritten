# Hosting — playground and registry

Two Node-host servers (hosting is a Node surface; the native
binary carries repl/types, not HTTP — named bound). Both bind
`127.0.0.1` by default; set `JERUSALEM_HOST` to bind another
interface, and put a reverse proxy (TLS, auth, rate limits)
in front for public hosting — neither server does TLS/auth.

## Playground hosting

```sh
jerusalem-rewritten serve 8080
# {"ok":true,"serving":"serve","url":"http://127.0.0.1:8080/"}
```

Allowlist only: `/` and `/browser/index.html` (the page),
`/browser/playground.mjs`, `/browser/boot.mjs`,
`/dist/jerusalem.wasm`. No
directory listing, no other files, GET/HEAD only, symlink
escapes refused, no external resources (the page CSP is
`default-src 'self'`). The engine runs in the visitor's
browser; demo tools only, no stdlib IMPORT bundle (named
browser bound).

GitHub Pages: the repository does not carry
`dist/jerusalem.wasm` (CI rebuilds it from Blood source), so
Pages from the raw repository alone cannot run the engine —
a Pages workflow that builds the wasm with pinned Blood and
deploys `browser/` + `dist/` is required. Adding that
workflow + enabling Pages is an owner/browser step (the
GitHub App cannot write `.github/workflows`). Until then,
`serve` from an npm install or a clone with a built wasm is
the working hosting route; do not claim a live Pages
playground.

## Registry hosting

```sh
jerusalem-rewritten registry-serve ./registry 8081
```

GET-only signed-package registry: `GET /packages` lists
complete entries; `GET /packages/<name>/<version>/manifest.json`
and `.../package.jerusalem` serve only complete entries
physically inside the registry directory (symlink escapes
refused, incomplete entries serve nothing). The server is
never trusted: `fetchPackage` verifies hash+signature before
writing, pins the signing key, and install re-verifies
everything including the cannot-act detention law. Publish
into the directory with `publishPackage` (see
[PACKAGES.md](PACKAGES.md)); hosting the directory read-only
is the safe public posture.

Bounds: no TLS/auth/rate-limit in either server; outside
user / production / world language UNKNOWN, not claimed.
