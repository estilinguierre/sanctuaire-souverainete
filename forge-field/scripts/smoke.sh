#!/usr/bin/env bash
# Test de fumée BOUT EN BOUT contre un vrai Supabase local + l'app qui tourne (npm run dev / npm start).
# Prérequis : `supabase start` + `supabase db reset` (migrations + seed), jq, curl.
#   SUPABASE_URL=http://127.0.0.1:54321 ANON_KEY=... SERVICE_KEY=... APP_URL=http://localhost:3000 ./scripts/smoke.sh
# Pour tester la limitation : démarrer l'app avec RATE_LIMIT_USER_PER_MIN=5 (ce script envoie 8 requêtes).
set -euo pipefail
: "${SUPABASE_URL:?}" "${ANON_KEY:?}" "${SERVICE_KEY:?}"
APP_URL="${APP_URL:-http://localhost:3000}"
TENANT="00000000-0000-4000-8000-000000000001"   # seed.sql
CHANTIER="00000000-0000-4000-8000-0000000000c1"
EMAIL="smoke-$(date +%s)@demo.fr"; PASS="Smoke-$(date +%s)-pw"
ok()   { printf '✓ %s\n' "$1"; }
fail() { printf '✗ %s\n' "$1"; exit 1; }

echo "── Création d'un chef de chantier (app_metadata posé côté serveur)"
curl -fsS "$SUPABASE_URL/auth/v1/admin/users" -H "apikey: $SERVICE_KEY" -H "Authorization: Bearer $SERVICE_KEY" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASS\",\"email_confirm\":true,\"app_metadata\":{\"tenant_id\":\"$TENANT\",\"role\":\"chef_chantier\"}}" >/dev/null
TOKEN=$(curl -fsS "$SUPABASE_URL/auth/v1/token?grant_type=password" -H "apikey: $ANON_KEY" -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASS\"}" | jq -r .access_token)
[ -n "$TOKEN" ] && [ "$TOKEN" != null ] && ok "connexion, JWT obtenu" || fail "pas de JWT"

code() { curl -s -o /tmp/smoke.out -w '%{http_code}' "$@"; }
auth=(-H "Authorization: Bearer $TOKEN")

[ "$(code -X POST "$APP_URL/api/agent/chat" -H 'Content-Type: application/json' -d '{"user_message":"salut"}')" = 401 ] && ok "401 sans JWT" || fail "401 attendu"

echo "── Chat (vrai LLM : peut prendre quelques secondes)"
[ "$(code -X POST "$APP_URL/api/agent/chat" "${auth[@]}" -H 'Content-Type: application/json' \
  -d '{"user_message":"Plein de gasoil 85,40 euros chez Total sur le chantier Martin","session_key":"smoke"}')" = 200 ] || { cat /tmp/smoke.out; fail "chat"; }
jq -e '.success == true and (.ai_response|length) > 0' /tmp/smoke.out >/dev/null && ok "réponse : $(jq -r .ai_response /tmp/smoke.out)" || fail "payload chat"
jq -r '.actions_executed[].tool' /tmp/smoke.out | grep -q createExpense && ok "outil createExpense exécuté" || echo "⚠ createExpense non appelé (le modèle a peut-être demandé une précision) : $(jq -r .ai_response /tmp/smoke.out)"

echo "── Validation"
[ "$(code "$APP_URL/api/validation" "${auth[@]}")" = 200 ] && ok "GET /api/validation : $(jq '.expenses|length' /tmp/smoke.out) dépense(s) en attente" || fail "validation"
EXP=$(jq -r '.expenses[0].id // empty' /tmp/smoke.out)
if [ -n "$EXP" ]; then
  # même utilisateur = auteur de la dépense → refusé (séparation des tâches) ; admin seulement l'autoriserait
  S=$(code -X POST "$APP_URL/api/expenses/$EXP/decision" "${auth[@]}" -d '{"decision":"valide"}')
  [ "$S" = 404 ] && ok "auto-validation refusée (404)" || echo "ℹ décision HTTP $S (attendu 404 si la dépense est la vôtre)"
fi

echo "── Clôture du chantier → SEO automatique"
S=$(code -X POST "$APP_URL/api/chantiers/$CHANTIER/close" "${auth[@]}")
[ "$S" = 200 ] && ok "chantier clôturé ; SEO : $(jq -c '.seo_post // .seo_error' /tmp/smoke.out)" || echo "ℹ close → HTTP $S (404 si déjà clôturé par un run précédent)"

echo "── Limitation de débit (8 requêtes rapides)"
LIMITED=0
for i in $(seq 1 8); do
  S=$(code -X POST "$APP_URL/api/agent/chat" "${auth[@]}" -H 'Content-Type: application/json' -d '{"user_message":"ping"}')
  [ "$S" = 429 ] && LIMITED=1 && break
done
[ "$LIMITED" = 1 ] && ok "429 reçu, retry_after=$(jq .retry_after /tmp/smoke.out)" || echo "ℹ pas de 429 (limite par défaut : 20/min ; relancer l'app avec RATE_LIMIT_USER_PER_MIN=5)"
echo "Terminé."
