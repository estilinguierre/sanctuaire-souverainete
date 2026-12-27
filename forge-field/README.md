# Forge Field — « Le Cerveau » (agent Jarvis de Chantier)

Orchestrateur IA : texte ou voix (Whisper) → intention → outils (stock, dépenses, devis, SEO local) → PostgreSQL (Supabase).

```
POST /api/agent/chat   Authorization: Bearer <JWT Supabase>
  { "user_message": "J'ai déposé 3 vannes DN50", "session_key": "optionnel" }
  ou multipart/form-data : audio_file (≤ 10 Mo) [+ session_key]
→ { "success": true, "ai_response": "…", "actions_executed": [ … ], "session_key": "…" }
```

## Démarrage

```bash
npm install
cp .env.example .env.local        # renseigner Supabase + provider LLM + Whisper
npm run dev
npm test                          # 125+ tests, sans réseau ni clé API
```

### Base de données
Appliquer dans l'ordre `supabase/migrations/001…004`, puis (démo) `supabase/seed.sql`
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
Les tests couvrent la conversion de messages et le parsing des appels d'outils de ce chemin
(SDK simulé) ; **le comportement réel du modèle Hermes doit être validé sur votre machine**.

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
`tests/` : boucle avec faux LLM scripté (`helpers/fakeLlm.ts`), faux client Supabase (`helpers/fakeSupabase.ts`),
et un **vrai Postgres en WASM (PGlite)** qui exécute les migrations, le RLS, les droits et la fonction de stock.
