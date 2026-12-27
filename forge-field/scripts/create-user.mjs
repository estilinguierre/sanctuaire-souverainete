// `npm run create-user -- email motdepasse [role] [tenant_id]` : crée un compte de connexion rattaché à ta société.
// role : employe | chef_chantier | comptable | admin  (défaut : admin — le premier compte est celui du patron)
import { loadEnv, isPlaceholder, supabaseHeaders } from "./lib/env.mjs";

const ROLES = ["employe", "chef_chantier", "comptable", "admin"];
const [email, password, role = "admin", tenantArg] = process.argv.slice(2);
const die = (m) => { console.error(`✗ ${m}`); process.exit(1); };

if (!email || !password) die("Usage : npm run create-user -- ton@email.fr UnMotDePasse [admin|chef_chantier|comptable|employe]");
if (password.length < 8) die("Le mot de passe doit faire au moins 8 caractères.");
if (!ROLES.includes(role)) die(`Rôle inconnu « ${role} ». Choix : ${ROLES.join(", ")}`);

const { env } = loadEnv();
const url = (env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (isPlaceholder(url) || isPlaceholder(key)) die("Configuration Supabase incomplète. Lance d'abord : npm run doctor");

const h = { ...supabaseHeaders(key), "Content-Type": "application/json" };

let tenantId = tenantArg;
if (!tenantId) {
  const res = await fetch(`${url}/rest/v1/tenants?select=id,nom&limit=5`, { headers: h });
  if (!res.ok) die(`Lecture des sociétés impossible (HTTP ${res.status}). Lance : npm run doctor`);
  const tenants = await res.json();
  if (tenants.length === 0) die("Aucune société en base. Exécute supabase/setup-complet.sql dans le SQL Editor de Supabase.");
  if (tenants.length > 1) die(`Plusieurs sociétés : précise laquelle en 4e argument.\n${tenants.map((t) => `  ${t.id}  ${t.nom}`).join("\n")}`);
  tenantId = tenants[0].id;
  console.log(`Société : ${tenants[0].nom}`);
}

// tenant_id et role vont dans app_metadata : modifiable uniquement avec la clé service_role (jamais par l'utilisateur).
const res = await fetch(`${url}/auth/v1/admin/users`, {
  method: "POST",
  headers: h,
  body: JSON.stringify({ email, password, email_confirm: true, app_metadata: { tenant_id: tenantId, role } }),
});
const body = await res.json().catch(() => ({}));
if (!res.ok) {
  if (res.status === 422 || /already|registered|exists/i.test(JSON.stringify(body))) die("Cet email existe déjà. Connecte-toi avec, ou choisis un autre email.");
  die(`Création refusée (HTTP ${res.status}) : ${body.msg ?? body.message ?? JSON.stringify(body)}`);
}
console.log(`✓ Compte créé : ${email} (rôle ${role}). Connecte-toi sur http://localhost:3000`);
