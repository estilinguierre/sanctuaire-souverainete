// POST /api/chantiers/:id/close — clôture un chantier et déclenche automatiquement l'Outil D
// (étude de cas SEO local). La clôture est la source de vérité : un échec de la rédaction SEO
// ne l'annule pas (le brouillon peut être regénéré), il est simplement signalé dans la réponse.

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticate } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/db/supabaseClient";
import { checkRateLimit } from "@/lib/rateLimit";
import { apiRules, rateLimitResponse } from "@/lib/rateLimitRules";
import { generateLocalSEOPost } from "@/lib/agent/agentTools";

const IdSchema = z.string().uuid();

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse> {
  try {
    const auth = await authenticate(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: "Non authentifié." }, { status: 401 });
    }
    const limited = rateLimitResponse(await checkRateLimit(apiRules(auth, "close")));
    if (limited) return limited;
    if (auth.role !== "chef_chantier" && auth.role !== "admin") {
      return NextResponse.json(
        { success: false, error: "Seul un chef de chantier ou un admin peut clôturer un chantier." },
        { status: 403 }
      );
    }

    const id = IdSchema.safeParse(params.id);
    if (!id.success) {
      return NextResponse.json({ success: false, error: "Identifiant de chantier invalide." }, { status: 400 });
    }

    // Transition atomique actif|en_pause → cloture, bornée au tenant (idempotence : pas de double clôture).
    const { data: closed, error } = await supabaseAdmin
      .from("chantiers")
      .update({ status: "cloture", date_cloture: new Date().toISOString().split("T")[0] })
      .eq("id", id.data)
      .eq("tenant_id", auth.tenantId)
      .in("status", ["actif", "en_pause"])
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("[/api/chantiers/close] update failed:", error.message);
      return NextResponse.json({ success: false, error: "Erreur lors de la clôture." }, { status: 500 });
    }
    if (!closed) {
      return NextResponse.json(
        { success: false, error: "Chantier introuvable ou déjà clôturé." },
        { status: 404 }
      );
    }

    const seo = await generateLocalSEOPost({ chantier_id: id.data }, auth.tenantId);

    return NextResponse.json({
      success: true,
      chantier_id: id.data,
      status: "cloture",
      seo_post: seo.success ? { post_id: seo.data!.post_id, titre: seo.data!.titre, mots_cles: seo.data!.mots_cles } : null,
      ...(seo.success ? {} : { seo_error: seo.error }),
    });
  } catch (err) {
    console.error("[/api/chantiers/close] Unhandled error:", err);
    return NextResponse.json({ success: false, error: "Erreur interne." }, { status: 500 });
  }
}
