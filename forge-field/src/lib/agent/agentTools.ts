import { getLlm } from "@/lib/llm/provider";
import { supabaseAdmin } from "@/lib/db/supabaseClient";
import {
  UpdateStockSchema,
  CreateExpenseSchema,
  DraftVoiceQuoteSchema,
  GenerateLocalSEOPostSchema,
  SearchCatalogSchema,
} from "./toolSchemas";
import type {
  ToolResult,
  UpdateStockResult,
  CreateExpenseResult,
  DraftVoiceQuoteResult,
  GenerateSEOPostResult,
  CatalogItem,
  UUID,
} from "@/types/agent";

/** Échappe le texte venant du LLM avant insertion dans le HTML du devis (anti-XSS). */
function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ─── searchCatalog ─────────────────────────────────────────────────────────────

export async function searchCatalog(
  rawInput: unknown,
  tenantId: UUID
): Promise<ToolResult<CatalogItem[]>> {
  const parsed = SearchCatalogSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message };
  }
  const { limit } = parsed.data;
  // Neutralise la syntaxe des filtres PostgREST (, ( ) % * " \\ { }) pour empêcher l'injection de filtre.
  const query = parsed.data.query.replace(/[%,()*"\\{}]/g, " ").replace(/\s+/g, " ").trim();
  if (query.length < 2) return { success: false, error: "Requête trop courte." };

  // Full-text + trigram search on nom and nom_aliases
  const { data, error } = await supabaseAdmin
    .from("catalog")
    .select("id, code_interne, nom, unite, quantite_depot, famille, prix_achat_ht")
    .eq("tenant_id", tenantId)
    .or(
      `nom.ilike.%${query}%,` +
      `code_interne.ilike.%${query}%,` +
      `nom_aliases.cs.{${query}}`
    )
    .limit(limit ?? 5);

  if (error) return { success: false, error: error.message };

  return {
    success: true,
    data: (data ?? []) as CatalogItem[],
  };
}

// ─── updateStock ──────────────────────────────────────────────────────────────

export async function updateStock(
  rawInput: unknown,
  tenantId: UUID,
  userId: UUID
): Promise<ToolResult<UpdateStockResult>> {
  const parsed = UpdateStockSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message };
  }
  const { action, items, chantier_id, notes } = parsed.data;

  // Tout le lot est appliqué dans une seule transaction Postgres (verrou de ligne, vérif tenant,
  // refus si stock insuffisant) — voir migrations/003_atomic_stock.sql.
  const { data, error } = await supabaseAdmin.rpc("apply_stock_movement", {
    p_tenant: tenantId,
    p_chantier: chantier_id,
    p_user: userId,
    p_action: action,
    p_items: items,
    p_notes: notes ?? null,
  });

  if (error) {
    const m = error.message;
    if (m.includes("CHANTIER_NOT_FOUND")) {
      return { success: false, error: "Chantier introuvable ou accès refusé." };
    }
    if (m.includes("MATERIAL_NOT_FOUND")) {
      return { success: false, error: "Matériau introuvable dans le catalogue." };
    }
    const ins = m.match(/INSUFFICIENT_STOCK:([^:]+):(\d+):(\d+)/);
    if (ins) {
      return {
        success: false,
        error: `Stock insuffisant pour "${ins[1]}" : ${ins[2]} en dépôt, ${ins[3]} demandés. Aucun mouvement enregistré.`,
      };
    }
    return { success: false, error: "Erreur base de données sur le mouvement de stock." };
  }

  const rows = (data ?? []) as Array<{
    material_id: UUID;
    nom: string;
    qty: number;
    stock_apres: number;
    alerte_stock: boolean;
  }>;

  return {
    success: true,
    data: {
      movements_created: rows.length,
      updated_items: rows.map((r) => ({
        material_id: r.material_id,
        nom: r.nom,
        action,
        qty: r.qty,
        stock_apres: r.stock_apres,
        alerte_stock: r.alerte_stock,
      })),
    },
  };
}

// ─── createExpense ────────────────────────────────────────────────────────────

