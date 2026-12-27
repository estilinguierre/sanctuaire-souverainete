// GET /api/validation — tableau de validation : ce que l'agent (ou les employés) a créé et qui attend une décision.
// Réservé aux rôles qui valident (chef_chantier, comptable, admin).

import { NextRequest, NextResponse } from "next/server";
import { authenticate, type Role } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/db/supabaseClient";
import { checkRateLimit } from "@/lib/rateLimit";
import { apiRules, rateLimitResponse } from "@/lib/rateLimitRules";

// Jamais de cache : la réponse dépend de l'utilisateur.
export const dynamic = "force-dynamic";

// (non exporté : un fichier route.ts ne peut exporter que des handlers HTTP et la config Next)
const VALIDATOR_ROLES: readonly Role[] = ["chef_chantier", "comptable", "admin"];

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const auth = await authenticate(req);
    if (!auth) return NextResponse.json({ success: false, error: "Non authentifié." }, { status: 401 });
    const limited = rateLimitResponse(await checkRateLimit(apiRules(auth, "validation")));
    if (limited) return limited;
    if (!VALIDATOR_ROLES.includes(auth.role)) {
      return NextResponse.json({ success: false, error: "Accès réservé aux validateurs." }, { status: 403 });
    }

    const [expenses, quotes] = await Promise.all([
      supabaseAdmin
        .from("expenses")
        .select("id, montant_ttc, category, fournisseur, date_depense, user_id, source, created_at, chantiers(nom)")
        .eq("tenant_id", auth.tenantId)
        .eq("statut", "en_attente")
        .order("created_at", { ascending: false })
        .limit(50),
      supabaseAdmin
        .from("quotes")
        .select("id, numero_devis, client_nom, total_ht, total_ttc, created_at")
        .eq("tenant_id", auth.tenantId)
        .eq("statut", "brouillon")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    if (expenses.error || quotes.error) {
      console.error("[/api/validation]", expenses.error?.message ?? quotes.error?.message);
      return NextResponse.json({ success: false, error: "Erreur de chargement." }, { status: 500 });
    }
    return NextResponse.json({ success: true, expenses: expenses.data ?? [], quotes: quotes.data ?? [] });
  } catch (err) {
    console.error("[/api/validation] Unhandled error:", err);
    return NextResponse.json({ success: false, error: "Erreur interne." }, { status: 500 });
  }
}
