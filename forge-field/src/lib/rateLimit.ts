// Accès base de la limitation de débit (RPC atomique check_rate_limit, migration 005).

import { supabaseAdmin } from "@/lib/db/supabaseClient";

export interface RateRule {
  /** Compteur, ex: "chat:min:user:<uuid>". Doit inclure l'identité (jamais de clé globale partagée par erreur). */
  key: string;
  limit: number;
  windowSeconds: number;
  /** Nom lisible pour les logs. */
  label: string;
}

export type RateDecision =
  | { allowed: true }
  | { allowed: false; reason: "limited"; retryAfter: number; label: string }
  | { allowed: false; reason: "unavailable" };

/**
 * Évalue les règles dans l'ordre et s'arrête à la première qui bloque.
 * Fail-closed : si le limiteur lui-même est en panne, on refuse (503) plutôt que de laisser
 * passer des appels LLM payants sans contrôle.
 */
export async function checkRateLimit(rules: RateRule[]): Promise<RateDecision> {
  for (const rule of rules) {
    const { data, error } = await supabaseAdmin.rpc("check_rate_limit", {
      p_key: rule.key,
      p_limit: rule.limit,
      p_window_seconds: rule.windowSeconds,
    });

    const d = data as { allowed?: unknown; retry_after?: unknown } | null;
    if (error || !d || typeof d.allowed !== "boolean") {
      console.error("[rateLimit] limiteur indisponible:", error?.message ?? "réponse invalide");
      return { allowed: false, reason: "unavailable" };
    }
    if (!d.allowed) {
      const retryAfter = typeof d.retry_after === "number" && d.retry_after > 0 ? Math.ceil(d.retry_after) : 1;
      return { allowed: false, reason: "limited", retryAfter, label: rule.label };
    }
  }
  return { allowed: true };
}
