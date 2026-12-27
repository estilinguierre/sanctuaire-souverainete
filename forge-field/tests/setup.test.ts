import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { runChecks, format } from "../scripts/doctor.mjs";
import { parseEnv, isPlaceholder } from "../scripts/lib/env.mjs";
import { buildSetupSql } from "../scripts/build-sql.mjs";
import { SUPABASE_STUBS } from "./helpers/pg";

type Check = { level: "ok" | "warn" | "fail"; msg: string; fix?: string };

describe("setup-complet.sql (le fichier que l'utilisateur colle dans Supabase)", () => {
  it("est à jour par rapport aux migrations et à la seed (sinon : npm run build-sql)", () => {
    const onDisk = readFileSync(path.resolve(__dirname, "../supabase/setup-complet.sql"), "utf8");
    expect(onDisk).toBe(buildSetupSql());
  });

  it("s'exécute d'un seul bloc sur une base neuve et charge la démo", async () => {
    const db = new PGlite({ extensions: { pg_trgm, pgcrypto, unaccent } });
    await db.exec(SUPABASE_STUBS);
    await db.exec(buildSetupSql());
    const n = await db.query<{ t: number; c: number; r: boolean }>(
      `SELECT (SELECT count(*) FROM tenants)::int AS t, (SELECT count(*) FROM catalog)::int AS c,
              (check_rate_limit('x',5,60) ->> 'allowed')::boolean AS r`
    );
    expect(n.rows[0]).toEqual({ t: 1, c: 13, r: true });
    await db.close();
  });
});

describe("parseEnv / isPlaceholder", () => {
  it("lit clés, guillemets, commentaires et fins de ligne Windows", () => {
    const env = parseEnv('# c\r\nA=1\r\nB="deux mots"\r\nC=3 # note\r\n\r\nD=\r\nsansegal\r\n');
    expect(env).toEqual({ A: "1", B: "deux mots", C: "3", D: "" });
  });
  it.each([
    ["https://your-project.supabase.co", true],
    ["sk-ant-...", true],
    ["eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...", true],
    ["", true],
    [undefined, true],
    ["https://abcd.supabase.co", false],
    ["sk-ant-api03-vraiecle", false],
  ])("%s → placeholder=%s", (v, expected) => expect(isPlaceholder(v)).toBe(expected));
});

// ── faux serveur HTTP pour le doctor
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
function fakeFetch(opts: Partial<{ rest: number; tenants: unknown[]; col: number; rpc: number; users: unknown[]; anthropic: number; models: string[] | "down" }> = {}) {
  const o = { rest: 200, tenants: [{ id: "t", nom: "Atelier Démo" }], col: 200, rpc: 200, users: [{ id: "u" }], anthropic: 200, models: ["hermes3:latest"], ...opts };
  return (async (url: string) => {
    if (url.includes("/rest/v1/tenants")) return o.rest === 200 ? json(o.tenants) : json({}, o.rest);
    if (url.includes("select=search_text")) return json([], o.col);
    if (url.includes("/rpc/check_rate_limit")) return json({ allowed: true }, o.rpc);
    if (url.includes("/auth/v1/admin/users")) return json({ users: o.users });
    if (url.includes("api.anthropic.com")) return json({}, o.anthropic);
    if (url.endsWith("/models")) {
      if (o.models === "down") throw new TypeError("fetch failed");
      return json({ data: o.models.map((id) => ({ id })) });
    }
    throw new Error(`URL inattendue ${url}`);
  }) as unknown as typeof fetch;
}
const GOOD = { NEXT_PUBLIC_SUPABASE_URL: "https://abcd.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-ok", SUPABASE_SERVICE_ROLE_KEY: "svc-ok", ANTHROPIC_API_KEY: "sk-ant-ok", OPENAI_API_KEY: "sk-ok" };
const run = (env: Record<string, string>, fetchImpl = fakeFetch(), extra = {}): Promise<Check[]> =>
  runChecks({ env, envFiles: [".env.local"], fetchImpl, ...extra });
const fails = (r: Check[]) => r.filter((x) => x.level === "fail");

describe(".env.example (ce que l'utilisateur copie)", () => {
  const env = parseEnv(readFileSync(path.resolve(__dirname, "../.env.example"), "utf8"));
  const lines = readFileSync(path.resolve(__dirname, "../.env.example"), "utf8").split(/\r?\n/);

  it("une seule ligne LLM_PROVIDER active, et c'est le mode cloud (régression : openai_compat était actif par erreur)", () => {
    expect(lines.filter((l) => /^LLM_PROVIDER=/.test(l))).toEqual(["LLM_PROVIDER=anthropic"]);
    expect(env["LLM_PROVIDER"]).toBe("anthropic");
  });

  it("aucune variable définie deux fois (le gagnant dépend de l'outil → comportement imprévisible)", () => {
    const keys = lines.filter((l) => /^[A-Z_]+=/.test(l)).map((l) => l.split("=")[0]);
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
  });

  it("toutes les valeurs d'exemple sont reconnues comme « à remplacer » par le doctor", () => {
    for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "ANTHROPIC_API_KEY"])
      expect(isPlaceholder(env[k]), k).toBe(true);
  });
});

