import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb, stepArgs } from "./helpers/fakeSupabase";
import { llmHolder, ScriptedLlm } from "./helpers/fakeLlm";

vi.mock("@/lib/db/supabaseClient", async () => {
  const { fakeDb } = await import("./helpers/fakeSupabase");
  return { supabaseAdmin: fakeDb.client };
});
vi.mock("@/lib/llm/provider", async () => {
  const { llmHolder } = await import("./helpers/fakeLlm");
  return { getLlm: () => llmHolder.current };
});
vi.mock("@/lib/agent/agentTools", () => ({
  searchCatalog: vi.fn(),
  updateStock: vi.fn(),
  createExpense: vi.fn(),
  draftVoiceQuote: vi.fn(),
  generateLocalSEOPost: vi.fn(),
}));

import * as tools from "@/lib/agent/agentTools";
import { runAgentLoop } from "@/lib/agent/orchestrator";
import type { LlmMessage } from "@/lib/llm/provider";

const TENANT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";
const MARTIN = "33333333-3333-4333-8333-333333333333";
const VANNE = "44444444-4444-4444-8444-444444444444";

const mocked = vi.mocked(tools);
let n = 0;
const newSession = () => `sess-${++n}-${Math.random().toString(36).slice(2)}`;
const run = (user_message: string, session_key = newSession()) =>
  runAgentLoop({ user_message, session_key, tenant_id: TENANT, user_id: USER });

const useLlm = (steps: ConstructorParameters<typeof ScriptedLlm>[0]) => {
  const llm = new ScriptedLlm(steps);
  llmHolder.current = llm;
  return llm;
};
const toolMessages = (messages: LlmMessage[]) =>
  messages.filter((m): m is Extract<LlmMessage, { role: "tool" }> => m.role === "tool");

beforeEach(() => {
  fakeDb.reset();
  vi.clearAllMocks();
  fakeDb.on("chantiers.select", () => ({
    data: [
      { id: MARTIN, nom: "Martin — Garde-corps", localisation: "Lyon" },
      { id: "55555555-5555-4555-8555-555555555555", nom: "Legrand — Tuyauterie", localisation: null },
    ],
  }));
});

