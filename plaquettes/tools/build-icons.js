#!/usr/bin/env node
/* Copie dans icons/ les SVG OpenMoji utilisés par assets/data.js
   et génère assets/icons-map.js (emoji → fichier).
   Usage : node tools/build-icons.js <dossier openmoji/color/svg>
   (récupérer OpenMoji : npm pack openmoji && tar xzf openmoji-*.tgz) */
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const src = process.argv[2];
if (!src) { console.error("Usage: node tools/build-icons.js <openmoji/color/svg>"); process.exit(1); }
const data = require(path.join(root, "assets/data.js"));

const isEmoji = (s) => s && !s.startsWith("#") && !s.includes(":");
const used = new Set();
for (const g of data.groups) {
  used.add(g.icon);
  for (const t of g.themes) {
    used.add(t.icon);
    for (const s of t.series) { used.add(s.icon); s.items.forEach((it) => used.add(it[0])); }
  }
}
used.add("✂️");

const hex = (e) => [...e].map((c) => c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0"));
const map = {}; const missing = [];
for (const e of [...used].filter(isEmoji)) {
  const full = hex(e);
  const tries = [full.join("-"), full.filter((h) => h !== "FE0F").join("-")];
  const hit = tries.find((n) => fs.existsSync(path.join(src, n + ".svg")));
  if (!hit) { missing.push(e + " " + tries[0]); continue; }
  fs.copyFileSync(path.join(src, hit + ".svg"), path.join(root, "icons", hit + ".svg"));
  map[e] = hit;
}
fs.writeFileSync(path.join(root, "assets/icons-map.js"),
  "/* Généré par tools/build-icons.js — ne pas éditer à la main */\nconst PLQ_ICONS = " +
  JSON.stringify(map, null, 0) + ";\n");
console.log(Object.keys(map).length + " icônes copiées");
if (missing.length) console.log("Manquantes (emoji natif utilisé) :\n" + missing.join("\n"));
