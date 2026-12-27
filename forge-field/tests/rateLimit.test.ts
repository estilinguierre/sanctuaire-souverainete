import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "./helpers/fakeSupabase";

vi.mock("@/lib/db/supabaseClient", async () => {
  const { fakeDb } = await import("./helpers/fakeSupabase");
  return { supabaseAdmin: fakeDb.client };
});

import { checkRateLimit, type RateRule } from "@/lib/rateLimit";
import { apiRules, audioRules, chatRules, rateLimitResponse } from "@/lib/rateLimitRules";

const ID = { tenantId: "11111111-1111-4111-8111-111111111111", userId: "22222222-2222-4222-8222-222222222222" };
const rule = (key: string, limit = 5): RateRule => ({ key, limit, windowSeconds: 60, label: key });

beforeEach(() => {
  fakeDb.reset();
  vi.restoreAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  for (const k of ["RATE_LIMIT_USER_PER_MIN", "RATE_LIMIT_AUDIO_PER_MIN", "RATE_LIMIT_USER_PER_DAY", "RATE_LIMIT_TENANT_PER_DAY", "RATE_LIMIT_API_PER_MIN"])
    delete process.env[k];
});

describe("checkRateLimit", () => {
  it("autorise si toutes les règles passent, en les évaluant dans l'ordre", async () => {
    fakeDb.onRpc("check_rate_limit", () => ({ data: { allowed: true, remaining: 4, retry_after: 30 } }));
    expect(await checkRateLimit([rule("a"), rule("b")])).toEqual({ allowed: true });
    expect(fakeDb.rpcCalls.map((c) => c.args["p_key"])).toEqual(["a", "b"]);
    expect(fakeDb.rpcCalls[0]!.args).toEqual({ p_key: "a", p_limit: 5, p_window_seconds: 60 });
  });

  it("s'arrête à la première règle qui bloque et renvoie son retry_after", async () => {
    fakeDb.onRpc("check_rate_limit", (a) =>
      a["p_key"] === "b" ? { data: { allowed: false, remaining: 0, retry_after: 42 } } : { data: { allowed: true } }
    );
    const d = await checkRateLimit([rule("a"), rule("b"), rule("c")]);
    expect(d).toEqual({ allowed: false, reason: "limited", retryAfter: 42, label: "b" });
    expect(fakeDb.rpcCalls).toHaveLength(2); // "c" jamais consommée
  });

  it("fail-closed : erreur du limiteur → refus 'unavailable'", async () => {
    fakeDb.onRpc("check_rate_limit", () => ({ error: { message: "connection refused" } }));
    expect(await checkRateLimit([rule("a")])).toEqual({ allowed: false, reason: "unavailable" });
  });

  it.each([["null", null], ["sans booléen", { allowed: "yes" }], ["objet vide", {}]])(
    "fail-closed : réponse invalide (%s)",
    async (_l, data) => {
      fakeDb.onRpc("check_rate_limit", () => ({ data }));
      expect((await checkRateLimit([rule("a")])).allowed).toBe(false);
    }
  );

  it("retry_after absent ou aberrant → au moins 1 s", async () => {
    fakeDb.onRpc("check_rate_limit", () => ({ data: { allowed: false, retry_after: -3 } }));
    expect(await checkRateLimit([rule("a")])).toMatchObject({ retryAfter: 1 });
  });
});

describe("chatRules", () => {
  it("rafale + jour utilisateur + jour société, chaque clé liée à l'identité", () => {
    const r = chatRules(ID);
    expect(r.map((x) => [x.key, x.limit, x.windowSeconds])).toEqual([
      [`chat:min:user:${ID.userId}`, 20, 60],
      [`chat:day:user:${ID.userId}`, 500, 86_400],
      [`chat:day:tenant:${ID.tenantId}`, 3000, 86_400],
    ]);
  });

  it("audioRules : compteur dédié et plus serré, qui n'inclut pas les règles de chat (pas de double comptage)", () => {
    expect(audioRules(ID)).toEqual([{ key: `audio:min:user:${ID.userId}`, limit: 6, windowSeconds: 60, label: "audio/min" }]);
  });

  it("deux utilisateurs d'une même société n'ont jamais la même clé utilisateur", () => {
    const a = chatRules(ID).map((r) => r.key);
    const b = chatRules({ ...ID, userId: "99999999-9999-4999-8999-999999999999" }).map((r) => r.key);
    expect(a[0]).not.toBe(b[0]);
    expect(a[2]).toBe(b[2]); // le budget société, lui, est partagé
  });

  it("quotas surchargeables par env ; valeurs invalides ignorées", () => {
    process.env["RATE_LIMIT_USER_PER_MIN"] = "5";
    process.env["RATE_LIMIT_USER_PER_DAY"] = "abc";
    process.env["RATE_LIMIT_TENANT_PER_DAY"] = "-4";
    const r = chatRules(ID);
    expect(r.map((x) => x.limit)).toEqual([5, 500, 3000]);
  });
});

describe("apiRules / rateLimitResponse", () => {
  it("apiRules : compteur par scope et par utilisateur", () => {
    expect(apiRules(ID, "close")).toEqual([
      { key: `api:close:min:user:${ID.userId}`, limit: 60, windowSeconds: 60, label: "close/min" },
    ]);
  });

  it("429 avec Retry-After et message en français", async () => {
    const res = rateLimitResponse({ allowed: false, reason: "limited", retryAfter: 17, label: "chat/min" })!;
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("17");
    expect(await res.json()).toMatchObject({ success: false, retry_after: 17, error: expect.stringContaining("17 s") });
  });

  it("503 si le limiteur est indisponible", () => {
    const res = rateLimitResponse({ allowed: false, reason: "unavailable" })!;
    expect(res.status).toBe(503);
    expect(res.headers.get("Retry-After")).toBe("5");
  });

  it("null quand autorisé", () => {
    expect(rateLimitResponse({ allowed: true })).toBeNull();
  });
});
