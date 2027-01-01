// TypeScript declarations for the Jerusalem Rewritten library
// API (host/host.mjs). Semantics live in the Blood/Wasm engine;
// these types describe the plain-data protocol shapes only.
export type JsonValue =
  | null | boolean | number | string
  | JsonValue[] | { [key: string]: JsonValue };

export interface EngineResult {
  ok?: boolean;
  error?: string;
  status?: string;
  reason?: string | null;
  verdict?: string;
  [key: string]: unknown;
}

export declare function loadEngine(
  wasmPath?: string): Promise<WebAssembly.Instance>;
export declare function call(
  command: string, payload?: string,
  outCapHint?: number): Promise<EngineResult>;
export declare function version(): Promise<EngineResult>;
export declare function laws(text: string): Promise<EngineResult>;
export declare function bind(
  source: string, stdlib?: boolean): Promise<EngineResult>;
export declare function evalSource(
  source: string,
  opts?: Record<string, unknown>): Promise<EngineResult>;
export declare function run(
  arg: Record<string, unknown>): Promise<EngineResult>;
export declare function adjudicate(
  claim: Record<string, unknown>): Promise<EngineResult>;
export declare function hunt(
  input: Record<string, unknown>): Promise<EngineResult>;
export declare function controls(): Promise<EngineResult>;
export declare function plus(
  arg: Record<string, unknown>): Promise<EngineResult>;
export declare function compile(
  source: string,
  opts?: Record<string, unknown>): Promise<EngineResult>;
export declare function buildElf(
  source: string,
  opts?: Record<string, unknown>): Promise<EngineResult>;
export declare function buildPe(
  source: string,
  opts?: Record<string, unknown>): Promise<EngineResult>;
export declare function buildNative(
  source: string,
  opts?: Record<string, unknown>): Promise<EngineResult>;
export declare function compileRun(
  source: string,
  opts?: Record<string, unknown>): Promise<EngineResult>;

export declare const CANONICAL_CAPABILITIES: readonly string[];
export type ToolFn = (
  args: string[],
  ctx: { memory: Record<string, string>; held: string[] },
) => unknown;
export declare function validateCapabilities(
  capabilities: unknown): string[] | null;
export declare function classifyTool(
  fn: ToolFn, capabilities: string[]): ToolFn;
export declare const demoTools: Record<string, ToolFn>;
export declare function fileTools(
  dir: string): Record<string, ToolFn>;
export declare function clockTools(
  now?: () => Date): Record<string, ToolFn>;

export interface RunProgramOptions {
  modules?: Record<string, string>;
  tools?: Record<string, ToolFn>;
  delegates?: Record<string, ToolFn>;
  demoTools?: boolean;
  jepaWeights?: Record<string, unknown>;
  maxSteps?: number;
  timeoutMs?: number;
}
export declare function runProgram(
  text: string, opts?: RunProgramOptions): Promise<EngineResult>;
export declare function debugProgram(
  text: string, opts?: RunProgramOptions): Promise<EngineResult>;

export interface Repl {
  feed(line: string): Promise<EngineResult | { waiting: true }>;
  reset(): void;
}
export declare function createRepl(opts?: RunProgramOptions): Repl;

export interface TypeCheckResult {
  ok: boolean;
  types: Record<string, string>;
  elem?: Record<string, string>;
  shapes?: Record<string, Record<string, string>>;
  interfaces?: Record<string, Record<string, string>>;
  errors: string[];
}
export declare function checkTypes(
  text: string): Promise<TypeCheckResult>;

export declare function replaceLoneSurrogates(text: unknown): string;