describe("boucle de raisonnement", () => {
  it("répond directement sans outil et injecte les chantiers actifs dans le prompt système", async () => {
    const llm = useLlm([{ text: "Compris." }]);
    const res = await run("Salut");

    expect(res).toMatchObject({ success: true, ai_response: "Compris.", actions_executed: [] });
    expect(llm.calls).toHaveLength(1);
    expect(llm.calls[0]!.system).toContain("Martin — Garde-corps");
    expect(llm.calls[0]!.system).toContain("Legrand — Tuyauterie");
    expect(llm.calls[0]!.tools.map((t) => t.name)).toEqual([
      "searchCatalog", "updateStock", "createExpense", "draftVoiceQuote", "generateLocalSEOPost",
    ]);
  });

  it("exécute l'outil, réinjecte le résultat, puis laisse le LLM formuler la confirmation", async () => {
    mocked.createExpense.mockResolvedValue({ success: true, data: { expense_id: "e1", montant_ttc: 85.4 } } as never);
    const llm = useLlm([
      { toolCalls: [{ name: "createExpense", input: { amount: 85.4, category: "carburant", chantier_id: MARTIN, supplier: "Total" } }] },
      { text: "✓ 85,40 € carburant (Total) sur Martin." },
    ]);

    const res = await run("Plein de gasoil 85,40 chez Total");

    expect(res.ai_response).toBe("✓ 85,40 € carburant (Total) sur Martin.");
    expect(res.actions_executed).toHaveLength(1);
    expect(res.actions_executed[0]).toMatchObject({
      tool: "createExpense",
      input: { amount: 85.4, category: "carburant" },
      result: { success: true },
    });
    expect(typeof res.actions_executed[0]!.duration_ms).toBe("number");

    // 2e appel : historique = user, assistant(toolCalls), tool(résultat)
    const second = llm.calls[1]!.messages;
    expect(second.map((m) => m.role)).toEqual(["user", "assistant", "tool"]);
    expect(JSON.parse(toolMessages(second)[0]!.content)).toMatchObject({ success: true, data: { expense_id: "e1" } });
    // tenant et user passés à l'outil viennent de la requête authentifiée
    expect(mocked.createExpense).toHaveBeenCalledWith(expect.objectContaining({ amount: 85.4 }), TENANT, USER);
  });

  it("enchaîne en série : le résultat de searchCatalog nourrit updateStock", async () => {
    mocked.searchCatalog.mockResolvedValue({
      success: true,
      data: [{ id: VANNE, nom: "Vanne DN50", match: "exact" }],
    } as never);
    mocked.updateStock.mockResolvedValue({ success: true, data: { movements_created: 1 } } as never);

    const llm = useLlm([
      { toolCalls: [{ name: "searchCatalog", input: { query: "vanne dn50" } }] },
      // le faux LLM lit réellement le résultat réinjecté pour construire l'appel suivant
      (args) => {
        const found = JSON.parse(toolMessages(args.messages)[0]!.content).data[0].id as string;
        return { toolCalls: [{ name: "updateStock", input: { action: "IN", items: [{ material_id: found, qty: 3 }], chantier_id: MARTIN } }] };
      },
      { text: "✓ +3 vannes DN50 au dépôt." },
    ]);

    const res = await run("J'ai rentré 3 vannes DN50 du chantier Martin");

    expect(llm.calls).toHaveLength(3);
    expect(res.actions_executed.map((a) => a.tool)).toEqual(["searchCatalog", "updateStock"]);
    expect(mocked.updateStock).toHaveBeenCalledWith(
      { action: "IN", items: [{ material_id: VANNE, qty: 3 }], chantier_id: MARTIN },
      TENANT,
      USER
    );
  });

  it("exécute les appels indépendants d'un même tour en parallèle et garde l'ordre des résultats", async () => {
    const order: string[] = [];
    mocked.createExpense.mockImplementation((async (input: { supplier: string }) => {
      if (input.supplier === "Lent") await new Promise((r) => setTimeout(r, 40));
      order.push(input.supplier);
      return { success: true, data: { supplier: input.supplier } };
    }) as never);

    const llm = useLlm([
      {
        toolCalls: [
          { id: "A", name: "createExpense", input: { supplier: "Lent" } },
          { id: "B", name: "createExpense", input: { supplier: "Rapide" } },
        ],
      },
      { text: "✓ 2 dépenses." },
    ]);

    const res = await run("Péage 12 € et repas 18 €");

    expect(order).toEqual(["Rapide", "Lent"]); // la seconde a fini avant → réellement parallèle
    expect(res.actions_executed.map((a) => (a.input as { supplier: string }).supplier)).toEqual(["Lent", "Rapide"]);
    expect(toolMessages(llm.calls[1]!.messages).map((m) => m.toolCallId)).toEqual(["A", "B"]);
  });

  it("une exception d'outil ne casse pas la boucle : le LLM reçoit l'erreur et la reformule", async () => {
    mocked.updateStock.mockRejectedValue(new Error("connection reset secret-host:5432"));
    const llm = useLlm([
      { toolCalls: [{ name: "updateStock", input: {} }] },
      { text: "Échec, rien enregistré." },
    ]);

    const res = await run("Sors 2 IPN");

    expect(res.success).toBe(true);
    expect(res.ai_response).toBe("Échec, rien enregistré.");
    const payload = toolMessages(llm.calls[1]!.messages)[0]!.content;
    expect(JSON.parse(payload)).toEqual({ success: false, error: "Erreur interne de l'outil." });
    expect(payload).not.toContain("secret-host"); // l'erreur brute ne fuit pas vers le LLM
  });

  it("un outil inconnu renvoie une erreur propre au LLM", async () => {
    const llm = useLlm([{ toolCalls: [{ name: "dropAllTables", input: {} }] }, { text: "Impossible." }]);
    const res = await run("fais un truc");
    expect(res.actions_executed[0]!.result).toEqual({ success: false, error: "Outil inconnu : dropAllTables" });
    expect(JSON.parse(toolMessages(llm.calls[1]!.messages)[0]!.content).success).toBe(false);
  });

  it("plafonne la boucle à 8 itérations si le LLM redemande un outil indéfiniment", async () => {
    mocked.searchCatalog.mockResolvedValue({ success: true, data: [] });
    const llm = useLlm(Array.from({ length: 20 }, () => ({ toolCalls: [{ name: "searchCatalog", input: { query: "x" } }] })));

    const res = await run("boucle infinie");

    expect(llm.calls).toHaveLength(8);
    expect(res.actions_executed).toHaveLength(8);
    expect(res.ai_response).toBe("Actions exécutées — vérifie le détail.");
  });

  it("n'envoie pas le HTML / markdown volumineux au LLM mais le garde dans actions_executed", async () => {
    mocked.draftVoiceQuote.mockResolvedValue({
      success: true,
      data: { quote_id: "q1", total_ht: 100, html_preview: "<html>GROS</html>" },
    } as never);
    const llm = useLlm([
      { toolCalls: [{ name: "draftVoiceQuote", input: { raw_transcription: "x".repeat(20) } }] },
      { text: "Devis prêt : 100 € HT." },
    ]);

    const res = await run("Devis pour Martin");

    const sent = toolMessages(llm.calls[1]!.messages)[0]!.content;
    expect(sent).not.toContain("GROS");
    expect(JSON.parse(sent).data).toMatchObject({ quote_id: "q1", total_ht: 100 });
    expect((res.actions_executed[0]!.result.data as { html_preview: string }).html_preview).toContain("GROS");
  });
});