export async function createExpense(
  rawInput: unknown,
  tenantId: UUID,
  userId: UUID
): Promise<ToolResult<CreateExpenseResult>> {
  const parsed = CreateExpenseSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message };
  }
  const { amount, category, chantier_id, supplier, date, notes } = parsed.data;

  // Verify chantier
  const { data: chantier, error: chanErr } = await supabaseAdmin
    .from("chantiers")
    .select("id, nom")
    .eq("id", chantier_id)
    .eq("tenant_id", tenantId)
    .single();

  if (chanErr || !chantier) {
    return { success: false, error: "Chantier introuvable ou accès refusé." };
  }

  // Compute HT from TTC (assuming TVA 20% for carburant/repas/autre)
  const taux_tva = 20; // TVA par défaut ; le taux réel sera lu par l'OCR du ticket (phase 2)
  const montant_ht = Math.round((amount / (1 + taux_tva / 100)) * 100) / 100;

  const { data: expense, error } = await supabaseAdmin
    .from("expenses")
    .insert({
      tenant_id: tenantId,
      chantier_id,
      user_id: userId,
      montant_ttc: amount,
      montant_ht,
      taux_tva,
      category,
      fournisseur: supplier,
      date_depense: date ?? new Date().toISOString().split("T")[0],
      notes: notes ?? null,
      source: "voice",
      statut: "en_attente",
    })
    .select("id")
    .single();

  if (error || !expense) {
    return { success: false, error: error?.message ?? "Erreur création dépense" };
  }

  return {
    success: true,
    data: {
      expense_id: expense.id as UUID,
      montant_ttc: amount,
      category,
      chantier_nom: chantier.nom as string,
      statut: "en_attente",
    },
  };
}

// ─── draftVoiceQuote ──────────────────────────────────────────────────────────

