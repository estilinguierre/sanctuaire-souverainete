// Faux client Supabase : enregistre chaque requête (table, opération, chaîne d'appels)
// et répond via des handlers par "table.opération". Aucune base requise.

export interface RecordedCall {
  table: string;
  op: "select" | "insert" | "update" | "delete";
  steps: Array<{ m: string; args: unknown[] }>;
}
export interface DbResult {
  data?: unknown;
  error?: { message: string } | null;
}
type Handler = (call: RecordedCall) => DbResult | Promise<DbResult>;
type RpcHandler = (args: Record<string, unknown>) => DbResult | Promise<DbResult>;

const WRITE_OPS = new Set(["insert", "update", "delete", "upsert"]);

export function createFakeSupabase() {
  const calls: RecordedCall[] = [];
  const rpcCalls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const handlers = new Map<string, Handler>();
  const rpcHandlers = new Map<string, RpcHandler>();

  const client = {
    from(table: string) {
      const call: RecordedCall = { table, op: "select", steps: [] };
      let opLocked = false;
      calls.push(call);
      const chain: unknown = new Proxy(
        {},
        {
          get(_t, prop: string) {
            if (prop === "then") {
              return (resolve: (v: DbResult) => unknown, reject: (e: unknown) => unknown) =>
                Promise.resolve(handlers.get(`${table}.${call.op}`)?.(call) ?? { data: null, error: null }).then(
                  (r) => resolve({ data: r.data ?? null, error: r.error ?? null }),
                  reject
                );
            }
            return (...args: unknown[]) => {
              call.steps.push({ m: prop, args });
              if (!opLocked && WRITE_OPS.has(prop)) {
                call.op = prop === "upsert" ? "insert" : (prop as RecordedCall["op"]);
                opLocked = true;
              }
              return chain;
            };
          },
        }
      );
      return chain;
    },
    async rpc(fn: string, args: Record<string, unknown>) {
      rpcCalls.push({ fn, args });
      const r = (await rpcHandlers.get(fn)?.(args)) ?? { data: null, error: null };
      return { data: r.data ?? null, error: r.error ?? null };
    },
  };

  return {
    client,
    calls,
    rpcCalls,
    on: (key: string, h: Handler) => void handlers.set(key, h),
    onRpc: (fn: string, h: RpcHandler) => void rpcHandlers.set(fn, h),
    reset() {
      calls.length = 0;
      rpcCalls.length = 0;
      handlers.clear();
      rpcHandlers.clear();
    },
    /** Appels enregistrés pour "table.op". */
    find: (table: string, op: RecordedCall["op"]) => calls.filter((c) => c.table === table && c.op === op),
  };
}

export const fakeDb = createFakeSupabase();

/** Arguments du premier appel de méthode `m` dans la chaîne (ex: eq, ilike, insert). */
export const stepArgs = (c: RecordedCall, m: string): unknown[][] =>
  c.steps.filter((s) => s.m === m).map((s) => s.args);
