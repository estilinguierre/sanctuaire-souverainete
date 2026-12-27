import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asRole, createDb, IDS } from "./helpers/pg";

let db: PGlite;
beforeAll(async () => {
  db = await createDb();
});
afterAll(async () => {
  await db.close();
});

const stockOf = async (id: string) =>
  (await db.query<{ quantite_depot: number }>(`SELECT quantite_depot FROM catalog WHERE id=$1`, [id])).rows[0]!
    .quantite_depot;

const move = (action: string, items: Array<{ material_id: string; qty: number }>, tenant: string = IDS.tenant) =>
  db.query<{ r: unknown }>(`SELECT apply_stock_movement($1,$2,$3,$4,$5::jsonb,$6) AS r`, [
    tenant,
    IDS.chantierMartin,
    null,
    action,
    JSON.stringify(items),
    "test",
  ]);

describe("migrations + seed", () => {
  it("s'appliquent de bout en bout et la seed est chargée", async () => {
    const c = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM catalog`);
    expect(c.rows[0]!.n).toBeGreaterThanOrEqual(12);
    const ch = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM chantiers WHERE status='actif'`);
    expect(ch.rows[0]!.n).toBe(2);
  });

  it("search_text est alimenté sans accents (trigger)", async () => {
    const r = await db.query<{ search_text: string }>(`SELECT search_text FROM catalog WHERE id=$1`, [IDS.ipn]);
    expect(r.rows[0]!.search_text).toContain("profile en i");
    expect(r.rows[0]!.search_text).toContain("ipn");
  });
});

