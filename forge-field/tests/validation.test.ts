import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { fakeDb, stepArgs } from "./helpers/fakeSupabase";

vi.mock("@/lib/db/supabaseClient", async () => {
  const { fakeDb } = await import("./helpers/fakeSupabase");
  return { supabaseAdmin: fakeDb.client };
});
vi.mock("@/lib/auth", () => ({ authenticate: vi.fn() }));
vi.mock("@/lib/rateLimit", () => ({ checkRateLimit: vi.fn() }));

import { authenticate, type Role } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";
import { GET } from "@/app/api/validation/route";
import { POST } from "@/app/api/expenses/[id]/decision/route";

const T = "11111111-1111-4111-8111-111111111111";
const U = "22222222-2222-4222-8222-222222222222";
const E = "55555555-5555-4555-8555-555555555555";
const mAuth = vi.mocked(authenticate);
const mLimit = vi.mocked(checkRateLimit);
const as = (role: Role) => mAuth.mockResolvedValue({ tenantId: T, userId: U, role });
const get = () => GET(new NextRequest("http://x/api/validation"));
const decide = (body: unknown, id = E, raw = false) =>
  POST(new NextRequest(`http://x/api/expenses/${id}/decision`, { method: "POST", body: raw ? (body as string) : JSON.stringify(body) }), { params: { id } });

beforeEach(() => {
  fakeDb.reset();
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  as("chef_chantier");
  mLimit.mockResolvedValue({ allowed: true });
  fakeDb.on("expenses.update", () => ({ data: { id: E, statut: "valide" } }));
});

describe("GET /api/validation", () => {
  it("liste dépenses en attente et devis brouillons, bornés au tenant", async () => {
    fakeDb.on("expenses.select", () => ({ data: [{ id: E, montant_ttc: 85.4 }] }));
    fakeDb.on("quotes.select", () => ({ data: [{ id: "q1", numero_devis: "FF-1" }] }));
    const res = await get();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, expenses: [{ id: E, montant_ttc: 85.4 }], quotes: [{ id: "q1", numero_devis: "FF-1" }] });
    const exp = fakeDb.find("expenses", "select")[0]!;
    expect(stepArgs(exp, "eq")).toEqual(expect.arrayContaining([["tenant_id", T], ["statut", "en_attente"]]));
    expect(stepArgs(fakeDb.find("quotes", "select")[0]!, "eq")).toEqual(expect.arrayContaining([["tenant_id", T], ["statut", "brouillon"]]));
  });

  it.each(["comptable", "admin"] as const)("accessible au rôle %s", async (role) => {
    as(role);
    expect((await get()).status).toBe(200);
  });

  it("403 pour un employé, sans requête base", async () => {
    as("employe");
    expect((await get()).status).toBe(403);
    expect(fakeDb.calls).toHaveLength(0);
  });

  it("401 sans auth ; 429 si quota dépassé ; 500 générique sur erreur base", async () => {
    mAuth.mockResolvedValueOnce(null);
    expect((await get()).status).toBe(401);

    mLimit.mockResolvedValueOnce({ allowed: false, reason: "limited", retryAfter: 4, label: "validation/min" });
    expect((await get()).status).toBe(429);

    fakeDb.on("expenses.select", () => ({ error: { message: "secret relation x" } }));
    const res = await get();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secret");
  });
});

describe("POST /api/expenses/:id/decision", () => {
  it("un champ `statut` injecté dans le corps est ignoré : seule `decision` pilote la transition", async () => {
    await decide({ decision: "valide", statut: "paye", tenant_id: "x" });
    expect(fakeDb.find("expenses", "update")[0]!.steps[0]!.args[0]).toMatchObject({ statut: "valide" });
  });

  it("valide : transition en_attente → valide, bornée au tenant, tracée (validated_by/at)", async () => {
    const res = await decide({ decision: "valide" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, expense_id: E, statut: "valide" });
    const upd = fakeDb.find("expenses", "update")[0]!;
    expect(upd.steps[0]!.args[0]).toMatchObject({ statut: "valide", validated_by: U, validated_at: expect.any(String) });
    expect(stepArgs(upd, "eq")).toEqual(expect.arrayContaining([["id", E], ["tenant_id", T], ["statut", "en_attente"]]));
  });

  it("interdit de valider sa propre dépense (chef/comptable), autorisé pour l'admin", async () => {
    await decide({ decision: "valide" });
    expect(stepArgs(fakeDb.find("expenses", "update")[0]!, "neq")).toEqual([["user_id", U]]);

    fakeDb.reset();
    fakeDb.on("expenses.update", () => ({ data: { id: E, statut: "valide" } }));
    as("admin");
    await decide({ decision: "valide" });
    expect(stepArgs(fakeDb.find("expenses", "update")[0]!, "neq")).toEqual([]);
  });

  it("404 si déjà traitée / inconnue / autre tenant / propre dépense", async () => {
    fakeDb.on("expenses.update", () => ({ data: null }));
    const res = await decide({ decision: "refuse" });
    expect(res.status).toBe(404);
  });

  it("paye : exige le statut valide et un rôle comptable/admin", async () => {
    as("comptable");
    fakeDb.on("expenses.update", () => ({ data: { id: E, statut: "paye" } }));
    expect((await decide({ decision: "paye" })).status).toBe(200);
    const upd = fakeDb.find("expenses", "update")[0]!;
    expect(stepArgs(upd, "eq")).toContainEqual(["statut", "valide"]);
    expect(upd.steps[0]!.args[0]).not.toHaveProperty("validated_by");
    expect(stepArgs(upd, "neq")).toEqual([]); // pas de règle d'auto-validation sur le paiement
  });

  it("403 : un chef de chantier ne peut pas marquer « payé » ; un employé ne décide rien", async () => {
    expect((await decide({ decision: "paye" })).status).toBe(403);
    as("employe");
    expect((await decide({ decision: "valide" })).status).toBe(403);
    expect(fakeDb.calls).toHaveLength(0);
  });

  it.each([
    ["décision inconnue", { decision: "supprime" }],
    ["décision absente", {}],
    ["décision non-texte", { decision: 1 }],
  ])("400 : %s", async (_l, body) => {
    expect((await decide(body)).status).toBe(400);
    expect(fakeDb.calls).toHaveLength(0);
  });

  it("400 : JSON malformé, id non-UUID", async () => {
    expect((await decide("{pas json", E, true)).status).toBe(400);
    expect((await decide({ decision: "valide" }, "1 OR 1=1")).status).toBe(400);
    expect(fakeDb.calls).toHaveLength(0);
  });

  it("401 sans auth ; 429 si quota dépassé ; 500 générique", async () => {
    mAuth.mockResolvedValueOnce(null);
    expect((await decide({ decision: "valide" })).status).toBe(401);
    mLimit.mockResolvedValueOnce({ allowed: false, reason: "limited", retryAfter: 2, label: "validation/min" });
    expect((await decide({ decision: "valide" })).status).toBe(429);
    fakeDb.on("expenses.update", () => ({ error: { message: "deadlock detected on table expenses" } }));
    const res = await decide({ decision: "valide" });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("deadlock");
  });
});
