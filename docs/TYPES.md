# Types — bounded static checker

`checkTypes` (oracle `types.mjs`) is a checker-level organ in
Blood: it infers literal/variable types and flags arithmetic
on non-numbers and type-changing reassignment, plus
generics/classes-lite annotations checked statically. No
runtime classes/methods/full inference — unknown stays
unknown, and a clean check is not a proof the program runs.

```jerusalem
SET [x: number = 1]
LIST [xs: number = 1, 2]
PUSH [xs, "s"]              # error: push string into list<number>
RECORD [p = age: 30]
SETF [p, age, "old"]        # error: fixed shape
INTERFACE [Shape = area: number, name: string]
INTERFACE [Named extends Shape = label: string]
RECORD [q: Shape = area: 30, name: "x"]   # conformance checked
```

```sh
jerusalem-rewritten types program.jerusalem   # exit 1 on errors
```

Result shape (oracle-exact):
`{ok, types, elem, shapes, interfaces, errors}`; a parse
error returns `{ok:false, types:{}, errors:[message]}`.
FN bodies are scoped: locals declared inside a FN do not
pollute or get checked against global types.

Library: `import { checkTypes } from "jerusalem-rewritten"`.
TypeScript consumers also get declarations for the whole
library API (`host/host.d.ts`, package `types` field).

Bound named (blind R1 REAL-1, ledger): names (variables, interfaces,
fields) matching JS Object.prototype members (`hasOwnProperty`, `toString`,
`__proto__`, `constructor`, ...) — the oracle checker's plain
`{}` maps inherit prototype entries, so it flags e.g.
`SET [hasOwnProperty = "s"]` as a type change from a native
function. The Blood checker uses clean maps and does not
replicate prototype pollution; those names are also mostly
invalid expression identifiers (CamelCase rejected by the
grammar). Divergence is named here, not hidden.