describe("apply_stock_movement (atomique)", () => {
  it("IN puis OUT mettent à jour le stock et journalisent les mouvements", async () => {
    const before = await stockOf(IDS.vanne);
    await move("IN", [{ material_id: IDS.vanne, qty: 3 }]);
    expect(await stockOf(IDS.vanne)).toBe(before + 3);
    const out = await move("OUT", [{ material_id: IDS.vanne, qty: 2 }]);
    expect(await stockOf(IDS.vanne)).toBe(before + 1);

    const result = out.rows[0]!.r as Array<{ nom: string; stock_apres: number; qty: number }>;
    expect(result[0]).toMatchObject({ qty: 2, stock_apres: before + 1 });

    const mv = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM stock_movements WHERE catalog_id=$1`,
      [IDS.vanne]
    );
    expect(mv.rows[0]!.n).toBe(2);
  });

  it("signale l'alerte quand le stock passe sous le seuil", async () => {
    const cur = await stockOf(IDS.ipn); // seuil = 3
    const r = await move("OUT", [{ material_id: IDS.ipn, qty: cur - 2 }]);
    const row = (r.rows[0]!.r as Array<{ alerte_stock: boolean; stock_apres: number }>)[0]!;
    expect(row.stock_apres).toBe(2);
    expect(row.alerte_stock).toBe(true);
  });

  it("refuse un stock insuffisant ET annule tout le lot (atomicité)", async () => {
    const okBefore = await stockOf(IDS.boulon12);
    const koBefore = await stockOf(IDS.boulon16);
    await expect(
      move("OUT", [
        { material_id: IDS.boulon12, qty: 1 }, // aurait réussi seul
        { material_id: IDS.boulon16, qty: koBefore + 100 }, // échoue
      ])
    ).rejects.toThrow(/INSUFFICIENT_STOCK/);
    expect(await stockOf(IDS.boulon12)).toBe(okBefore); // rollback du 1er article
    expect(await stockOf(IDS.boulon16)).toBe(koBefore);
  });

  it("refuse un matériau d'un autre tenant et un chantier d'un autre tenant", async () => {
    const other = (
      await db.query<{ id: string }>(`INSERT INTO tenants (nom) VALUES ('Autre société') RETURNING id`)
    ).rows[0]!.id;
    await expect(move("IN", [{ material_id: IDS.vanne, qty: 1 }], other)).rejects.toThrow(/CHANTIER_NOT_FOUND/);

    const otherChantier = (
      await db.query<{ id: string }>(`INSERT INTO chantiers (tenant_id, nom) VALUES ($1,'X') RETURNING id`, [other])
    ).rows[0]!.id;
    await expect(
      db.query(`SELECT apply_stock_movement($1,$2,NULL,'IN',$3::jsonb,NULL)`, [
        other,
        otherChantier,
        JSON.stringify([{ material_id: IDS.vanne, qty: 1 }]),
      ])
    ).rejects.toThrow(/MATERIAL_NOT_FOUND/);
  });

  it("rejette une action invalide", async () => {
    await expect(move("DROP", [{ material_id: IDS.vanne, qty: 1 }])).rejects.toThrow(/INVALID_ACTION/);
  });

  it("n'est pas appelable depuis le navigateur (anon / authenticated), seulement service_role", async () => {
    const call = () => move("IN", [{ material_id: IDS.vanne, qty: 1 }]);
    await expect(asRole(db, "anon", {}, call)).rejects.toThrow(/permission denied/i);
    await expect(asRole(db, "authenticated", { sub: crypto.randomUUID() }, call)).rejects.toThrow(
      /permission denied/i
    );
    await expect(asRole(db, "service_role", {}, call)).resolves.toBeDefined();
  });
});

describe("RLS multi-tenant", () => {
  it("un utilisateur ne voit que les chantiers de son tenant", async () => {
    const other = (
      await db.query<{ id: string }>(`INSERT INTO tenants (nom) VALUES ('Concurrent') RETURNING id`)
    ).rows[0]!.id;
    await db.query(`INSERT INTO chantiers (tenant_id, nom) VALUES ($1,'Secret concurrent')`, [other]);

    const mine = await asRole(
      db,
      "authenticated",
      { sub: crypto.randomUUID(), app_metadata: { tenant_id: IDS.tenant } },
      () => db.query<{ nom: string }>(`SELECT nom FROM chantiers`)
    );
    expect(mine.rows.length).toBe(2);
    expect(mine.rows.map((r) => r.nom)).not.toContain("Secret concurrent");

    const nobody = await asRole(db, "anon", {}, () => db.query(`SELECT * FROM chantiers`));
    expect(nobody.rows.length).toBe(0);
  });
});

describe("création d'utilisateur depuis auth.users", () => {
  it("crée la ligne métier avec tenant + rôle issus de app_metadata", async () => {
    const id = crypto.randomUUID();
    await db.query(`INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES ($1,'chef@demo.fr',$2::jsonb)`, [
      id,
      JSON.stringify({ tenant_id: IDS.tenant, role: "chef_chantier" }),
    ]);
    const u = await db.query<{ tenant_id: string; role: string }>(`SELECT tenant_id, role FROM users WHERE id=$1`, [id]);
    expect(u.rows[0]).toEqual({ tenant_id: IDS.tenant, role: "chef_chantier" });
  });

  it("ramène un rôle inconnu à 'employe' (pas d'élévation de privilège)", async () => {
    const id = crypto.randomUUID();
    await db.query(`INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES ($1,'x@demo.fr',$2::jsonb)`, [
      id,
      JSON.stringify({ tenant_id: IDS.tenant, role: "superadmin" }),
    ]);
    const u = await db.query<{ role: string }>(`SELECT role FROM users WHERE id=$1`, [id]);
    expect(u.rows[0]!.role).toBe("employe");
  });

  it("ne crée rien sans tenant valide, sans faire échouer l'inscription", async () => {
    const noTenant = crypto.randomUUID();
    const badTenant = crypto.randomUUID();
    await db.query(`INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES ($1,'a@demo.fr','{}')`, [noTenant]);
    await db.query(`INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES ($1,'b@demo.fr',$2::jsonb)`, [
      badTenant,
      JSON.stringify({ tenant_id: "pas-un-uuid" }),
    ]);
    const r = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM users WHERE id = ANY($1::uuid[])`, [
      `{${noTenant},${badTenant}}`,
    ]);
    expect(r.rows[0]!.n).toBe(0);
  });
});

