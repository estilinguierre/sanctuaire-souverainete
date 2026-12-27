# Forge Field — « Le Cerveau » (agent Jarvis de Chantier)

> **Première installation ? Suis [GUIDE-DEMARRAGE.md](GUIDE-DEMARRAGE.md)** (pas à pas, avec `npm run doctor` pour diagnostiquer).

Orchestrateur IA : texte ou voix (Whisper) → intention → outils (stock, dépenses, devis, SEO local) → PostgreSQL (Supabase).

```
POST /api/agent/chat   Authorization: Bearer <JWT Supabase>
  { "user_message": "J'ai déposé 3 vannes DN50", "session_key": "optionnel" }
  ou multipart/form-data : audio_file (≤ 10 Mo) [+ session_key]
→ { "success": true, "ai_response": "…", "actions_executed": [ … ], "session_key": "…" }
```

```
POST /api/chantiers/:id/close   Authorization: Bearer <JWT>   (rôle chef_chantier ou admin)
→ passe le chantier en « cloture » puis génère automatiquement l'étude de cas SEO local (Outil D)
  { "success": true, "status": "cloture", "seo_post": { "post_id", "titre", "mots_cles" } | null, "seo_error"? }
```
```
GET  /api/validation                    dépenses en attente + devis brouillons   (chef_chantier, comptable, admin)
POST /api/expenses/:id/decision         { "decision": "valide" | "refuse" | "paye" }
     en_attente → valide|refuse (validateurs) ; valide → paye (comptable, admin) ;
     on ne valide pas sa propre dépense (sauf admin)
```
Toutes les routes sont protégées par la limitation de débit (429 + `Retry-After`).

La clôture reste acquise même si la rédaction SEO échoue (le brouillon peut être regénéré).

## Interface
`/` : connexion Supabase, chat avec **push-to-talk** (maintenir le bouton micro, relâcher pour envoyer),
puces des actions exécutées, aperçu du devis (iframe sandbox), onglet **Validation** pour les validateurs.
Nécessite `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Limitation de débit
Compteurs à fenêtre fixe **en base** (migration 005, RPC atomique `check_rate_limit`) : valable en serverless, sans Redis.
Par défaut : 20 messages/min et 500/jour par utilisateur, 3000/jour par société, 6 dictées/min.
Évaluée après l'authentification et **avant** tout travail coûteux (Whisper, LLM). **Fail-closed** : si le limiteur est
en panne, 503 plutôt qu'un LLM sans garde-fou. Variables `RATE_LIMIT_*` dans `.env.example`.

## Démarrage

```bash
npm install
cp .env.example .env.local        # (Windows : copy)        # renseigner Supabase + provider LLM + Whisper
npm run dev
npm run doctor                   # vérifie l'installation, en français
npm run create-user -- email mdp # crée un compte de connexion
npm test                          # 215+ tests, sans réseau ni clé API
```

### Base de données
**Le plus simple :** coller `supabase/setup-complet.sql` (généré par `npm run build-sql`) dans le SQL Editor.
Ou appliquer dans l'ordre `supabase/migrations/001…005`, puis (démo) `supabase/seed.sql`
(`supabase db reset` fait les deux). La fonction `apply_stock_movement` n'est appelable que par le `service_role`.

### Créer un utilisateur (tenant + rôle)
Le tenant et le rôle sont portés par `app_metadata`, **modifiable uniquement côté serveur** :

```ts
await supabaseAdmin.auth.admin.createUser({
  email, password,
  app_metadata: { tenant_id: "<uuid société>", role: "employe" }, // employe | chef_chantier | comptable | admin
});
```
Un trigger crée la ligne `users` correspondante. Sans `tenant_id` valide, l'API répond 401.

### Basculer sur Hermes (souverain)
```env
LLM_PROVIDER=openai_compat
LLM_BASE_URL=http://localhost:11434/v1   # Ollama / vLLM
LLM_MODEL=hermes3
```
Les appels d'outils sont lus au format natif OpenAI **et** au format texte Hermes `<tool_call>…</tool_call>`
(repli automatique). Les tests couvrent ce chemin avec un SDK simulé ; **le comportement réel du modèle Hermes doit être validé sur votre machine**.

## Architecture
| Fichier | Rôle |
|---|---|
| `src/app/api/agent/chat/route.ts` | Route : auth, validation, Whisper, appel de la boucle |
| `src/lib/agent/orchestrator.ts` | Boucle de raisonnement (≤ 8 tours, outils en parallèle, historique) |
| `src/lib/agent/agentTools.ts` | `searchCatalog`, `updateStock`, `createExpense`, `draftVoiceQuote`, `generateLocalSEOPost` |
| `src/lib/agent/catalogSearch.ts` | Jargon de terrain → articles (exact / close / partial) |
| `src/lib/agent/toolSchemas.ts` | Zod + définitions d'outils exposées au LLM |
| `src/lib/llm/provider.ts` | Anthropic ou OpenAI-compatible (Hermes) |
| `supabase/migrations` | Schéma, RLS, stock atomique, liaison auth, recherche |

## Tests
- `npm test` : unitaires + SQL (PGlite), sans réseau.
- `npm run ui-smoke` : l'interface dans un vrai Chromium (micro simulé, API simulée) — `npm run build && npm start` d'abord.
- `npm run smoke` (`scripts/smoke.sh`) : bout en bout contre un **vrai** Supabase local + LLM (non exécuté en CI).
`tests/` : boucle avec faux LLM scripté (`helpers/fakeLlm.ts`), faux client Supabase (`helpers/fakeSupabase.ts`),
et un **vrai Postgres en WASM (PGlite)** qui exécute les migrations, le RLS, les droits et la fonction de stock.
