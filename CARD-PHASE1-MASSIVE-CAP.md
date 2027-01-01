# CARD — Phase 1 massive cap ELF (2027-01-01)
Owner phases one by one: 1 massive cap, 2 strings/arrays
ELF, 3 Windows ELF, 4 stranger/production. This card is
phase 1 only.
Diagnosis: v1.8.0 speed test massive compute source
(~753KB, 19,913 updates, 20 functions, answer 834807)
refused syntax:source_too_large (262,144-byte cap). Behind
it: parser node cap 100,000, ELF code cap 1MiB, and
quadratic label mark/patch scans (labels/fixes grow with
every checked operation).
Plan (weak sections only):
1. Route-specific parse caps: eval/compile/hunt keep oracle
   caps (262,144 bytes / 100,000 nodes); `build` accepts
   4MiB source / 500,000 nodes, fail-closed beyond.
2. ELF code cap 1MiB -> 16MiB, named refusal beyond.
3. Label mark/patch O(1) by sequential id; hash-indexed
   fn/local/defined tables (reuse CgMap) so massive
   programs do not go quadratic in name lookups.
4. Regression: generated massive program (>262,144 bytes,
   >100,000 nodes) builds, ELF runs to the independently
   computed answer; over-cap source still refuses; eval
   cap unchanged.
Bar: Blood + Node suite, massive build/run measured,
independent refuter (finder != judge, controls first),
ledger-fix REALs, push, CI both legs + Pages green,
Latest only if green, npm owner publish last.
Bounds: ELF still Linux x86-64 numeric subset, no
proof/fuel on compiled route; outside/production/world
UNKNOWN; eye UNJUDGED.
