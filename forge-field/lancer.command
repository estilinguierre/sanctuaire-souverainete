#!/usr/bin/env bash
# Mac : double-clic (la 1re fois : clic droit > Ouvrir). Linux : ./lancer.command
cd "$(dirname "$0")" || exit 1
echo; echo " === Forge Field - Jarvis de Chantier ==="; echo
command -v node >/dev/null || { echo "[X] Node.js manquant : installe la version LTS sur https://nodejs.org"; read -rp "Entrée pour fermer"; exit 1; }
[ -d node_modules ] || { echo "[1/4] Installation (1 à 3 min)..."; npm install || { echo "[X] Échec de l'installation"; read -rp "Entrée pour fermer"; exit 1; }; }
if [ ! -f .env.local ]; then
  cp .env.example .env.local
  echo "[2/4] Remplis .env.local avec tes clés (GUIDE-DEMARRAGE.md, étape 4), enregistre, puis reviens ici."
  (open -e .env.local 2>/dev/null || xdg-open .env.local 2>/dev/null || ${EDITOR:-nano} .env.local)
  read -rp "Appuie sur Entrée quand c'est enregistré"
fi
echo "[3/4] Vérification..."
npm run doctor || { echo "[X] Corrige les points ci-dessus dans .env.local puis relance."; read -rp "Entrée pour fermer"; exit 1; }
echo; echo "[4/4] Démarrage (Ctrl+C pour arrêter). Pas encore de compte ? npm run create-user -- ton@email.fr MotDePasse8car"
(sleep 6; open http://localhost:3000 2>/dev/null || xdg-open http://localhost:3000 2>/dev/null) &
npm run dev
