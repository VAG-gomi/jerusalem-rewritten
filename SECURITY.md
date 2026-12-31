# Security

Jerusalem Rewritten v1.0.0 (Latest; owner eye PASS 2026-12-31).
Outside-user/production bounds are named in RELEASE-NOTES.md:
production security is not established. Do not rely on it as a
proven production security boundary.

Design intent: laws/proof/binding judge before compute; held actions
detain; ACT must bind to the exact program; proof verification is
VERIFIED only against an anchored expected head (unanchored =
CONSISTENT, summary = UNVERIFIABLE); hunt never claims clean
(NO_FINDINGS_BOUNDED, UNKNOWN abstain/HOLD).

Report issues via GitHub Issues on VAG-gomi/jerusalem-rewritten.
Include exact payload, command, output, and version
(`node host/cli.mjs version`). Known bounds are named in
RELEASE-NOTES.md and STATUS.md — a bound already named there is a
recorded limit, a way past a named refusal is a bug.