describe("check_rate_limit (migration 005)", () => {
  const hit = async (key: string, limit = 3, window = 60) =>
    (await db.query<{ r: { allowed: boolean; remaining: number; retry_after: number } }>(
      `SELECT check_rate_limit($1,$2,$3) AS r`,
      [key, limit, window]
    )).rows[0]!.r;

  it("autorise jusqu'à la limite puis refuse, avec un retry_after cohérent", async () => {
    const out = [];
    for (let i = 0; i < 5; i++) out.push(await hit("t:basic"));
    expect(out.map((r) => r.allowed)).toEqual([true, true, true, false, false]);
    expect(out.map((r) => r.remaining)).toEqual([2, 1, 0, 0, 0]);
    expect(out[3]!.retry_after).toBeGreaterThanOrEqual(1);
    expect(out[3]!.retry_after).toBeLessThanOrEqual(60);
  });

  it("les clés sont indépendantes (un utilisateur ne consomme pas le quota d'un autre)", async () => {
    for (let i = 0; i < 4; i++) await hit("t:user-a");
    expect((await hit("t:user-a")).allowed).toBe(false);
    expect((await hit("t:user-b")).allowed).toBe(true);
  });

  it("repart à zéro à la fenêtre suivante", async () => {
    expect((await hit("t:window", 1, 1)).allowed).toBe(true);
    expect((await hit("t:window", 1, 1)).allowed).toBe(false);
    await new Promise((r) => setTimeout(r, 1100));
    expect((await hit("t:window", 1, 1)).allowed).toBe(true);
  });

  it("exactement `limit` appels passent sous charge concurrente", async () => {
    const results = await Promise.all(Array.from({ length: 20 }, () => hit("t:burst", 5)));
    expect(results.filter((r) => r.allowed)).toHaveLength(5);
  });

  it.each([
    ["clé vide", ["", 3, 60]],
    ["limite nulle", ["k", 0, 60]],
    ["fenêtre nulle", ["k", 3, 0]],
    ["clé démesurée", ["x".repeat(201), 3, 60]],
  ])("rejette des paramètres invalides (%s)", async (_l, args) => {
    await expect(db.query(`SELECT check_rate_limit($1,$2,$3)`, args as unknown[])).rejects.toThrow(/INVALID_RATE_LIMIT/);
  });

  it("purge uniquement les compteurs de plus de 2 jours", async () => {
    await db.query(`INSERT INTO rate_limits VALUES ('t:old', now() - interval '3 days', 9), ('t:recent', now() - interval '1 day', 9)`);
    const purged = (await db.query<{ n: number }>(`SELECT purge_rate_limits() AS n`)).rows[0]!.n;
    expect(purged).toBeGreaterThanOrEqual(1);
    const left = await db.query<{ key: string }>(`SELECT key FROM rate_limits WHERE key IN ('t:old','t:recent')`);
    expect(left.rows.map((r) => r.key)).toEqual(["t:recent"]);
  });

  it("inaccessible depuis le navigateur : fonction refusée à anon/authenticated, table illisible", async () => {
    const call = () => db.query(`SELECT check_rate_limit('x', 1, 60)`);
    await expect(asRole(db, "anon", {}, call)).rejects.toThrow(/permission denied/i);
    await expect(asRole(db, "authenticated", { sub: crypto.randomUUID() }, call)).rejects.toThrow(/permission denied/i);
    const rows = await asRole(db, "authenticated", { sub: crypto.randomUUID() }, () => db.query(`SELECT * FROM rate_limits`));
    expect(rows.rows).toHaveLength(0); // RLS sans policy
    await expect(asRole(db, "service_role", {}, call)).resolves.toBeDefined();
  });
});
