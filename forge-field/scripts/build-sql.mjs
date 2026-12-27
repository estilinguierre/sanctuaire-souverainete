// Assemble les migrations + la seed en UN fichier à coller dans le SQL Editor de Supabase.
// `npm run build-sql` régénère ; un test vérifie qu'il est à jour (pas de dérive).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../supabase");

export function buildSetupSql() {
  const migrations = readdirSync(path.join(root, "migrations")).filter((f) => f.endsWith(".sql")).sort();
  const parts = [
    "-- ============================================================",
    "-- FORGE FIELD — Installation complète (migrations 001→" + migrations.at(-1).slice(0, 3) + " + données de démonstration)",
    "-- Fichier GÉNÉRÉ par `npm run build-sql` : ne pas modifier à la main.",
    "-- À coller en une fois dans Supabase → SQL Editor → Run, sur une base NEUVE.",
    "-- ============================================================\n",
    ...migrations.map((f) => `-- >>>>>>>>>> ${f}\n${readFileSync(path.join(root, "migrations", f), "utf8")}`),
    `-- >>>>>>>>>> seed.sql\n${readFileSync(path.join(root, "seed.sql"), "utf8")}`,
  ];
  return parts.join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(path.join(root, "setup-complet.sql"), buildSetupSql());
  console.log("✓ supabase/setup-complet.sql régénéré");
}
