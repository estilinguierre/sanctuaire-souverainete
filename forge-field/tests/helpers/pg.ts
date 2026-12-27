// Vrai Postgres (PGlite, WASM) pour tester les migrations, le RLS et la fonction de stock atomique.
// On simule uniquement ce que Supabase fournit : rôles, schéma auth, auth.jwt()/auth.uid().

import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(__dirname, "../../supabase");
const sql = (rel: string) => readFileSync(path.join(root, rel), "utf8");

export const SUPABASE_STUBS = `
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE ROLE service_role NOLOGIN BYPASSRLS;
  CREATE SCHEMA auth;
  CREATE TABLE auth.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT,
    raw_app_meta_data JSONB DEFAULT '{}'::JSONB
  );
  CREATE FUNCTION auth.jwt() RETURNS JSONB LANGUAGE sql STABLE AS
    $$ SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), ''), '{}')::JSONB $$;
  CREATE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS
    $$ SELECT NULLIF(auth.jwt() ->> 'sub', '')::UUID $$;
  GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
`;

export const IDS = {
  tenant: "00000000-0000-4000-8000-000000000001",
  chantierMartin: "00000000-0000-4000-8000-0000000000c1",
  chantierLegrand: "00000000-0000-4000-8000-0000000000c2",
  vanne: "00000000-0000-4000-8000-0000000000a6",
  ipn: "00000000-0000-4000-8000-0000000000a1",
  boulon12: "00000000-0000-4000-8000-0000000000a7",
  boulon16: "00000000-0000-4000-8000-0000000000a8",
} as const;

/** Base fraîche : stubs Supabase → migrations 001..005 → (optionnel) seed. */
export async function createDb(opts: { seed?: boolean } = {}): Promise<PGlite> {
  const db = new PGlite({ extensions: { pg_trgm, pgcrypto, unaccent } });
  await db.exec(SUPABASE_STUBS);
  for (const f of [
    "migrations/001_core_schema.sql",
    "migrations/002_rls_policies.sql",
    "migrations/003_atomic_stock.sql",
    "migrations/004_users_search_rates.sql",
    "migrations/005_rate_limit.sql",
  ]) {
    await db.exec(sql(f));
  }
  // Comme Supabase : les rôles API ont des droits de table, le RLS fait le tri.
  await db.exec(`GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;`);
  if (opts.seed !== false) await db.exec(sql("seed.sql"));
  return db;
}

/** Exécute `fn` sous le rôle `role` avec les claims JWT donnés (comme PostgREST). */
export async function asRole<T>(
  db: PGlite,
  role: "anon" | "authenticated" | "service_role",
  claims: Record<string, unknown>,
  fn: () => Promise<T>
): Promise<T> {
  await db.exec(`SET ROLE ${role}`);
  await db.query(`SELECT set_config('request.jwt.claims', $1, false)`, [JSON.stringify(claims)]);
  try {
    return await fn();
  } finally {
    await db.exec(`RESET ROLE`);
    await db.query(`SELECT set_config('request.jwt.claims', '', false)`);
  }
}
