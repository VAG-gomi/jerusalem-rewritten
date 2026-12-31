// Shared AST (bridge contract between interpreter O5 and Wasm O6).
// Expr: num var bin(+ - * / % < <= > >= == != && ||) call get len
//       str slen sget scat seq trap   (R2 strings, R4 trap)
// Stmt: let set while if push setat return expr
export const num=v=>({t:"num",v}), vr=n=>({t:"var",n}),
  bin=(op,a,b)=>({t:"bin",op,a,b}), call=(n,...args)=>({t:"call",n,args}),
  get=(arr,i)=>({t:"get",arr,i}), len=arr=>({t:"len",arr}),
  str=v=>({t:"str",v}), slen=e=>({t:"slen",e}), sget=(e,i)=>({t:"sget",e,i}),
  scat=(a,b)=>({t:"scat",a,b}), seq=(a,b)=>({t:"seq",a,b}),
  trap=why=>({t:"trap",why:String(why||"trap")});
export const let_=(n,e)=>({t:"let",n,e}), set=(n,e)=>({t:"set",n,e}),
  arr=(n,cap=32768)=>({t:"letarr",n,cap}), push=(n,e)=>({t:"push",n,e}),
  setat=(n,i,e)=>({t:"setat",n,i,e}), while_=(c,body)=>({t:"while",c,body}),
  if_=(c,then,els=[])=>({t:"if",c,then,els}), ret=e=>({t:"return",e});
