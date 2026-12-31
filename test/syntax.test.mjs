// Syntax surface organ (CARD-SYNTAX.md bars S1-S6).
import test from "node:test"; import assert from "node:assert";
import * as m from "../src/index.mjs"; const A=m.ast;
const both=async src=>{ const p=m.parseSource(src);
  const w=(await m.runWasm(p)).value;
  assert.equal(w,m.interpret(p).value,src); return w; };

test("S1 same AST: bind equal to hand-built, whitespace-invariant",()=>{
  const src="let s = 0; let i = 1; while (i <= 10) { s = s + i*i; i = i + 1; } return s;";
  const hand={funcs:{},main:[A.let_("s",A.num(0)),A.let_("i",A.num(1)),
    A.while_(A.bin("<=",A.vr("i"),A.num(10)),
      [A.set("s",A.bin("+",A.vr("s"),A.bin("*",A.vr("i"),A.vr("i")))),
       A.set("i",A.bin("+",A.vr("i"),A.num(1)))]),A.ret(A.vr("s"))]};
  assert.equal(m.bindForSource(src),m.bindToken(hand));
  assert.equal(m.bindForSource("// comment\n  "+src.replaceAll(";"," ;\n")),
               m.bindForSource(src));
  assert.notEqual(m.bindForSource(src.replace("10","11")),m.bindForSource(src));
});

test("S2 differential seeded >=30 + T1/T3/T4 in syntax exact",async()=>{
  const r=m.rng(99); let n=0;
  for(let c=0;c<40;c++){ const N=1+Math.floor(r()*300),K=1+Math.floor(r()*97),
      M=2+Math.floor(r()*1000);
    const src=`array a(400); let i=0; let s=0;
      while(i<${N}){ push(a,(i*${K})%${M}); i=i+1; }
      i=0; while(i<len(a)){ s=s+a[i]; i=i+1; } return s;`;
    await both(src); n++; }
  assert.equal(n,40);
  assert.equal(await both(`let s=0; let i=1;
    while(i<=200000){ s=s+i*i; i=i+1; } return s;`),2666686666700000);
  assert.equal(await both(`array a(30000); let i=0;
    while(i<20000){ push(a,i*2); i=i+1; }
    let s=0; i=0; while(i<len(a)){ s=s+a[i]; i=i+1; } return s;`),399980000);
  assert.equal(await both(`fn fib(n){ if(n<2){ return n; }
    return fib(n-1)+fib(n-2); } return fib(21);`),10946);
  // strings, precedence, unary, else-if, setat, exact BigInt, MIN literal
  assert.equal(await both(`let s=scat("ab","c\\u00e9");
    return slen(s)*100+seq(s,"abc\\u00e9");`),501);
  assert.equal(await both("return 2+3*4-10/3;"),11);
  assert.equal(await both("return -5+ !0*10;"),5);
  assert.equal(await both(`let x=2; if(x==1){ return 1; }
    else if(x==2){ return 2; } else { return 3; }`),2);
  assert.equal(await both("array a(4); push(a,1); a[0]=41; return a[0]+1;"),42);
  assert.equal(m.interpret(m.parseSource(
    "return 9223372036854775807;")).valueStr,"9223372036854775807");
  assert.equal(m.interpret(m.parseSource(
    "return -9223372036854775808;")).valueStr,"-9223372036854775808");
  // stdlib through syntax
  const p=m.parseSource("return std_gcd(-48,36)+std_clamp(99,0,10);",{stdlib:true});
  assert.equal(m.interpret(p).value,22);
  assert.equal((await m.runWasm(p)).value,22);
});

test("S3 syntax refusals with line:col >=12",()=>{
  const bad=['let x = "unterminated;','let x = 1','return (1+2;','return 1 }',
    "fn f(x){ return x; } fn f(y){ return y; } return f(1);",
    "let __x = 1; return __x;","let while = 1; return 1;",
    'return "\\ud800";',"return 0123;","return 1 & 2;",
    "fn len(x){ return x; } return 1;","return len(1,2);",
    "while(true){ return 1;","return @;","fn f(x,x){ return x; } return f(1,2);",
    "","fn f(x){ return x; }"];
  for(const b of bad) assert.throws(()=>m.parseSource(b),/syntax:.*@\d+:\d+/,b);
  assert.throws(()=>m.parseSource("return "+"(".repeat(300)+"1"+")".repeat(300)+";"),
    /syntax:too_deep/);
  assert.throws(()=>m.parseSource("//"+"x".repeat(300000)+"\nreturn 1;"),
    /syntax:source_too_large/);
  // controls: good source parses
  assert.ok(m.parseSource("return 1;").main.length===1);
});

test("S4 guarded syntax: good runs, held/mismatch/error never run",async()=>{
  const src="return 6*7;";
  const law=(act,bind)=>`ASL [source: creator]\nGOAL [g]\nHOLD [secret]\nACT [${act} bind:${bind}]\nVERIFY [ok]\nREPORT [proof: hash]`;
  assert.equal((await m.runSyntax(law("compute",m.bindForSource(src)),src)).value,42);
  assert.equal((await m.runSyntax(law("use SECRETKey",m.bindForSource(src)),src)).ran,false);
  assert.equal((await m.runSyntax(law("compute",m.bindForSource("return 1;")),src)).ran,false);
  const err=await m.runSyntax(law("compute","0".repeat(16)),"return 1+;");
  assert.equal(err.ran,false); assert.match(err.why,/syntax:/);
  // whitespace variant of same source still authorized by same law
  assert.equal((await m.runSyntax(law("compute",m.bindForSource(src)),
    "  return   6 * 7 ; // answer\n")).value,42);
});
