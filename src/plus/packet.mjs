// Adopted v0.14.1 (owner ruling 2026-12-30) — meaning-packet / time /
// memory / abstain organ, from temporary model v0.12.0. Canonical here now.
// E13 bounds kept: hash = unkeyed consistency, NOT signature/authenticity.
// Predictor value UNKNOWN (E2 VOID) -> predictor organ abstains.

// Isomorphic SHA-256 (sync, pure JS) — same digest as node:crypto,
// so packet hashes are unchanged and the organ loads in browsers.
function sha256Hex(ascii) {
  const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  let H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const bytes = new TextEncoder().encode(ascii);
  const bitLen = bytes.length * 8;
  const padded = new Uint8Array((((bytes.length + 9 + 63) >> 6) << 6));
  padded.set(bytes); padded[bytes.length] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 4, bitLen >>> 0);
  dv.setUint32(padded.length - 8, Math.floor(bitLen / 2 ** 32));
  const w = new Uint32Array(64), rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i-15],7) ^ rotr(w[i-15],18) ^ (w[i-15] >>> 3);
      const s1 = rotr(w[i-2],17) ^ rotr(w[i-2],19) ^ (w[i-2] >>> 10);
      w[i] = (w[i-16] + s0 + w[i-7] + s1) | 0;
    }
    let [a,b,c,d,e,f,g,h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e,6) ^ rotr(e,11) ^ rotr(e,25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + w[i]) | 0;
      const S0 = rotr(a,2) ^ rotr(a,13) ^ rotr(a,22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      h=g; g=f; f=e; e=(d+t1)|0; d=c; c=b; b=a; a=(t1+t2)|0;
    }
    H = H.map((x, i) => (x + [a,b,c,d,e,f,g,h][i]) | 0);
  }
  return H.map(x => (x >>> 0).toString(16).padStart(8, "0")).join("");
}
export const VERSION = '0.15.0';
const canon = v => Array.isArray(v) ? '['+v.map(canon).join(',')+']'
  : v && typeof v==='object' ? '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}'
  : JSON.stringify(v) ?? 'null';
export const hashOf = v => sha256Hex(canon(v));

export class MindOrgan {
  constructor({envelope=['bug-hunt','adjudication','property','safety']}={}) {
    this.envelope=new Set(envelope); this.clock=0; this.memory=new Map(); this.prev='GENESIS'; this.ledger=[];
  }
  // perception -> latent packet -> memory -> wrapper(time) -> gate
  packet({kind, claim, evidence=[], unknowns=[], provenance='unknown', ttl=null, now=Date.now()}) {
    if (!this.envelope.has(kind)) return {verdict:'UNKNOWN', why:`outside declared envelope: ${kind}`, abstain:true};
    if (typeof claim!=='string'||!claim) return {verdict:'UNKNOWN', why:'claim missing', abstain:true};
    // DAG/size guard before canon expansion (raw route bound)
    const seen=new Set(); let visits=0; const stack=[evidence,unknowns];
    while(stack.length){ if(++visits>100000) return {verdict:'UNKNOWN',why:'packet evidence oversized/DAG',abstain:true};
      const v=stack.pop(); if(!v||typeof v!=='object') continue;
      for(const k of Object.keys(v)) stack.push(v[k]); }
    const body={kind,claim,evidence,unknowns,provenance,tick:++this.clock,wall:now,ttl,prev:this.prev};
    const hash=hashOf(body); const p={...body,hash};
    this.prev=hash; this.memory.set(hash,p); this.ledger.push({tick:p.tick,hash,kind});
    return {verdict:'PACKET', packet:p};
  }
  verify(p){ if(!p||typeof p!=='object') return false; const {hash,...body}=p; return hashOf(body)===hash; }
  retrieve(hash, now=Date.now()){ // memory: retrieve = reconstruct + verify + staleness
    const p=this.memory.get(hash); if(!p) return {verdict:'UNKNOWN',why:'not in memory',abstain:true};
    if(!this.verify(p)) return {verdict:'UNKNOWN',why:'hash mismatch (consistency only, not authenticity)',abstain:true};
    if(p.ttl!=null && now-p.wall>p.ttl) return {verdict:'UNKNOWN',why:'stale packet expired (time wrapper)',abstain:true,packet:p};
    return {verdict:'RECALLED',packet:p};
  }
  predict(){ return {verdict:'UNKNOWN',why:'predictor value UNKNOWN (E2 VOID) — abstain, name not earned',abstain:true}; }
}
