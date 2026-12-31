// O3 ownership organ — Blood lessons: move/view/mut/linear.
// Views are read-only, transitive (view of view counts on root),
// endview ends usability; consume/move/mutate refuse while any view
// live; name reuse (let or view) refused; linear consumed exactly
// once, never after move, clone of linear refused.
export function checkOwnership(ops){
  if(!Array.isArray(ops)) return {verdict:"REFUSED",why:"ops_not_array"};
  const st=new Map(); // name->{moved,views:Set,linear,consumed,viewOf,ended}
  const refuse=(why,o)=>({verdict:"REFUSED",why,at:o?.name});
  const root=n=>{ let cur=n; const seen=new Set();
    while(st.get(cur)?.viewOf && !seen.has(cur)){ seen.add(cur); cur=st.get(cur).viewOf; }
    return cur; };
  for(const o of ops){
    if(!o||typeof o.op!=="string") return refuse("unknown_op",o);
    if(typeof o.name!=="string"||!o.name) return refuse("name_required",o);
    if(o.op==="let"||o.op==="view"){
      if(st.has(o.name)) return refuse("redeclare_erases_state",o);
      if(o.op==="let"){ st.set(o.name,{moved:false,views:new Set(),linear:!!o.linear,consumed:false}); continue; }
      if(!st.has(o.of)) return refuse("undeclared",o);
      const r=root(o.of), rs=st.get(r), src=st.get(o.of);
      if(src.ended) return refuse("view_of_ended_view",o);
      if(rs.moved||src.moved) return refuse("view_of_moved",o);
      if(rs.consumed) return refuse("view_of_consumed",o);
      rs.views.add(o.name);
      st.set(o.name,{moved:false,views:new Set(),linear:false,consumed:false,viewOf:o.of,ended:false});
      continue;
    }
    if(!st.has(o.name)) return refuse("undeclared",o);
    const s=st.get(o.name), r=root(o.name), rs=st.get(r);
    // any ended link in the view chain ends usability of descendants
    let chainEnded=false; { let cur=o.name; const seen=new Set();
      while(st.get(cur)&&!seen.has(cur)){ seen.add(cur);
        if(st.get(cur).ended) chainEnded=true; cur=st.get(cur).viewOf; } }
    if(chainEnded && o.op!=="endview") return refuse("use_after_endview",o);
    switch(o.op){
      case "endview": if(!s.viewOf) return refuse("endview_non_view",o);
        if(s.ended) return refuse("endview_twice",o);
        s.ended=true; rs.views.delete(o.name); break;
      case "linear": if(s.viewOf) return refuse("linear_view",o);
        if(s.moved) return refuse("linear_after_move",o);
        if(s.consumed) return refuse("use_after_consume",o);
        s.linear=true; break;
      case "move": if(s.viewOf) return refuse("move_view",o);
        if(s.moved) return refuse("use_after_move",o);
        if(s.consumed) return refuse("use_after_consume",o);
        if(s.views.size) return refuse("move_while_view_live",o);
        s.moved=true; break;
      case "mutate": if(s.viewOf) return refuse("mutate_through_view",o);
        if(s.moved) return refuse("use_after_move",o);
        if(s.consumed) return refuse("use_after_consume",o);
        if(s.views.size) return refuse("mutate_while_view_live",o); break;
      case "clone": if(s.moved||rs.moved) return refuse("use_after_move",o);
        if(s.consumed||rs.consumed) return refuse("use_after_consume",o);
        if(s.linear||rs.linear) return refuse("clone_linear",o); break;
      case "use": if(s.moved||rs.moved) return refuse("use_after_move",o);
        if(s.consumed||rs.consumed) return refuse("use_after_consume",o); break;
      case "consume": if(s.viewOf) return refuse("consume_view",o);
        if(!s.linear) return refuse("consume_non_linear",o);
        if(s.moved) return refuse("consume_after_move",o);
        if(s.consumed) return refuse("linear_consumed_twice",o);
        if(s.views.size) return refuse("consume_while_view_live",o);
        s.consumed=true; break;
      default: return refuse(`unknown_op:${o.op}`,o);
    }
  }
  for(const [n,s] of st) if(s.linear&&!s.consumed)
    return {verdict:"REFUSED",why:`linear_not_consumed:${n}`};
  return {verdict:"PERMITTED"};
}
