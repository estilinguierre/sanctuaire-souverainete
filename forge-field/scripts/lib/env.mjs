// Lecture de .env.local / .env sans dépendance (pas de dotenv) + détection des valeurs d'exemple non remplacées.
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

/** @returns {Record<string, string>} */
export function parseEnv(text) {
  const out = /** @type {Record<string, string>} */ ({});
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    else val = val.replace(/\s+#.*$/, ""); // commentaire en fin de ligne
    out[key] = val;
  }
  return out;
}

/** .env.local prioritaire sur .env ; les variables déjà présentes dans l'environnement gagnent. */
export function loadEnv(dir = process.cwd()) {
  const files = [".env", ".env.local"].map((f) => path.join(dir, f)).filter(existsSync);
  const fromFiles = Object.assign({}, ...files.map((f) => parseEnv(readFileSync(f, "utf8"))));
  return { env: { ...fromFiles, ...process.env }, files: files.map((f) => path.basename(f)) };
}

/** Vrai si la valeur est vide ou encore celle de .env.example (« your-project », « sk-ant-... », « eyJ...… »). */
export function isPlaceholder(v) {
  return !v || v.includes("your-project") || v.endsWith("...") || /^(changeme|xxx+)$/i.test(v);
}

/** En-têtes d'appel REST/Auth Supabase. Les clés « sb_secret_… » ne sont pas des JWT : header apikey seul. */
export function supabaseHeaders(key) {
  return { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) };
}
