// Benchmark vs RECORDED Jerusalem 0.52.0 medians (not re-run: see CARD bound).
// Same sizes T1/T3/T4 as jerusalem-lang-benchmark. Correctness first.
import * as m from "../src/index.mjs"; const A=m.ast;
export const TASKS={
 T1:{expected:2666686666700000, prog:{main:[A.let_("s",A.num(0)),A.let_("i",A.num(1)),
   A.while_(A.bin("<=",A.vr("i"),A.num(200000)),[A.set("s",A.bin("+",A.vr("s"),A.bin("*",A.vr("i"),A.vr("i")))),
   A.set("i",A.bin("+",A.vr("i"),A.num(1)))]),A.ret(A.vr("s"))]}},
 T3:{expected:399980000, prog:{main:[A.arr("a",30000),A.let_("i",A.num(0)),
   A.while_(A.bin("<",A.vr("i"),A.num(20000)),[A.push("a",A.bin("*",A.vr("i"),A.num(2))),
   A.set("i",A.bin("+",A.vr("i"),A.num(1)))]),A.let_("s",A.num(0)),A.set("i",A.num(0)),
   A.while_(A.bin("<",A.vr("i"),A.len("a")),[A.set("s",A.bin("+",A.vr("s"),A.get("a",A.vr("i")))),
   A.set("i",A.bin("+",A.vr("i"),A.num(1)))]),A.ret(A.vr("s"))]}},
 T4:{expected:10946, prog:{funcs:{fib:{params:["n"],body:[A.if_(A.bin("<",A.vr("n"),A.num(2)),[A.ret(A.vr("n"))]),
   A.ret(A.bin("+",A.call("fib",A.bin("-",A.vr("n"),A.num(1))),A.call("fib",A.bin("-",A.vr("n"),A.num(2)))))] }},
   main:[A.ret(A.call("fib",A.num(21)))]}},
};
// recorded 0.52 medians ms (jerusalem-lang-benchmark/REPORT.md)
const REC={T1:{interp:332.8,codegen:2.08},T3:{interp:null,codegen:6.14},T4:{interp:398.9,codegen:0.167}};
const med=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
async function timeit(fn,reps=21){ await fn(); await fn(); const ts=[];
  for(let i=0;i<reps;i++){const t=performance.now(); const v=await fn(); ts.push(performance.now()-t);
    if(v!==undefined) timeit.last=v;} return med(ts); }
for(const [name,{prog,expected}] of Object.entries(TASKS)){
  const bytes=m.compileToWasm(prog);
  const {instance}=await WebAssembly.instantiate(bytes,{});
  const wasmMs=await timeit(()=>Number(instance.exports.run()));
  assertEq(timeit.last,expected,name+" wasm");
  const interpMs=await timeit(()=>m.interpret(prog).value, name==="T4"?5:21);
  assertEq(timeit.last,expected,name+" interp");
  console.log(`${name} expected=${expected} wasm_median_ms=${wasmMs.toFixed(3)} interp_median_ms=${interpMs.toFixed(3)} `+
   `recorded052_interp_ms=${REC[name].interp??"FAIL-OOM"} recorded052_codegen_ms=${REC[name].codegen} wasm_bytes=${bytes.length}`);
}
function assertEq(a,b,label){ if(a!==b) throw new Error(`${label}: ${a} != ${b}`); }
// O(n^2) scaling check
for(const n of [10000,20000]){ const p={main:[A.arr("a",n+10),A.let_("i",A.num(0)),
  A.while_(A.bin("<",A.vr("i"),A.num(n)),[A.push("a",A.vr("i")),A.set("i",A.bin("+",A.vr("i"),A.num(1)))]),A.ret(A.len("a"))]};
  console.log(`push_scaling n=${n} interp_median_ms=${(await timeit(()=>m.interpret(p).value)).toFixed(3)}`); }
// Syntax surface: T1/T3/T4 written in source text — parse cost +
// exact answers through wasm (correctness first, medians).
const SRC={
 T1:"let s=0; let i=1; while(i<=200000){ s=s+i*i; i=i+1; } return s;",
 T3:"array a(30000); let i=0; while(i<20000){ push(a,i*2); i=i+1; } let s=0; i=0; while(i<len(a)){ s=s+a[i]; i=i+1; } return s;",
 T4:"fn fib(n){ if(n<2){ return n; } return fib(n-1)+fib(n-2); } return fib(21);",
};
for(const [name,src] of Object.entries(SRC)){
  const parseMs=await timeit(()=>m.parseSource(src).main.length);
  const v=(await m.runWasm(m.parseSource(src))).value;
  assertEq(v,TASKS[name].expected,name+" syntax");
  console.log(`${name}_syntax expected=${TASKS[name].expected} parse_median_ms=${parseMs.toFixed(3)}`);
}
