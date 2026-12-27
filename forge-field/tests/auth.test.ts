import { beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/supabaseClient", () => ({ supabaseAdmin: { auth: { getUser } } }));

import { authenticate } from "@/lib/auth";

const TENANT = "11111111-1111-4111-8111-111111111111";
const req = (authorization?: string) =>
  new Request("http://x/api", { headers: authorization ? { authorization } : {} });
const user = (app_metadata: Record<string, unknown> | undefined) => ({
  data: { user: { id: "u-1", app_metadata } },
  error: null,
});

beforeEach(() => vi.clearAllMocks());

describe("authenticate", () => {
  it("renvoie tenant, user et rôle pour un JWT valide", async () => {
    getUser.mockResolvedValue(user({ tenant_id: TENANT, role: "chef_chantier" }));
    expect(await authenticate(req("Bearer abc"))).toEqual({ tenantId: TENANT, userId: "u-1", role: "chef_chantier" });
    expect(getUser).toHaveBeenCalledWith("abc");
  });

  it("accepte « bearer » en minuscules", async () => {
    getUser.mockResolvedValue(user({ tenant_id: TENANT }));
    expect(await authenticate(req("bearer abc"))).not.toBeNull();
  });

  it.each([["rôle inconnu", "superadmin"], ["rôle absent", undefined], ["rôle non-texte", 7]])(
    "%s → employe (moindre privilège)",
    async (_l, role) => {
      getUser.mockResolvedValue(user({ tenant_id: TENANT, role }));
      expect((await authenticate(req("Bearer t")))!.role).toBe("employe");
    }
  );

  it("null sans en-tête Authorization, sans appeler Supabase", async () => {
    expect(await authenticate(req())).toBeNull();
    expect(await authenticate(req("Bearer "))).toBeNull();
    expect(await authenticate(req("Basic dXNlcjpwYXNz"))).toBeNull();
    expect(await authenticate(req("abc"))).toBeNull();
    expect(getUser).not.toHaveBeenCalled();
  });

  it("null si le jeton est rejeté ou l'utilisateur absent", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: { message: "invalid JWT" } });
    expect(await authenticate(req("Bearer mauvais"))).toBeNull();
    getUser.mockResolvedValue({ data: { user: null }, error: null });
    expect(await authenticate(req("Bearer x"))).toBeNull();
  });

  it.each([
    ["pas de tenant_id", {}],
    ["app_metadata absent", undefined],
    ["tenant_id non-UUID", { tenant_id: "1 OR 1=1" }],
    ["tenant_id non-texte", { tenant_id: 42 }],
  ])("null : %s", async (_l, meta) => {
    getUser.mockResolvedValue(user(meta as Record<string, unknown> | undefined));
    expect(await authenticate(req("Bearer t"))).toBeNull();
  });
});
