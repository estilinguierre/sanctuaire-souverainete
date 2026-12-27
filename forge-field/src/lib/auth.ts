import { supabaseAdmin } from "@/lib/db/supabaseClient";

export type Role = "employe" | "chef_chantier" | "comptable" | "admin";
const ROLES: readonly Role[] = ["employe", "chef_chantier", "comptable", "admin"];

export interface AuthContext {
  tenantId: string;
  userId: string;
  role: Role;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Identifie l'appelant à partir du JWT Supabase (Authorization: Bearer ...).
 * tenant_id vient de app_metadata (non modifiable par l'utilisateur) — jamais du corps de la requête.
 * Convention : users.id == auth.users.id (cohérent avec les policies RLS).
 */
export async function authenticate(req: Request): Promise<AuthContext | null> {
  // Schéma strictement "Bearer <jeton>" : tout autre en-tête (Basic…, jeton vide) est refusé sans appel réseau.
  const token = /^Bearer\s+(\S+)$/i.exec(req.headers.get("authorization")?.trim() ?? "")?.[1];
  if (!token) return null;

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) return null;

  const tenantId: unknown = data.user.app_metadata?.["tenant_id"];
  if (typeof tenantId !== "string" || !UUID_RE.test(tenantId)) return null;

  // Rôle inconnu ou absent → le moins privilégié.
  const rawRole: unknown = data.user.app_metadata?.["role"];
  const role = ROLES.find((r) => r === rawRole) ?? "employe";

  return { tenantId, userId: data.user.id, role };
}
