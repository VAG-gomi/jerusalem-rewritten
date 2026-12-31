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

Differential-tested against Jerusalem 0.52.0 oracle vectors
(floats rel. tol 1e-9, rank exact). Bounds named: JEPA/ML are
synthetic/small-data organs as in the original; they are not
evidence of general intelligence, and PREDICT/ROLLOUT/ENERGY
verbs inside a bracket program fail closed in the pure engine
(no trained JEPA is injected into `program` runs — use the
`jepa` command). Protocol caps fail closed.
