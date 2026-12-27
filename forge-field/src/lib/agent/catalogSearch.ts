// Recherche catalogue tolérante au langage de terrain ("boulon de 12", "tube de 50", "IPN").
//
// Principe : on normalise la requête (minuscules, sans accents, sans mots vides), puis on exige que
// CHAQUE mot soit présent dans catalog.search_text (nom + codes + famille + alias, voir migration 004).
// Si rien ne sort, on retombe sur une recherche "au moins un mot". Les résultats sont ensuite classés :
//   exact   → chaque mot correspond à un mot entier (ou "m12", "dn50", "o50" pour "12", "50")
//   close   → tous les mots présents mais certains seulement en sous-chaîne ("12" dans "120")
//   partial → seulement une partie des mots présents
// L'agent ne doit JAMAIS écrire en stock sur un résultat "partial" sans confirmation.

import { supabaseAdmin } from "@/lib/db/supabaseClient";
import type { CatalogItem, CatalogMatch, UUID } from "@/types/agent";

const STOPWORDS = new Set([
  "de", "du", "des", "d", "la", "le", "les", "l", "un", "une", "en", "au", "aux",
  "a", "pour", "et", "avec", "sur", "dans", "mm", "cm",
]);

/** minuscules, sans accents, "ø" → "o" (aligné sur unaccent() côté Postgres). */
export function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/ø/g, "o")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Mots de recherche sûrs : uniquement [a-z0-9.+/-] → aucune syntaxe de filtre ne peut passer. */
export function tokenize(raw: string): string[] {
  const tokens = normalizeText(raw)
    .replace(/[^a-z0-9.+/-]+/g, " ")
    .split(" ")
    .map((t) => t.replace(/^[.+/-]+|[.+/-]+$/g, ""))
    // une lettre seule ("i" de "profilé en I") ne discrimine rien ; un chiffre seul ("12") si.
    .filter((t) => (t.length > 1 || /^\d$/.test(t)) && !STOPWORDS.has(t));
  return [...new Set(tokens)].slice(0, 6);
}

function escapeRegex(s: string): string {
  return s.replace(/[.+/-]/g, "\\$&");
}

/** Classe un article par rapport aux mots recherchés. */
export function classifyMatch(tokens: string[], searchText: string): { score: number; match: CatalogMatch } {
  let score = 0;
  let whole = 0;
  let present = 0;
  for (const t of tokens) {
    if (!searchText.includes(t)) continue;
    present++;
    // mot entier, avec préfixe lettre(s) toléré : "12" ↔ "m12", "50" ↔ "dn50" / "o50"
    const wordRe = new RegExp(`(^|[^a-z0-9])[a-z]{0,2}${escapeRegex(t)}($|[^a-z0-9])`);
    if (wordRe.test(searchText)) {
      whole++;
      score += 2;
    } else {
      score += 1;
    }
  }
  const match: CatalogMatch =
    present === tokens.length ? (whole === tokens.length ? "exact" : "close") : "partial";
  return { score, match };
}

export type CatalogQueryResult =
  | { ok: true; items: CatalogItem[] }
  | { ok: false; error: string };

const COLUMNS = "id, code_interne, nom, unite, quantite_depot, famille, prix_achat_ht, search_text";

export async function queryCatalog(
  tenantId: UUID,
  text: string,
  limit = 5
): Promise<CatalogQueryResult> {
  const tokens = tokenize(text);
  if (tokens.length === 0) return { ok: false, error: "Requête trop courte." };

  let query = supabaseAdmin.from("catalog").select(COLUMNS).eq("tenant_id", tenantId);
  for (const t of tokens) query = query.ilike("search_text", `%${t}%`);
  const first = await query.limit(20);
  if (first.error) return { ok: false, error: first.error.message };
  let rows = (first.data ?? []) as Array<CatalogItem & { search_text: string | null }>;

  if (rows.length === 0 && tokens.length > 1) {
    const second = await supabaseAdmin
      .from("catalog")
      .select(COLUMNS)
      .eq("tenant_id", tenantId)
      .or(tokens.map((t) => `search_text.ilike.%${t}%`).join(","))
      .limit(20);
    if (second.error) return { ok: false, error: second.error.message };
    rows = (second.data ?? []) as typeof rows;
  }

  const ranked = rows
    .map((r) => {
      const { score, match } = classifyMatch(tokens, r.search_text ?? "");
      const { search_text: _omit, ...item } = r;
      return { item: { ...item, match } as CatalogItem, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => r.item);

  return { ok: true, items: ranked };
}
