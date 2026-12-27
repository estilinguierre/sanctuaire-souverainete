import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { fakeDb, stepArgs } from "./helpers/fakeSupabase";

vi.mock("@/lib/db/supabaseClient", async () => {
  const { fakeDb } = await import("./helpers/fakeSupabase");
  return { supabaseAdmin: fakeDb.client };
});
vi.mock("@/lib/auth", () => ({ authenticate: vi.fn() }));
vi.mock("@/lib/rateLimit", () => ({ checkRateLimit: vi.fn() }));
vi.mock("@/lib/agent/agentTools", () => ({ generateLocalSEOPost: vi.fn() }));

import { authenticate } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";
import { generateLocalSEOPost } from "@/lib/agent/agentTools";
import { POST } from "@/app/api/chantiers/[id]/close/route";

const T = "11111111-1111-4111-8111-111111111111";
const CH = "33333333-3333-4333-8333-333333333333";
const mAuth = vi.mocked(authenticate);
const mSeo = vi.mocked(generateLocalSEOPost);
const mLimit = vi.mocked(checkRateLimit);
const call = (id = CH) =>
  POST(new NextRequest(`http://x/api/chantiers/${id}/close`, { method: "POST" }), { params: { id } });
const as = (role: "employe" | "chef_chantier" | "comptable" | "admin") =>
  mAuth.mockResolvedValue({ tenantId: T, userId: "u", role });

beforeEach(() => {
  fakeDb.reset();
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  as("chef_chantier");
  mLimit.mockResolvedValue({ allowed: true });
  fakeDb.on("chantiers.update", () => ({ data: { id: CH } }));
  mSeo.mockResolvedValue({ success: true, data: { post_id: "p1", titre: "Garde-corps à Lyon", mots_cles: ["lyon"], markdown_content: "# x" } });
});

describe("POST /api/chantiers/:id/close", () => {
  it("429 si le quota est dépassé, sans toucher la base ni lancer le SEO", async () => {
    mLimit.mockResolvedValue({ allowed: false, reason: "limited", retryAfter: 12, label: "close/min" });
    const res = await call();
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("12");
    expect(fakeDb.calls).toHaveLength(0);
    expect(mSeo).not.toHaveBeenCalled();
  });

  it("clôture (bornée au tenant, depuis actif/en_pause) puis déclenche automatiquement l'étude de cas SEO", async () => {
    const res = await call();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true, chantier_id: CH, status: "cloture",
      seo_post: { post_id: "p1", titre: "Garde-corps à Lyon", mots_cles: ["lyon"] },
    });
    const upd = fakeDb.find("chantiers", "update")[0]!;
    expect(upd.steps[0]!.args[0]).toMatchObject({ status: "cloture", date_cloture: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
    expect(stepArgs(upd, "eq")).toEqual(expect.arrayContaining([["id", CH], ["tenant_id", T]]));
    expect(stepArgs(upd, "in")).toEqual([["status", ["actif", "en_pause"]]]);
    expect(mSeo).toHaveBeenCalledWith({ chantier_id: CH }, T);
  });

  it("la clôture reste acquise si la rédaction SEO échoue ; l'erreur est signalée", async () => {
    mSeo.mockResolvedValue({ success: false, error: "LLM indisponible" });
    const body = await (await call()).json();
    expect(body).toMatchObject({ success: true, status: "cloture", seo_post: null, seo_error: "LLM indisponible" });
  });

  it("404 sans lancer le SEO si le chantier est inconnu, d'un autre tenant ou déjà clôturé", async () => {
    fakeDb.on("chantiers.update", () => ({ data: null }));
    expect((await call()).status).toBe(404);
    expect(mSeo).not.toHaveBeenCalled();
  });

  it.each(["employe", "comptable"] as const)("403 pour le rôle %s, sans toucher la base", async (role) => {
    as(role);
    expect((await call()).status).toBe(403);
    expect(fakeDb.calls).toHaveLength(0);
    expect(mSeo).not.toHaveBeenCalled();
  });

  it("l'admin peut clôturer", async () => {
    as("admin");
    expect((await call()).status).toBe(200);
  });

  it("401 sans authentification", async () => {
    mAuth.mockResolvedValue(null);
    expect((await call()).status).toBe(401);
    expect(fakeDb.calls).toHaveLength(0);
  });

  it("400 pour un identifiant non-UUID", async () => {
    expect((await call("1; DROP TABLE chantiers")).status).toBe(400);
    expect(fakeDb.calls).toHaveLength(0);
  });

  it("500 générique sur erreur base, sans fuite", async () => {
    fakeDb.on("chantiers.update", () => ({ error: { message: "password auth failed for user postgres" } }));
    const res = await call();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("password");
    expect(mSeo).not.toHaveBeenCalled();
  });
});
