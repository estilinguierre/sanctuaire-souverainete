// POST /api/expenses/:id/decision  { "decision": "valide" | "refuse" | "paye" }
// Flux : en_attente → valide|refuse (chef_chantier, comptable, admin) ; valide → paye (comptable, admin).
// Transition atomique (le statut attendu fait partie du filtre) → pas de double décision.
// Un validateur non-admin ne peut pas valider sa propre dépense.

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticate, type Role } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/db/supabaseClient";
import { checkRateLimit } from "@/lib/rateLimit";
import { apiRules, rateLimitResponse } from "@/lib/rateLimitRules";

const BodySchema = z.object({ decision: z.enum(["valide", "refuse", "paye"]) });
const IdSchema = z.string().uuid();

const FLOW = {
  valide: { from: "en_attente", roles: ["chef_chantier", "comptable", "admin"] },
  refuse: { from: "en_attente", roles: ["chef_chantier", "comptable", "admin"] },
  paye: { from: "valide", roles: ["comptable", "admin"] },
} as const satisfies Record<string, { from: string; roles: readonly Role[] }>;

export async function POST(req: NextRequest, { params }: { params: { id: string } }): Promise<NextResponse> {
  try {
    const auth = await authenticate(req);
    if (!auth) return NextResponse.json({ success: false, error: "Non authentifié." }, { status: 401 });
    const limited = rateLimitResponse(await checkRateLimit(apiRules(auth, "validation")));
    if (limited) return limited;

    const id = IdSchema.safeParse(params.id);
    if (!id.success) return NextResponse.json({ success: false, error: "Identifiant invalide." }, { status: 400 });

    let json: unknown;
    try {
      json = await req.json();
    } catch {
      return NextResponse.json({ success: false, error: "Corps JSON invalide." }, { status: 400 });
    }
    const body = BodySchema.safeParse(json);
    if (!body.success) {
      return NextResponse.json({ success: false, error: "decision doit être valide, refuse ou paye." }, { status: 400 });
    }

    const { decision } = body.data;
    const step = FLOW[decision];
    if (!(step.roles as readonly Role[]).includes(auth.role)) {
      return NextResponse.json({ success: false, error: "Rôle insuffisant pour cette décision." }, { status: 403 });
    }

    let q = supabaseAdmin
      .from("expenses")
      .update({
        statut: decision,
        ...(decision !== "paye" ? { validated_by: auth.userId, validated_at: new Date().toISOString() } : {}),
      })
      .eq("id", id.data)
      .eq("tenant_id", auth.tenantId)
      .eq("statut", step.from);
    // Séparation des tâches : on ne valide / refuse pas sa propre dépense (sauf admin).
    if (decision !== "paye" && auth.role !== "admin") q = q.neq("user_id", auth.userId);

    const { data, error } = await q.select("id, statut").maybeSingle();
    if (error) {
      console.error("[/api/expenses/decision]", error.message);
      return NextResponse.json({ success: false, error: "Erreur lors de la mise à jour." }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json(
        { success: false, error: "Dépense introuvable, déjà traitée, ou vous ne pouvez pas valider votre propre dépense." },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, expense_id: data.id, statut: data.statut });
  } catch (err) {
    console.error("[/api/expenses/decision] Unhandled error:", err);
    return NextResponse.json({ success: false, error: "Erreur interne." }, { status: 500 });
  }
}