export async function draftVoiceQuote(
  rawInput: unknown,
  tenantId: UUID,
  userId: UUID
): Promise<ToolResult<DraftVoiceQuoteResult>> {
  const parsed = DraftVoiceQuoteSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message };
  }
  const { raw_transcription, chantier_context, client_nom, taux_marge } =
    parsed.data;

  // Use LLM to extract structured quote lines from raw transcription
  const extractionPrompt = `
Tu es un expert en devis BTP. À partir de la dictée suivante, extrais les postes de devis.
Retourne UNIQUEMENT un JSON valide avec ce format :
{
  "titre": "string",
  "client_nom": "string or null",
  "lignes": [
    {
      "designation": "string",
      "description": "string or null",
      "quantite": number,
      "unite": "pcs|m|m2|m3|kg|L|h|forfait",
      "prix_unitaire_ht": number
    }
  ]
}

Règles :
- prix_unitaire_ht = coût matière ou MO estimé SANS marge (la marge sera appliquée après)
- Si quantité non précisée, mets 1
- Si prix non précisé, estime au tarif marché BTP France
- unite "h" pour main d'œuvre horaire

Dictée : "${raw_transcription}"
${chantier_context ? `Contexte : ${chantier_context}` : ""}
${client_nom ? `Client : ${client_nom}` : ""}
`.trim();

  const rawJson = await getLlm().complete(extractionPrompt, 2048);

  let parsedQuote: {
    titre: string;
    client_nom: string | null;
    lignes: Array<{
      designation: string;
      description: string | null;
      quantite: number;
      unite: string;
      prix_unitaire_ht: number;
    }>;
  };

  try {
    // Strip potential markdown code fences
    const clean = rawJson.replace(/```(?:json)?\n?/g, "").trim();
    parsedQuote = JSON.parse(clean) as typeof parsedQuote;
  } catch {
    return { success: false, error: "Impossible de parser la réponse LLM." };
  }

  // Calculate totals with margin
  const lines = parsedQuote.lignes.map((l, i) => {
    const prix_avec_marge =
      Math.round(l.prix_unitaire_ht * (1 + (taux_marge ?? 20) / 100) * 100) /
      100;
    const total_ht = Math.round(l.quantite * prix_avec_marge * 100) / 100;
    return { ...l, prix_unitaire_ht: prix_avec_marge, total_ht, ordre: i };
  });

  const total_ht = lines.reduce((sum, l) => sum + l.total_ht, 0);
  const total_tva = Math.round(total_ht * 0.2 * 100) / 100;
  const total_ttc = Math.round((total_ht + total_tva) * 100) / 100;

  const numero_devis = `FF-${Date.now().toString(36).toUpperCase()}`;

  // Build HTML preview
  const html_content = buildQuoteHTML({
    numero: numero_devis,
    titre: parsedQuote.titre,
    client_nom: client_nom ?? parsedQuote.client_nom ?? "Client",
    lines,
    total_ht,
    total_tva,
    total_ttc,
    taux_marge: taux_marge ?? 20,
  });

  // Persist quote
  const { data: quote, error: quoteErr } = await supabaseAdmin
    .from("quotes")
    .insert({
      tenant_id: tenantId,
      numero_devis,
      client_nom: client_nom ?? parsedQuote.client_nom,
      total_ht,
      total_tva,
      total_ttc,
      taux_marge: taux_marge ?? 20,
      html_content,
      raw_transcription,
      source: "voice",
      statut: "brouillon",
      created_by: userId,
    })
    .select("id")
    .single();

  if (quoteErr || !quote) {
    return { success: false, error: quoteErr?.message ?? "Erreur création devis" };
  }

  // Insert quote lines
  if (lines.length > 0) {
    await supabaseAdmin.from("quote_lines").insert(
      lines.map((l) => ({
        quote_id: quote.id,
        designation: l.designation,
        description: l.description,
        quantite: l.quantite,
        unite: l.unite,
        prix_unitaire_ht: l.prix_unitaire_ht,
        taux_tva: 20,
        ordre: l.ordre,
      }))
    );
  }

  return {
    success: true,
    data: {
      quote_id: quote.id as UUID,
      html_preview: html_content,
      total_ht,
      total_ttc,
      lines_count: lines.length,
    },
  };
}

// ─── generateLocalSEOPost ─────────────────────────────────────────────────────

export async function generateLocalSEOPost(
  rawInput: unknown,
  tenantId: UUID
): Promise<ToolResult<GenerateSEOPostResult>> {
  const parsed = GenerateLocalSEOPostSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message };
  }
  const { chantier_id } = parsed.data;

  // Fetch chantier + tenant info
  const { data: chantier, error: chanErr } = await supabaseAdmin
    .from("chantiers")
    .select("*, tenants(nom, adresse)")
    .eq("id", chantier_id)
    .eq("tenant_id", tenantId)
    .single();

  if (chanErr || !chantier) {
    return { success: false, error: "Chantier introuvable." };
  }

  // Fetch materials used on this chantier
  const { data: movements } = await supabaseAdmin
    .from("stock_movements")
    .select("action, quantite, catalog(nom, famille, unite)")
    .eq("chantier_id", chantier_id)
    .eq("action", "OUT");

  const materialsUsed = (movements ?? [])
    .map((m) => {
          const cat = (Array.isArray(m.catalog) ? m.catalog[0] : m.catalog) as
            | { nom?: string; unite?: string }
            | null
            | undefined;
          return `${m.quantite} ${cat?.unite ?? ""} de ${cat?.nom ?? "matériau"}`;
        })
    .join(", ");

  const seoPrompt = `
Tu es un expert en SEO local pour les PME artisanales françaises.
Rédige une étude de cas chantier en Markdown, optimisée pour le référencement local.

Données chantier :
- Société : ${(chantier.tenants as { nom: string } | null)?.nom ?? "Artisan"}
- Chantier : ${chantier.nom as string}
- Localisation : ${(chantier.localisation as string) ?? "France"}
- Description : ${(chantier.description as string) ?? "Travaux spécialisés"}
- Durée : ${chantier.date_debut ? `du ${chantier.date_debut} au ${chantier.date_cloture ?? "?"}` : "Non précisée"}
- Matériaux utilisés : ${materialsUsed || "Non précisés"}

Structure attendue :
1. Titre H1 avec mot-clé local (ex: "Pose tuyauterie inox à [Ville]")
2. Introduction (2 phrases, mot-clé dans la 1ère)
3. Problématique client (100 mots)
4. Notre intervention (150 mots avec détails techniques)
5. Résultat & satisfaction client (100 mots)
6. Tags SEO : 5 mots-clés ciblés (ligne séparée commençant par "KEYWORDS:")

Ton : professionnel, concret, pas de superlatifs vides.
`.trim();

  const markdown = await getLlm().complete(seoPrompt, 2000);

  // Extract keywords from the dedicated line
  const keywordsMatch = markdown.match(/KEYWORDS:\s*(.+)/i);
  const mots_cles = keywordsMatch
    ? keywordsMatch[1]!.split(",").map((k) => k.trim()).filter(Boolean)
    : [];

  const cleanMarkdown = markdown.replace(/KEYWORDS:.+/i, "").trim();

  const titreMatch = cleanMarkdown.match(/^#\s+(.+)/m);
  const titre = titreMatch ? titreMatch[1]! : `Chantier ${chantier.nom as string}`;

  // Persist
  const { data: post, error: postErr } = await supabaseAdmin
    .from("seo_posts")
    .insert({
      tenant_id: tenantId,
      chantier_id,
      titre,
      markdown_content: cleanMarkdown,
      statut: "brouillon",
      mots_cles,
    })
    .select("id")
    .single();

  if (postErr || !post) {
    return { success: false, error: postErr?.message ?? "Erreur création post SEO" };
  }

  return {
    success: true,
    data: {
      post_id: post.id as UUID,
      markdown_content: cleanMarkdown,
      titre,
      mots_cles,
    },
  };
}

// ─── HTML builder for quotes ──────────────────────────────────────────────────

function buildQuoteHTML(params: {
  numero: string;
  titre: string;
  client_nom: string;
  lines: Array<{
    designation: string;
    description: string | null;
    quantite: number;
    unite: string;
    prix_unitaire_ht: number;
    total_ht: number;
  }>;
  total_ht: number;
  total_tva: number;
  total_ttc: number;
  taux_marge: number;
}): string {
  const { numero, titre, client_nom, lines, total_ht, total_tva, total_ttc } =
    params;

  const lineRows = lines
    .map(
      (l) => `
    <tr>
      <td>${esc(l.designation)}${l.description ? `<br><small>${esc(l.description)}</small>` : ""}</td>
      <td>${esc(l.quantite)} ${esc(l.unite)}</td>
      <td>${l.prix_unitaire_ht.toFixed(2)} €</td>
      <td><strong>${l.total_ht.toFixed(2)} €</strong></td>
    </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8">
<style>
  body{font-family:Arial,sans-serif;font-size:14px;color:#1a1a1a;padding:20px}
  h1{color:#e67e22;border-bottom:2px solid #e67e22;padding-bottom:8px}
  table{width:100%;border-collapse:collapse;margin-top:20px}
  th{background:#2c3e50;color:#fff;padding:10px;text-align:left}
  td{padding:8px;border-bottom:1px solid #ddd;vertical-align:top}
  tr:nth-child(even){background:#f8f9fa}
  .totals{float:right;margin-top:20px;min-width:300px}
  .totals td{padding:6px 12px}
  .ttc{font-size:18px;font-weight:bold;color:#e67e22}
  small{color:#666}
</style>
</head>
<body>
<h1>DEVIS ${esc(numero)}</h1>
<p><strong>Objet :</strong> ${esc(titre)}</p>
<p><strong>Client :</strong> ${esc(client_nom)}</p>
<p><strong>Date :</strong> ${new Date().toLocaleDateString("fr-FR")}</p>

<table>
  <thead>
    <tr><th>Désignation</th><th>Qté</th><th>Prix unit. HT</th><th>Total HT</th></tr>
  </thead>
  <tbody>${lineRows}</tbody>
</table>

<table class="totals">
  <tr><td>Total HT</td><td><strong>${total_ht.toFixed(2)} €</strong></td></tr>
  <tr><td>TVA 20%</td><td>${total_tva.toFixed(2)} €</td></tr>
  <tr><td>Total TTC</td><td class="ttc">${total_ttc.toFixed(2)} €</td></tr>
</table>
</body>
</html>`;
}
