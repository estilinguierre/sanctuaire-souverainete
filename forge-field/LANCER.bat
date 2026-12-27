@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Forge Field - Lancement
echo.
echo  === Forge Field - Jarvis de Chantier ===
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [X] Node.js n'est pas installe.
  echo     Installe la version "LTS" sur https://nodejs.org puis double-clique a nouveau sur ce fichier.
  pause
  exit /b 1
)

if not exist node_modules (
  echo [1/4] Installation des composants - 1 a 3 minutes, patience...
  call npm install
  if errorlevel 1 (
    echo [X] L'installation a echoue. Copie le texte ci-dessus et demande de l'aide.
    pause
    exit /b 1
  )
)

if not exist .env.local (
  echo [2/4] Creation du fichier de configuration .env.local
  copy .env.example .env.local >nul
  echo      Le Bloc-notes va s'ouvrir : remplace les 4 valeurs d'exemple par tes cles
  echo      - voir GUIDE-DEMARRAGE.md, etape 4 -, ENREGISTRE puis FERME le Bloc-notes.
  start /wait notepad .env.local
)

echo [3/4] Verification de l'installation...
call npm run doctor
if errorlevel 1 (
  echo.
  echo [X] Corrige les points marques ci-dessus dans .env.local puis double-clique a nouveau sur ce fichier.
  pause
  exit /b 1
)

echo.
echo [4/4] Demarrage. Le navigateur s'ouvre dans quelques secondes.
echo      Pas encore de compte ? Ferme avec Ctrl+C puis tape :
echo      npm run create-user -- ton@email.fr TonMotDePasse8car
echo      Pour arreter Forge Field : Ctrl+C dans cette fenetre.
echo.
start "" cmd /c "timeout /t 6 >nul & start http://localhost:3000"
call npm run dev
pause
