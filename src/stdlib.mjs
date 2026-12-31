// R4 stdlib organ — pure functions as ordinary AST funcs (no magic,
// no host effects: no fs/net/clock). Same AST => interp==wasm by
// construction, differential-tested anyway. Merge via withStdlib();
// name collision with user funcs refused, never silently shadowed.
import { num, vr, bin, call, get, len, let_, set, while_, if_, ret, trap } from "./ast.mjs";
import { canonicalProgram } from "./binding.mjs";
const v=vr, n=num;
export const STDLIB = {
  std_min:{params:["a","b"],body:[if_(bin("<",v("a"),v("b")),[ret(v("a"))]),ret(v("b"))]},
  std_max:{params:["a","b"],body:[if_(bin(">",v("a"),v("b")),[ret(v("a"))]),ret(v("b"))]},
  std_abs:{params:["a"],body:[if_(bin("<",v("a"),n(0)),[ret(bin("-",n(0),v("a")))]),ret(v("a"))]},
  std_sign:{params:["a"],body:[if_(bin("<",v("a"),n(0)),[ret(n(-1))]),
    if_(bin(">",v("a"),n(0)),[ret(n(1))]),ret(n(0))]},
  std_clamp:{params:["x","lo","hi"],body:[
    if_(bin(">",v("lo"),v("hi")),[ret(trap("clamp_lo_gt_hi"))]),
    ret(call("std_min",call("std_max",v("x"),v("lo")),v("hi")))]},
  std_gcd:{params:["a","b"],body:[
    set("a",call("std_abs",v("a"))), set("b",call("std_abs",v("b"))),
    while_(bin("!=",v("b"),n(0)),[let_("t",v("b")),set("b",bin("%",v("a"),v("b"))),set("a",v("t"))]),
    ret(v("a"))]},
  std_powi:{params:["base","e"],body:[
    if_(bin("<",v("e"),n(0)),[ret(trap("powi_negative_exp"))]),
    let_("r",n(1)),
    while_(bin(">",v("e"),n(0)),[set("r",bin("*",v("r"),v("base"))),set("e",bin("-",v("e"),n(1)))]),
    ret(v("r"))]},
  std_sum:{params:["a"],body:[let_("s",n(0)),let_("i",n(0)),
    while_(bin("<",v("i"),len("a")),[set("s",bin("+",v("s"),get("a",v("i")))),
      set("i",bin("+",v("i"),n(1)))]),ret(v("s"))]},
  std_countpos:{params:["a"],body:[let_("c",n(0)),let_("i",n(0)),
    while_(bin("<",v("i"),len("a")),[
      if_(bin(">",get("a",v("i")),n(0)),[set("c",bin("+",v("c"),n(1)))]),
      set("i",bin("+",v("i"),n(1)))]),ret(v("c"))]},
  std_maxarr:{params:["a"],body:[
    if_(bin("==",len("a"),n(0)),[ret(trap("maxarr_empty"))]),
    let_("m",get("a",n(0))),let_("i",n(1)),
    while_(bin("<",v("i"),len("a")),[
      if_(bin(">",get("a",v("i")),v("m")),[set("m",get("a",v("i")))]),
      set("i",bin("+",v("i"),n(1)))]),ret(v("m"))]},
  std_contains:{params:["a","x"],body:[let_("i",n(0)),
    while_(bin("<",v("i"),len("a")),[
      if_(bin("==",get("a",v("i")),v("x")),[ret(n(1))]),
      set("i",bin("+",v("i"),n(1)))]),ret(n(0))]},
};
export function withStdlib(program){
  const funcs={...(program.funcs||{})};
  for(const [name,fn] of Object.entries(STDLIB)){
    if(Object.hasOwn(funcs,name)){
      // idempotent re-merge of identical stdlib ok; anything else refused
      let same=false; try{ same=canonicalProgram(funcs[name])===canonicalProgram(fn); }
      catch{ same=false; } // BigInt bodies: collision, not TypeError
      if(same) continue;
      throw new Error(`stdlib_collision:${name}`);
    }
    funcs[name]=structuredClone(fn); // never share mutable AST across programs
  }
  return {...program, funcs};
}
export const STDLIB_NAMES = Object.keys(STDLIB);
