// Quotas par défaut (surchargeables par variables d'environnement) et réponse HTTP associée.
// Fichier sans accès base : testable et importable partout.

import { NextResponse } from "next/server";
import type { RateRule, RateDecision } from "@/lib/rateLimit";

interface Identity {
  tenantId: string;
  userId: string;
}

function envInt(name: string, fallback: number): number {
  const n = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/** Chat : rafale (par minute) → budget quotidien utilisateur → budget quotidien société. */
export function chatRules({ tenantId, userId }: Identity): RateRule[] {
  return [
    { key: `chat:min:user:${userId}`, limit: envInt("RATE_LIMIT_USER_PER_MIN", 20), windowSeconds: 60, label: "chat/min" },
    { key: `chat:day:user:${userId}`, limit: envInt("RATE_LIMIT_USER_PER_DAY", 500), windowSeconds: 86_400, label: "chat/jour" },
    { key: `chat:day:tenant:${tenantId}`, limit: envInt("RATE_LIMIT_TENANT_PER_DAY", 3000), windowSeconds: 86_400, label: "société/jour" },
  ];
}

/** Dictées audio : compteur supplémentaire, plus serré (chaque dictée déclenche aussi Whisper). */
export function audioRules({ userId }: Identity): RateRule[] {
  return [
    { key: `audio:min:user:${userId}`, limit: envInt("RATE_LIMIT_AUDIO_PER_MIN", 6), windowSeconds: 60, label: "audio/min" },
  ];
}

/** Routes d'API classiques (clôture, validation…) : protection anti-emballement, pas de coût LLM. */
export function apiRules({ userId }: Identity, scope: string): RateRule[] {
  return [
    { key: `api:${scope}:min:user:${userId}`, limit: envInt("RATE_LIMIT_API_PER_MIN", 60), windowSeconds: 60, label: `${scope}/min` },
  ];
}

/** Réponse HTTP pour une décision négative (429 + Retry-After, ou 503 si le limiteur est HS) ; null si autorisé. */
export function rateLimitResponse(d: RateDecision): NextResponse | null {
  if (d.allowed) return null;
  if (d.reason === "unavailable") {
    return NextResponse.json(
      { success: false, error: "Service momentanément indisponible. Réessaie dans un instant." },
      { status: 503, headers: { "Retry-After": "5" } }
    );
  }
  return NextResponse.json(
    { success: false, error: `Trop de requêtes (${d.label}). Réessaie dans ${d.retryAfter} s.`, retry_after: d.retryAfter },
    { status: 429, headers: { "Retry-After": String(d.retryAfter) } }
  );
}
