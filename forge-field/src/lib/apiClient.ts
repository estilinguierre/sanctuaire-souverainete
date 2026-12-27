// Appels vers l'API Forge Field avec le JWT de l'utilisateur ; erreurs normalisées (dont 429 + Retry-After).

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfter?: number
  ) {
    super(message);
  }
}

export async function api<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (typeof init.body === "string") headers.set("Content-Type", "application/json");

  let res: Response;
  try {
    res = await fetch(path, { ...init, headers });
  } catch {
    throw new ApiError("Pas de connexion. Réessaie quand le réseau revient.", 0);
  }

  type Body = { error?: string; retry_after?: number } | null;
  const body = (await res.json().catch(() => null)) as Body; // réponse non-JSON → null

  if (!res.ok) {
    const retry = Number(res.headers.get("Retry-After") ?? body?.retry_after);
    throw new ApiError(body?.error ?? `Erreur ${res.status}`, res.status, Number.isFinite(retry) && retry > 0 ? retry : undefined);
  }
  return body as T;
}
