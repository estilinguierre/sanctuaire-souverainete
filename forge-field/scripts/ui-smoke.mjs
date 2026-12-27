// Test de fumée de l'interface dans un vrai Chromium, avec API et Supabase Auth simulés (page.route).
// Lancer : npm run build && (npm start &) && node scripts/ui-smoke.mjs   (BASE_URL, ROLE, SHOTS configurables)
import { createRequire } from "node:module";
// require() (et non import) : respecte NODE_PATH, donc fonctionne avec un Playwright global comme local.
const { chromium } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const ROLE = process.env.ROLE ?? "chef_chantier";
const SHOTS = process.env.SHOTS; // dossier de captures d'écran (optionnel)
const SUPA = "http://localhost:54321";
let failures = 0;
const check = (ok, label) => { console.log(`${ok ? "✓" : "✗"} ${label}`); if (!ok) failures++; };

const user = { id: "u-1", aud: "authenticated", role: "authenticated", email: "chef@demo.fr", app_metadata: { tenant_id: "t-1", role: ROLE }, user_metadata: {}, created_at: new Date().toISOString() };
const session = { access_token: "test-jwt", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "r", user };

const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, permissions: ["microphone"] });
const page = await ctx.newPage();
const calls = [];
const json = (route, body, status = 200, headers = {}) => route.fulfill({ status, contentType: "application/json", headers, body: JSON.stringify(body) });

await page.route(`${SUPA}/auth/v1/**`, (r) => (r.request().url().includes("/user") ? json(r, user) : json(r, session)));
let chatN = 0;
await page.route("**/api/agent/chat", async (r) => {
  const req = r.request();
  const isForm = (req.headers()["content-type"] ?? "").includes("multipart");
  calls.push({ url: "chat", auth: req.headers()["authorization"], isForm });
  chatN++;
  if (chatN === 3) return json(r, { success: false, error: "Trop de requêtes (chat/min). Réessaie dans 3 s.", retry_after: 3 }, 429, { "Retry-After": "3" });
  return json(r, {
    success: true, session_key: "s",
    ai_response: isForm ? "✓ +3 vannes DN50 (dictée)." : "✓ 85,40 € carburant sur Martin.",
    actions_executed: [
      { tool: "searchCatalog", input: {}, result: { success: true } },
      { tool: isForm ? "updateStock" : "createExpense", input: {}, result: { success: true }, duration_ms: 5 },
      ...(chatN === 2 ? [{ tool: "draftVoiceQuote", input: {}, result: { success: true, data: { html_preview: "<h1>DEVIS TEST</h1><script>window.top.pwn=1</script>" } } }] : []),
    ],
  });
});
let expenses = [{ id: "e-1", montant_ttc: 85.4, category: "carburant", fournisseur: "Total", date_depense: "2026-03-14", source: "voice", chantiers: { nom: "Martin — Garde-corps" } }];
await page.route("**/api/validation", (r) => json(r, { success: true, expenses, quotes: [{ id: "q1", numero_devis: "FF-X1", client_nom: "Legrand", total_ht: 435.6, total_ttc: 522.72 }] }));
await page.route("**/api/expenses/*/decision", (r) => { calls.push({ url: "decision", body: r.request().postData() }); expenses = []; return json(r, { success: true, statut: "valide" }); });

await page.goto(BASE);
check(await page.getByRole("form", { name: "Connexion" }).isVisible(), "écran de connexion affiché sans session");
await page.getByLabel("Email").fill("chef@demo.fr");
await page.getByLabel("Mot de passe").fill("secret");
await page.getByRole("button", { name: "Se connecter" }).click();
await page.getByRole("region", { name: "Conversation avec Jarvis" }).waitFor();
check(true, "connexion → écran Jarvis");
if (SHOTS) await page.screenshot({ path: `${SHOTS}/1-chat-vide.png` });

// texte
await page.getByLabel("Message").fill("Plein de gasoil 85,40 chez Total");
await page.getByRole("button", { name: "Envoyer" }).click();
await page.getByText("✓ 85,40 € carburant sur Martin.").waitFor();
check(calls[0]?.auth === "Bearer test-jwt", "le JWT est envoyé en Bearer");
check(await page.locator(".chip.ok", { hasText: "Dépense" }).count() === 1, "puce « Dépense » affichée");
check(await page.locator(".chip", { hasText: "Recherche" }).count() === 0, "la recherche catalogue n'encombre pas l'écran");

// push-to-talk (micro simulé par Chromium)
const ptt = page.getByRole("button", { name: "Maintiens pour parler" });
const box = await ptt.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down();
await page.getByRole("button", { name: "Relâche pour envoyer" }).waitFor();
check(true, "appui maintenu → enregistrement en cours");
if (SHOTS) await page.screenshot({ path: `${SHOTS}/2-enregistrement.png` });
await page.waitForTimeout(900);
await page.mouse.up();
await page.getByText("✓ +3 vannes DN50 (dictée).").waitFor();
check(calls.at(-1)?.isForm === true, "la dictée part en multipart (audio_file)");
await page.getByText("Aperçu du devis").waitFor();
check(await page.locator("iframe[sandbox='']").count() === 1, "aperçu du devis dans un iframe sandbox vide");
await page.getByText("Aperçu du devis").click();
check(await page.evaluate(() => window.pwn) === undefined, "le script de l'aperçu ne s'exécute pas");

// appui trop court = ignoré
const before = calls.length;
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down(); await page.waitForTimeout(80); await page.mouse.up();
await page.waitForTimeout(500);
check(calls.length === before, "appui accidentel (<0,4 s) : rien n'est envoyé");

// 429
await page.getByLabel("Message").fill("encore un");
await page.getByRole("button", { name: "Envoyer" }).click();
await page.getByText(/Trop de messages — reprise dans/).waitFor();
check(await page.getByLabel("Message").isDisabled(), "429 : saisie bloquée avec compte à rebours");
if (SHOTS) await page.screenshot({ path: `${SHOTS}/3-limite.png` });
await page.getByLabel("Message").waitFor({ state: "visible" });
await page.waitForFunction(() => !document.querySelector('input[aria-label="Message"]').disabled, null, { timeout: 8000 });
check(true, "429 : saisie réactivée à la fin du compte à rebours");

// validation
if (ROLE !== "employe") {
  await page.getByRole("button", { name: "Validation" }).click();
  await page.getByText("Total").first().waitFor();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/4-validation.png` });
  await page.getByRole("button", { name: "Valider Total" }).click();
  await page.getByText("Rien en attente.").waitFor();
  check(JSON.parse(calls.at(-1).body).decision === "valide", "validation → POST decision=valide, ligne retirée");
} else {
  check(await page.getByRole("button", { name: "Validation" }).count() === 0, "employé : pas d'onglet Validation");
}

await browser.close();
console.log(failures ? `\n${failures} échec(s)` : "\nUI OK");
process.exit(failures ? 1 : 0);
