// Database layer: uses Neon Postgres when DATABASE_URL is set,
// otherwise falls back to an in-process PGlite (Postgres in WASM) for local dev.
type Row = Record<string, unknown>;
type QueryFn = (text: string, params?: unknown[]) => Promise<Row[]>;

let queryFn: QueryFn | null = null;
let ready: Promise<void> | null = null;

async function init(schema: string) {
  if (process.env.DATABASE_URL) {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(process.env.DATABASE_URL);
    queryFn = async (text, params = []) => (await sql.query(text, params)) as Row[];
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const g = globalThis as unknown as { __pglite?: InstanceType<typeof PGlite> };
    g.__pglite ??= new PGlite();
    const pg = g.__pglite;
    queryFn = async (text, params = []) => (await pg.query<Row>(text, params)).rows;
  }
  for (const stmt of schema.split(";").map((s) => s.trim()).filter(Boolean)) {
    await queryFn(stmt);
  }
}

export function createDb(schema: string) {
  return async function query<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
    ready ??= init(schema);
    await ready;
    return (await queryFn!(text, params)) as T[];
  };
}
