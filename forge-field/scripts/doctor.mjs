// `npm run doctor` : vérifie l'installation et explique, en français, quoi corriger.
import { loadEnv, isPlaceholder, supabaseHeaders } from "./lib/env.mjs";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const T = 8000;
const get = (f, url, headers = {}) => f(url, { headers, signal: AbortSignal.timeout(T) });

/** Retourne une liste de { level: "ok"|"warn"|"fail", msg, fix? }. `fetchImpl` injectable pour les tests. */
export async function runChecks({ env, envFiles = /** @type {string[]} */ ([]), nodeVersion = process.versions.node, hasModules = true, fetchImpl = fetch }) {
  const r = [];
  const ok = (msg) => r.push({ level: "ok", msg });
  const warn = (msg, fix) => r.push({ level: "warn", msg, fix });
  const fail = (msg, fix) => r.push({ level: "fail", msg, fix });

  // 1. Outils
  const [maj, min] = nodeVersion.split(".").map(Number);
  if (maj > 18 || (maj === 18 && min >= 17)) ok(`Node.js ${nodeVersion}`);
  else fail(`Node.js ${nodeVersion} est trop ancien (il faut 18.17 ou plus)`, "Installe la version « LTS » depuis https://nodejs.org puis rouvre le terminal.");
  if (hasModules) ok("Dépendances installées");
  else fail("Les dépendances ne sont pas installées", "Dans le dossier forge-field, lance : npm install");

  // 2. Fichier de configuration
  if (envFiles.length) ok(`Configuration lue (${envFiles.join(", ")})`);
  else warn("Aucun fichier .env.local trouvé", "Copie .env.example en .env.local (Windows : copy .env.example .env.local) puis remplis-le.");

  // 3. Supabase
  const url = (env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
  const anon = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const svc = env.SUPABASE_SERVICE_ROLE_KEY;
  const missing = [["NEXT_PUBLIC_SUPABASE_URL", url], ["NEXT_PUBLIC_SUPABASE_ANON_KEY", anon], ["SUPABASE_SERVICE_ROLE_KEY", svc]].filter(([, v]) => isPlaceholder(v)).map(([k]) => k);
  if (missing.length) {
    fail(`À remplir dans .env.local : ${missing.join(", ")}`, "Supabase → ton projet → Project Settings → API : copie l'URL, la clé « anon » et la clé « service_role ».");
  } else if (!/^https?:\/\//.test(url)) {
    fail("NEXT_PUBLIC_SUPABASE_URL doit commencer par https://", "Exemple : https://abcdxyz.supabase.co");
  } else {
    const h = supabaseHeaders(svc);
    try {
      const res = await get(fetchImpl, `${url}/rest/v1/tenants?select=id,nom&limit=5`, h);
      if (res.status === 401 || res.status === 403) fail("Supabase refuse la clé service_role", "Recopie la clé « service_role » (pas « anon ») sans espace ni retour à la ligne.");
      else if (res.status === 404) fail("La base est vide : les tables n'existent pas", "Supabase → SQL Editor → colle tout le fichier supabase/setup-complet.sql → Run.");
      else if (!res.ok) fail(`Supabase répond une erreur ${res.status}`, "Vérifie l'URL du projet.");
      else {
        ok("Supabase joignable, clé service_role acceptée");
        const tenants = await res.json();
        if (tenants.length) ok(`Société(s) : ${tenants.map((t) => t.nom).join(", ")}`);
        else warn("La base est installée mais vide (aucune société)", "Le fichier supabase/setup-complet.sql contient aussi les données de démonstration : relance-le.");
        // dernière migration en date : recherche + taux horaire + limitation de débit
        const col = await get(fetchImpl, `${url}/rest/v1/catalog?select=search_text&limit=1`, h);
        const rpc = await fetchImpl(`${url}/rest/v1/rpc/check_rate_limit`, { method: "POST", headers: { ...h, "Content-Type": "application/json" }, body: JSON.stringify({ p_key: "doctor", p_limit: 1000, p_window_seconds: 60 }), signal: AbortSignal.timeout(T) });
        if (col.ok && rpc.ok) ok("Toutes les migrations sont appliquées (001 à 005)");
        else fail("Les migrations sont incomplètes", "Relance tout supabase/setup-complet.sql dans le SQL Editor (il est conçu pour une base neuve : si tu as déjà lancé une partie, crée un nouveau projet Supabase).");
        const us = await get(fetchImpl, `${url}/auth/v1/admin/users?per_page=1`, h);
        if (us.ok) {
          const body = await us.json();
          if ((body.users ?? []).length) ok("Au moins un utilisateur existe");
          else warn("Aucun utilisateur pour se connecter", "Lance : npm run create-user -- ton@email.fr UnMotDePasse");
        }
      }
    } catch (e) {
      fail(`Impossible de joindre Supabase (${e.name === "TimeoutError" ? "délai dépassé" : e.message})`, "Vérifie l'URL, ta connexion internet, et que le projet n'est pas en pause (Supabase met en pause les projets gratuits inactifs).");
    }
  }

  // 4. Cerveau (LLM)
  if (env.LLM_PROVIDER === "openai_compat") {
    const base = (env.LLM_BASE_URL ?? "http://localhost:11434/v1").replace(/\/+$/, "");
    try {
      const res = await get(fetchImpl, `${base}/models`, { Authorization: `Bearer ${env.LLM_API_KEY ?? "ollama"}` });
      if (!res.ok) fail(`Le serveur LLM local répond ${res.status}`, "Vérifie LLM_BASE_URL.");
      else {
        const ids = ((await res.json()).data ?? []).map((m) => m.id);
        const want = env.LLM_MODEL ?? "hermes3";
        if (ids.some((id) => id === want || id.startsWith(`${want}:`))) ok(`LLM local prêt (modèle ${want})`);
        else fail(`Le modèle « ${want} » n'est pas installé sur le serveur local`, `Lance : ollama pull ${want}`);
      }
    } catch {
      const hasCloudKey = !isPlaceholder(env.ANTHROPIC_API_KEY);
      fail(
        `Serveur LLM local injoignable (${base})`,
        hasCloudKey
          ? "Tu as une clé Anthropic : dans .env.local mets LLM_PROVIDER=anthropic (ou supprime la ligne LLM_PROVIDER). Pour le mode local, lance plutôt Ollama (ollama serve)."
          : "Lance Ollama (ollama serve) puis réessaie."
      );
    }
  } else if (isPlaceholder(env.ANTHROPIC_API_KEY)) {
    fail("ANTHROPIC_API_KEY n'est pas renseignée", "Crée une clé sur https://console.anthropic.com → API Keys, ou passe en mode local (LLM_PROVIDER=openai_compat).");
  } else {
    try {
      const res = await get(fetchImpl, "https://api.anthropic.com/v1/models", { "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" });
      if (res.ok) ok("Clé Anthropic valide");
      else if (res.status === 401) fail("Clé Anthropic refusée", "Recopie la clé en entier (elle commence par sk-ant-).");
      else warn(`Anthropic répond ${res.status} (vérification impossible)`);
    } catch {
      warn("Anthropic injoignable depuis cet ordinateur (réseau ?)");
    }
  }

  // 5. Voix
  if (isPlaceholder(env.OPENAI_API_KEY) && !env.WHISPER_BASE_URL) warn("Dictée vocale désactivée (pas de clé OPENAI_API_KEY ni de serveur Whisper)", "Le texte fonctionne quand même. Pour la voix : clé OpenAI, ou WHISPER_BASE_URL vers un Whisper local.");
  else ok("Dictée vocale configurée");

  return r;
}

const ICON = { ok: "✓", warn: "⚠", fail: "✗" };
export function format(results) {
  const lines = [];
  for (const x of results) {
    lines.push(`${ICON[x.level]} ${x.msg}`);
    if (x.fix) lines.push(`    → ${x.fix}`);
  }
  const fails = results.filter((x) => x.level === "fail").length;
  lines.push("", fails ? `${fails} problème(s) à corriger ci-dessus, puis relance : npm run doctor` : "Tout est prêt. Lance : npm run dev  puis ouvre http://localhost:3000");
  return lines.join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { env, files } = loadEnv();
  const results = await runChecks({ env, envFiles: files, hasModules: existsSync("node_modules") });
  console.log("\nForge Field — vérification de l'installation\n");
  console.log(format(results));
  process.exit(results.some((x) => x.level === "fail") ? 1 : 0);
}
