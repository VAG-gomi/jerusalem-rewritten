# First user

You are the missing proof. Everything in this repository is
builder- and oracle-verified; outside use is UNKNOWN until a
person who did not build it runs it unaided.

## Try this, unaided, and report where you got stuck

```sh
npm install -g jerusalem-rewritten
jerusalem-rewritten version
# or clone-and-run:
git clone https://github.com/VAG-gomi/jerusalem-rewritten
cd jerusalem-rewritten
node host/cli.mjs version
node host/cli.mjs program examples/stdlib.jerusalem
node host/cli.mjs program examples/detention-refused.jerusalem
```

Expected: version JSON; then status DONE with outputText
`["100", "12", "55", "2", "76.75", "JERUSALEM!", "60-70-85-92"]`
and `traceValid: true`; then status REPAIR with a detention
reason and exit code 1. Then work through
[../tutorials/README.md](../tutorials/README.md) and write one
program of your own that imports a std module.

## Report

Open an issue with: your OS and Node version, the exact command,
what you expected, what happened, and the first place the docs
stopped helping. A stuck point is a defect in the docs or the
engine, not in you. Do not paste secrets; programs and outputs
are enough.
