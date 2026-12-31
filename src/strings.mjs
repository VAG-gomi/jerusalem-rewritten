// R2 strings organ — UTF-8 byte strings, same AST both routes.
// Wasm: [len:i64][bytes] in linear memory. Interp: JS string normalized
// through UTF-8 encode/decode so lone surrogates match wasm bytes exactly.
export const MAX_STR_BYTES = 262144;
const enc = new TextEncoder(), dec = new TextDecoder();
export function utf8Bytes(s){ if(typeof s!=="string") throw new Error(`str_type:${typeof s}`); return enc.encode(s); }
export function normalizeStr(s){ const b=utf8Bytes(s);
  if(b.length>MAX_STR_BYTES) throw new Error(`str_capacity:${b.length}>${MAX_STR_BYTES}`);
  return dec.decode(b); }
export function byteLen(s){ return utf8Bytes(s).length; }
export function byteAt(s,i){ const b=utf8Bytes(s);
  if(!Number.isInteger(i)||i<0||i>=b.length) throw new Error(`bounds_check str index ${i} out of bounds for len ${b.length}`);
  return b[i]; }
export function concatStr(a,b){ const r=normalizeStr(a)+normalizeStr(b);
  if(byteLen(r)>MAX_STR_BYTES) throw new Error(`str_capacity:concat>${MAX_STR_BYTES}`); return r; }
export function strEq(a,b){ return normalizeStr(a)===normalizeStr(b)?1:0; }
