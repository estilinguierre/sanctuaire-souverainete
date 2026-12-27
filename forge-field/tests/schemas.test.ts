import { describe, expect, it } from "vitest";
import { AGENT_TOOLS, CreateExpenseSchema, ExtractedQuoteSchema, UpdateStockSchema } from "@/lib/agent/toolSchemas";

const UUID = "44444444-4444-4444-8444-444444444444";

describe("définitions d'outils exposées au LLM", () => {
  it("chaque outil a nom, description et un schéma objet avec les champs requis", () => {
    expect(AGENT_TOOLS.map((t) => t.name).sort()).toEqual(
      ["createExpense", "draftVoiceQuote", "generateLocalSEOPost", "searchCatalog", "updateStock"]
    );
    for (const t of AGENT_TOOLS) {
      expect(t.description.length).toBeGreaterThan(20);
      expect(t.parameters["type"]).toBe("object");
      expect(Array.isArray(t.parameters["required"])).toBe(true);
    }
  });

  it("le schéma JSON annoncé au LLM reste cohérent avec la validation Zod (champs requis)", () => {
    const required = (name: string) => AGENT_TOOLS.find((t) => t.name === name)!.parameters["required"] as string[];
    expect(required("updateStock").sort()).toEqual(["action", "chantier_id", "items"]);
    expect(required("createExpense").sort()).toEqual(["amount", "category", "chantier_id", "supplier"]);
    // les catégories annoncées = celles acceptées
    const cats = (AGENT_TOOLS.find((t) => t.name === "createExpense")!.parameters["properties"] as Record<string, { enum?: string[] }>)["category"]!.enum!;
    for (const c of cats) expect(CreateExpenseSchema.safeParse({ amount: 1, category: c, chantier_id: UUID, supplier: "x" }).success).toBe(true);
  });
});

describe("Zod", () => {
  it("UpdateStock accepte un lot valide", () => {
    expect(UpdateStockSchema.safeParse({ action: "IN", items: [{ material_id: UUID, qty: 3 }], chantier_id: UUID }).success).toBe(true);
  });
  it("CreateExpense retire les espaces du fournisseur", () => {
    const r = CreateExpenseSchema.parse({ amount: 10, category: "repas", chantier_id: UUID, supplier: "  Bistrot  " });
    expect(r.supplier).toBe("Bistrot");
  });
  it("ExtractedQuote borne le nombre de postes (anti-abus)", () => {
    const l = { designation: "a", quantite: 1, unite: "m", prix_unitaire_ht: 1 };
    expect(ExtractedQuoteSchema.safeParse({ titre: "t", lignes: Array(50).fill(l) }).success).toBe(true);
    expect(ExtractedQuoteSchema.safeParse({ titre: "t", lignes: Array(51).fill(l) }).success).toBe(false);
  });
});
