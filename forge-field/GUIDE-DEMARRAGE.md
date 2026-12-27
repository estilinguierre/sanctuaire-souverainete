# Forge Field — Guide de démarrage (pas à pas, sans être informaticien)

Durée : environ 30 minutes la première fois. Chaque étape a un **test pour savoir si c'est bon**.
Si ça coince : copie le message d'erreur **en entier** (texte rouge) et demande de l'aide — c'est ce qui permet de trouver vite.

> **Windows ?** Ouvre le dossier `forge-field` dans l'Explorateur, clique dans la barre d'adresse, tape `cmd`, Entrée.
> Une fenêtre noire s'ouvre, déjà placée au bon endroit : c'est là que tu tapes les commandes ci-dessous.

> **Raccourci :** après l'étape 1 (récupérer le code) et l'étape 3 (créer la base Supabase), tu peux **double-cliquer sur `LANCER.bat`**
> (Windows) ou `lancer.command` (Mac). Il fait l'installation, ouvre le fichier de configuration, lance la vérification
> et démarre l'application. Si quelque chose manque, il s'arrête et te dit quoi corriger.

---

## Ce qu'il te faut
| Quoi | Coût | Où |
|---|---|---|
| **Node.js** (version « LTS ») | gratuit | https://nodejs.org |
| Un compte **Supabase** (la base de données) | gratuit pour démarrer | https://supabase.com |
| Une clé **Anthropic** (le cerveau IA) | quelques centimes par jour d'essai | https://console.anthropic.com → API Keys |
| *(facultatif)* une clé **OpenAI** pour la dictée vocale | quelques centimes | https://platform.openai.com |

> Sans clé OpenAI, **tout marche en texte** ; seule la dictée vocale est désactivée.

## Étape 1 — Récupérer le code
Le code est sur une branche spéciale (pas sur la page principale) :
https://github.com/estilinguierre/sanctuaire-souverainete/tree/claude/forge-field-agent-core-SrF9m

Clique sur **Code → Download ZIP**, décompresse, et ouvre le dossier **`forge-field`** à l'intérieur.

## Étape 2 — Installer
Dans la fenêtre noire, dans le dossier `forge-field` :
```
npm install
```
✅ *C'est bon si* ça finit sans texte rouge (des lignes jaunes « warn » sont normales). Ça prend 1 à 3 minutes.

## Étape 3 — Créer la base de données (Supabase)
1. Sur supabase.com : **New project** → nom au choix, **mot de passe** (note-le), région **West EU** ou **Central EU (Frankfurt)** → Create. Attends 2 minutes.
2. Menu de gauche : **SQL Editor** → **New query**.
3. Ouvre le fichier **`supabase/setup-complet.sql`** (avec le Bloc-notes), **copie tout**, colle dans Supabase, clique **Run**.

✅ *C'est bon si* tu vois « Success ». Ça crée toutes les tables **et** une société de démonstration (« Atelier Démo ») avec 2 chantiers (Martin, Legrand) et un catalogue de 13 matériaux.
⚠️ À faire **une seule fois**, sur un projet neuf. En cas d'erreur rouge : copie-la et demande de l'aide, puis crée un nouveau projet plutôt que de relancer par-dessus.

## Étape 4 — Les clés
Sur Supabase : roue crantée **Project Settings → API** (ou « API Keys »). Il te faut 3 choses :
* **Project URL** (ex. `https://abcdxyz.supabase.co`)
* la clé **anon** (« public »)
* la clé **service_role** (« secret » — clique *Reveal*)

> Si tu vois « Publishable key / Secret key » à la place, ce sont les nouvelles versions : ça marche aussi.
> **Ne partage jamais la clé service_role** (ni sur GitHub, ni dans une capture d'écran) : elle ouvre toute la base.

Dans la fenêtre noire :
```
copy .env.example .env.local
```
(Mac/Linux : `cp .env.example .env.local`). Ouvre **`.env.local`** avec le Bloc-notes et remplace :
```
NEXT_PUBLIC_SUPABASE_URL=https://abcdxyz.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...ta clé anon...
SUPABASE_SERVICE_ROLE_KEY=...ta clé service_role...
ANTHROPIC_API_KEY=sk-ant-...ta clé...
```
Pas d'espace autour du `=`, pas de guillemets. **Enregistre** le fichier.

## Étape 5 — Vérifier (la commande magique)
```
npm run doctor
```
Elle teste tout et te dit **en français** ce qui manque, avec la correction à faire. Relance-la après chaque correction jusqu'à voir :

> `Tout est prêt. Lance : npm run dev …`

## Étape 6 — Créer ton compte
```
npm run create-user -- ton@email.fr TonMotDePasse8car
```
(8 caractères minimum). Tu es créé avec le rôle **admin** (tu peux tout faire).
Pour un employé : ajoute `employe` à la fin ; chef de chantier : `chef_chantier` ; comptable : `comptable`.

## Étape 7 — Lancer
```
npm run dev
```
Ouvre **http://localhost:3000**, connecte-toi, puis essaie :
* « J'ai déposé 3 vannes DN50 » → il demande « Sur quel chantier ? 1. Martin 2. Legrand » → réponds `1`
* « Plein de gasoil 85 euros chez Total chantier Martin »
* « Devis pour Legrand : 2 vannes DN50 et 3 heures de soudure »

Puis onglet **Validation** pour valider la dépense. Pour arrêter : `Ctrl + C` dans la fenêtre noire.

---

## Si ça ne marche pas
| Ce que tu vois | Cause probable | Quoi faire |
|---|---|---|
| `npm n'est pas reconnu` | Node.js pas installé | Installe Node.js LTS, **rouvre** la fenêtre noire |
| `Cannot find module…` | `npm install` pas fait | Lance `npm install` dans le dossier **forge-field** |
| Page blanche « Configuration manquante » | `.env.local` mal rempli ou mal nommé | `npm run doctor` ; le fichier doit s'appeler exactement `.env.local` (pas `.env.local.txt` : active « extensions de noms de fichiers » dans l'Explorateur). **Relance** `npm run dev` après chaque changement |
| « Email ou mot de passe incorrect » | Compte pas créé | Étape 6 |
| Jarvis répond « Erreur interne » | Clé IA manquante/fausse ou base non installée | `npm run doctor` |
| « connexion refusée » / `localhost:11434` | Mode local activé par erreur | Dans `.env.local`, vérifie `LLM_PROVIDER=anthropic` |
| « Trop de requêtes… » | Limite anti-abus (20 messages/min) | Attends le compte à rebours |
| Supabase ne répond plus | Projet gratuit mis en pause après inactivité | Sur supabase.com, bouton **Restore** |
| La dictée vocale ne marche pas | Pas de clé OpenAI, ou micro refusé | Clé `OPENAI_API_KEY` ; autorise le micro dans le navigateur. Sur téléphone, l'accès au micro exige **https** (voir déploiement) |

## Plus tard
* **Mode 100 % local et souverain (sans clé IA)** : installe [Ollama](https://ollama.com), lance `ollama pull hermes3`, puis dans `.env.local` : `LLM_PROVIDER=openai_compat`. Il faut un ordinateur assez puissant (idéalement une carte graphique) ; le résultat est à valider avec tes vraies phrases de chantier.
* **Sur téléphone** : il faut mettre l'application en ligne (https), par exemple Vercel ou Render. À faire une fois que tout marche en local.
