# Card — Jerusalem Plus rewrite into Wasm+Blood bridge (2026-12-30)
Owner order: start Jerusalem Plus rewrite; after rewrite, next work.
Rewrite Plus organ-by-organ into the Jerusalem Wasm+Blood bridge,
preserve huntAll UNKNOWN prompt + claims/HOLD detectors; card, tests,
controls, refuter, blind sample; report version plain.

## Plain meaning
Plus 0.15.0 organs (HOLD detention, proof gate, UNKNOWN register,
Council, bug-hunt, meaning-packet, property/safety detectors, huntAll
all-kinds) move inside the Wasm+Blood bridge (0.3.0) as `src/plus/`
organs behind one bridge, so one package carries: laws judge + Wasm
compute + Plus hunt/detain. Ledger rule: hardened organ code carried
forward organ-by-organ (26 refuter rounds in Plus), only bridge seams
rewritten — retyping from zero would destroy proven hardening.
Plus standalone repo untouched. No push/publish/licence (owner gate).

## Organs, in order
P1 core (Ledger/Detention-HOLD/proofGate/UnknownRegister/containment)
P2 council (5 seats, modes, veto, finder!=judge)
P3 bughunt (REAL/EDGE/THEORETICAL, controls lock, funnel)
P4 packet (meaning-packet/time/memory/abstain, PLUS_VERSION 0.15.0)
P5 detect (property+safety detectors, claims adjudication, HOLD guard)
P6 hunt-all + allbugs layer3 (10 kinds, UNKNOWN prompt architecture:
   malformed/unprobed => UNKNOWN abstain/HOLD, no findings =>
   NO_FINDINGS_BOUNDED never clean, unknowns[]+nextPrompt always)
P7 bridge (src/index.mjs): `plus` namespace + createBridge({name}) =
   {plus instance, runGuarded, runSyntax, huntAll (registers UNKNOWNs
   into leash), guard}; name collisions (adjudicate/VERSION) resolved
   by namespace, never by renaming organ semantics.

## Bars (fixed before code)
B1 Equivalence: full Plus test suite (plus+hunt-all) passes against
   transplanted organs, imports only repointed; Wasm+Blood 52 tests
   still pass; bridge tests added.
B2 Controls executed: builtin 10 bad + 9 good; allBugsControls
   10 bad found / 0 good flagged. Control fail => UNKNOWN verdict.
B3 huntAll UNKNOWN prompt preserved: malformed/empty => UNKNOWN
   abstain detained + nextPrompt; no-oracle => load-bearing UNKNOWN
   in unknowns[]; claims detector + HOLD detector fire on seeded bad,
   clear seeded good.
B4 Bridge: guarded Wasm run still requires law PERMIT + bind; held/
   unproven guard action does not run; huntAll unknowns enter leash
   nextPrompt. Benchmark T1/T3/T4 exact, medians same order.
B5 Refuter: independent child attacks bridge seams (finder!=judge),
   REAL/EDGE/THEORETICAL funnel; REALs ledger-fixed or verdict capped.
B6 Blind sample: fresh small sealed sample (builder-sealed, labelled
   weaker than independent blind) hunted via bridge huntAll; found/
   false reported split, set burned after.
Version plain: bridge 0.4.0-candidate; Plus organ 0.15.0 preserved;
Jerusalem 0.52.0 baseline; Blood 0.0.28 lessons. Not production, not
world language, owner eye UNJUDGED, UNLICENSED/private, no push.
Stop: held action runs, huntAll returns clean/PASS on unprobed, or
equivalence suite fails => FAIL kept for that organ.