describe("contexte de session", () => {
  it("mémorise le chantier uniquement si l'outil a réussi", async () => {
    mocked.createExpense.mockResolvedValueOnce({ success: false, error: "Chantier introuvable" });
    useLlm([{ toolCalls: [{ name: "createExpense", input: { chantier_id: "00000000-0000-4000-8000-00000000dead" } }] }, { text: "ko" }]);
    await run("dépense bidon");
    const failedWrites = fakeDb.find("agent_sessions", "update").filter((c) => "last_chantier_id" in (c.steps[0]!.args[0] as object));
    expect(failedWrites).toHaveLength(0);

    mocked.createExpense.mockResolvedValueOnce({ success: true, data: {} } as never);
    useLlm([{ toolCalls: [{ name: "createExpense", input: { chantier_id: MARTIN } }] }, { text: "ok" }]);
    await run("vraie dépense");
    const okWrites = fakeDb.find("agent_sessions", "update").filter((c) => "last_chantier_id" in (c.steps[0]!.args[0] as object));
    expect(okWrites).toHaveLength(1);
    expect(okWrites[0]!.steps[0]!.args[0]).toMatchObject({ last_chantier_id: MARTIN });
  });

  it("clé de session scopée tenant+user : un autre utilisateur ne peut pas lire cette session", async () => {
    useLlm([{ text: "ok" }]);
    await run("salut", "ma-session");
    const lookups = fakeDb.find("agent_sessions", "select").flatMap((c) => stepArgs(c, "eq"));
    expect(lookups).toContainEqual(["session_key", `${TENANT}:${USER}:ma-session`]);
  });

  it("clarification : la réponse « 1 » est interprétée avec l'historique de la question précédente", async () => {
    const session = newSession();

    // Tour 1 : ambiguïté → question ultra-courte
    const llm1 = useLlm([{ text: "Sur quel chantier ? 1. Martin  2. Legrand" }]);
    const r1 = await run("J'ai déposé 3 vannes", session);
    expect(r1.actions_executed).toEqual([]);
    expect(llm1.calls[0]!.messages).toEqual([{ role: "user", content: "J'ai déposé 3 vannes" }]);

    // Tour 2 : "1" doit arriver AVEC le contexte du tour 1
    mocked.updateStock.mockResolvedValue({ success: true, data: {} } as never);
    const llm2 = useLlm([
      { toolCalls: [{ name: "updateStock", input: { action: "IN", items: [{ material_id: VANNE, qty: 3 }], chantier_id: MARTIN } }] },
      { text: "✓ +3 vannes — Martin." },
    ]);
    const r2 = await run("1", session);

    expect(llm2.calls[0]!.messages).toEqual([
      { role: "user", content: "J'ai déposé 3 vannes" },
      { role: "assistant", content: "Sur quel chantier ? 1. Martin  2. Legrand" },
      { role: "user", content: "1" },
    ]);
    expect(r2.actions_executed[0]!.tool).toBe("updateStock");
  });

  it("limite l'historique conservé à 8 messages et le persiste en base", async () => {
    const session = newSession();
    for (let i = 0; i < 7; i++) {
      useLlm([{ text: `réponse ${i}` }]);
      await run(`message ${i}`, session);
    }
    const llm = useLlm([{ text: "dernier" }]);
    await run("message 7", session);

    const sent = llm.calls[0]!.messages;
    expect(sent).toHaveLength(9); // 8 d'historique + le nouveau message
    expect(sent[0]).toEqual({ role: "user", content: "message 3" }); // les plus anciens sont éliminés

    const persisted = fakeDb.find("agent_sessions", "update").at(-1)!.steps[0]!.args[0] as {
      context: { history: unknown[] };
    };
    expect(persisted.context.history).toHaveLength(8);
  });
});

describe("journal d'actions", () => {
  it("journalise message, réponse, outils et modèle", async () => {
    mocked.searchCatalog.mockResolvedValue({ success: true, data: [] });
    useLlm([{ toolCalls: [{ name: "searchCatalog", input: { query: "ipn" } }] }, { text: "Rien trouvé." }]);
    await run("cherche ipn");

    const log = fakeDb.find("agent_actions_log", "insert")[0]!.steps[0]!.args[0] as Record<string, unknown>;
    expect(log).toMatchObject({
      tenant_id: TENANT,
      user_id: USER,
      user_message: "cherche ipn",
      ai_response: "Rien trouvé.",
      tools_called: ["searchCatalog"],
      model_used: "fake-llm",
    });
  });

  it("un échec d'écriture du journal ne fait pas échouer une action déjà exécutée", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    fakeDb.on("agent_actions_log.insert", () => ({ error: { message: "disk full" } }));
    useLlm([{ text: "ok" }]);
    await expect(run("salut")).resolves.toMatchObject({ success: true, ai_response: "ok" });
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
