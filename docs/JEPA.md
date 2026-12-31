# JEPA + ML

JEPA foresees: it scores candidate next lines by energy against
context. The organ is rewritten in Blood (`blood/jepa.blood`):
line features, create (dim/seed/ema), encode, energy,
rankCandidates, train (EMA target, variance hinge), program
generation, pairs; weights travel as plain JSON data. ML beside
it: decision tree, random forest (bootstrap + OOB), MLP
(tanh/softmax/standardise), evaluateClassifier, trainTestSplit,
crossValidate.

```sh
echo '{"op":"features","line":"ACT [compile: code]"}' | node host/cli.mjs jepa
echo '{"op":"create","dim":16,"seed":7}' | node host/cli.mjs jepa
echo '{"op":"evaluate","yTrue":["a","b"],"yPred":["a","a"]}' | node host/cli.mjs ml
```

JEPA verbs inside a bracket program (v1.6.0): inject weights
from `jepa` create/train as `jepaWeights` in the program payload
(or `runProgram(text, {jepaWeights})` host-side) and
CONTEXT/TARGET/COST/PREDICT/ROLLOUT/ENERGY run in Blood with
oracle context accumulation, candidate form, COST/ENERGY gates
and proof trace. Without injected weights they fail closed
exactly as the oracle without JEPA. JEPA proposes by energy;
HOLD detention still disposes — a held ACT is refused whatever
its energy.

Differential-tested against Jerusalem 0.52.0 oracle vectors
(floats rel. tol 1e-9, rank exact; in-program trace/proof exact).
Bounds named: JEPA/ML are synthetic/small-data organs as in the
original; they are not evidence of general intelligence.
Protocol caps fail closed.