describe("clés Supabase nouvelle génération", () => {
  it("sb_secret_… : header apikey seul (pas de Bearer, ce n'est pas un JWT) ; JWT classique : les deux", async () => {
    const seen: Array<Record<string, string>> = [];
    const spy = (async (url: string, init?: { headers?: Record<string, string> }) => {
      if (url.includes("supabase.co")) seen.push(init?.headers ?? {});
      return fakeFetch()(url, init as never);
    }) as unknown as typeof fetch;
    await run({ ...GOOD, SUPABASE_SERVICE_ROLE_KEY: "sb_secret_abc" }, spy);
    expect(seen.length).toBeGreaterThan(0);
    for (const h of seen) { expect(h["apikey"]).toBe("sb_secret_abc"); expect(h["Authorization"]).toBeUndefined(); }

    seen.length = 0;
    await run({ ...GOOD, SUPABASE_SERVICE_ROLE_KEY: "eyJhbGciOi.payload.sig" }, spy);
    for (const h of seen) expect(h["Authorization"]).toBe("Bearer eyJhbGciOi.payload.sig");
  });
});

describe("doctor", () => {
  it("tout est prêt : aucun échec ni alerte", async () => {
    const r = await run(GOOD);
    expect(r.filter((x) => x.level !== "ok")).toEqual([]);
    expect(format(r)).toContain("npm run dev");
  });

  it("Node trop ancien / dépendances absentes / pas de .env.local", async () => {
    const r = await runChecks({ env: GOOD, envFiles: [], nodeVersion: "16.20.0", hasModules: false, fetchImpl: fakeFetch() });
    expect(fails(r).map((x) => x.fix).join(" ")).toMatch(/nodejs\.org/);
    expect(fails(r).map((x) => x.fix).join(" ")).toMatch(/npm install/);
    expect(r.find((x) => x.level === "warn")!.fix).toMatch(/copy \.env\.example/);
  });

  it("valeurs d'exemple non remplacées → liste précise des variables à remplir", async () => {
    const r = await run({ NEXT_PUBLIC_SUPABASE_URL: "https://your-project.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "eyJ...", SUPABASE_SERVICE_ROLE_KEY: "", ANTHROPIC_API_KEY: "sk-ant-..." });
    const f = fails(r);
    expect(f[0]!.msg).toContain("NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY");
    expect(f.some((x) => x.msg.includes("ANTHROPIC_API_KEY"))).toBe(true);
  });

  it("clé service_role refusée → explique la confusion anon / service_role", async () => {
    const r = await run(GOOD, fakeFetch({ rest: 401 }));
    expect(fails(r)[0]!.fix).toMatch(/service_role.*pas « anon »/);
  });

  it("base vide (tables absentes) → renvoie vers setup-complet.sql", async () => {
    const r = await run(GOOD, fakeFetch({ rest: 404 }));
    expect(fails(r)[0]!.fix).toContain("setup-complet.sql");
  });

  it("migrations partielles → échec explicite", async () => {
    const r = await run(GOOD, fakeFetch({ rpc: 404 }));
    expect(fails(r)[0]!.msg).toMatch(/incomplètes/);
  });

  it("aucun utilisateur / aucune société → alertes avec la commande à lancer", async () => {
    const r = await run(GOOD, fakeFetch({ users: [], tenants: [] }));
    const w = r.filter((x) => x.level === "warn");
    expect(w.some((x) => x.fix?.includes("npm run create-user"))).toBe(true);
    expect(w.some((x) => x.msg.includes("aucune société"))).toBe(true);
  });

  it("Supabase injoignable (projet en pause, mauvaise URL)", async () => {
    const down = (async () => { throw new TypeError("fetch failed"); }) as unknown as typeof fetch;
    const r = await run(GOOD, down);
    expect(fails(r)[0]!.fix).toMatch(/en pause/);
  });

  it("clé Anthropic refusée", async () => {
    expect(fails(await run(GOOD, fakeFetch({ anthropic: 401 })))[0]!.msg).toMatch(/Anthropic refusée/);
  });

  it("mode local : Ollama sans le modèle → donne la commande ollama pull", async () => {
    const local = { ...GOOD, LLM_PROVIDER: "openai_compat", LLM_MODEL: "hermes3", ANTHROPIC_API_KEY: "" };
    expect(fails(await run(local, fakeFetch({ models: ["llama3:latest"] })))[0]!.fix).toBe("Lance : ollama pull hermes3");
    expect(fails(await run(local, fakeFetch({ models: ["hermes3:latest"] })))).toEqual([]);
    expect(fails(await run(local, fakeFetch({ models: "down" })))[0]!.fix).toMatch(/ollama serve/);
  });

  it("piège classique : mode local actif par erreur alors qu'une clé Anthropic existe → on dit quoi changer", async () => {
    const r = await run({ ...GOOD, LLM_PROVIDER: "openai_compat" }, fakeFetch({ models: "down" }));
    expect(fails(r)[0]!.fix).toMatch(/LLM_PROVIDER=anthropic/);
  });

  it("sans clé de voix : simple avertissement (le texte marche)", async () => {
    const r = await run({ ...GOOD, OPENAI_API_KEY: "" });
    expect(fails(r)).toEqual([]);
    expect(r.find((x) => x.level === "warn")!.msg).toMatch(/Dictée vocale désactivée/);
  });
});
