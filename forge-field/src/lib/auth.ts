import { supabaseAdmin } from "@/lib/db/supabaseClient";

export interface AuthContext {
  tenantId: string;
  userId: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Identifie l'appelant à partir du JWT Supabase (Authorization: Bearer ...).
 * tenant_id vient de app_metadata (non modifiable par l'utilisateur) — jamais du corps de la requête.
 * Convention : users.id == auth.users.id (cohérent avec les policies RLS).
 */
export async function authenticate(req: Request): Promise<AuthContext | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) return null;

  const tenantId: unknown = data.user.app_metadata?.["tenant_id"];
  if (typeof tenantId !== "string" || !UUID_RE.test(tenantId)) return null;

  return { tenantId, userId: data.user.id };
}
