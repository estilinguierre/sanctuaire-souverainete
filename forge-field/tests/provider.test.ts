import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  anthropicCreate: vi.fn(),
  openaiCreate: vi.fn(),
  openaiOpts: [] as unknown[],
}));

vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create: h.anthropicCreate };
  },
}));
vi.mock("openai", () => ({
  default: class {
    chat = { completions: { create: h.openaiCreate } };
    constructor(opts: unknown) {
      h.openaiOpts.push(opts);
    }
  },
}));

import { toAnthropicMessages, toOpenAIMessages, type LlmMessage, type LlmTool } from "@/lib/llm/provider";

const TOOL: LlmTool = {
  name: "updateStock",
  description: "maj stock",
  parameters: { type: "object", properties: { qty: { type: "number" } }, required: ["qty"] },
};
const conversation: LlmMessage[] = [
  { role: "user", content: "sors 2 IPN et 1 vanne" },
  {
    role: "assistant",
    content: "",
    toolCalls: [
      { id: "A", name: "searchCatalog", input: { query: "ipn" } },
      { id: "B", name: "searchCatalog", input: { query: "vanne" } },
    ],
  },
  { role: "tool", toolCallId: "A", content: '{"ok":1}' },
  { role: "tool", toolCallId: "B", content: '{"ok":2}' },
  { role: "assistant", content: "✓ fait" },
];

describe("toAnthropicMessages", () => {
  it("regroupe les résultats d'outils consécutifs en UN seul message user (exigence de l'API)", () => {
    const out = toAnthropicMessages(conversation);
    expect(out.map((m) => m.role)).toEqual(["user", "assistant", "user", "assistant"]);
    expect(out[2]!.content).toEqual([
      { type: "tool_result", tool_use_id: "A", content: '{"ok":1}' },
      { type: "tool_result", tool_use_id: "B", content: '{"ok":2}' },
    ]);
  });

  it("convertit les appels d'outils en blocs tool_use sans bloc texte vide", () => {
    const assistant = toAnthropicMessages(conversation)[1]!.content as Array<{ type: string }>;
    expect(assistant.map((b) => b.type)).toEqual(["tool_use", "tool_use"]);
    expect(assistant[0]).toEqual({ type: "tool_use", id: "A", name: "searchCatalog", input: { query: "ipn" } });
  });

  it("garde le texte d'un message assistant qui contient aussi des outils", () => {
    const out = toAnthropicMessages([{ role: "assistant", content: "Je cherche", toolCalls: [{ id: "A", name: "x", input: {} }] }]);
    expect((out[0]!.content as Array<{ type: string }>).map((b) => b.type)).toEqual(["text", "tool_use"]);
  });
});

describe("toOpenAIMessages", () => {
  it("produit des tool_calls avec arguments JSON-sérialisés et des messages role=tool", () => {
    const out = toOpenAIMessages(conversation);
    expect(out.map((m) => m.role)).toEqual(["user", "assistant", "tool", "tool", "assistant"]);
    expect(out[1]).toEqual({
      role: "assistant",
      content: null,
      tool_calls: [
        { id: "A", type: "function", function: { name: "searchCatalog", arguments: '{"query":"ipn"}' } },
        { id: "B", type: "function", function: { name: "searchCatalog", arguments: '{"query":"vanne"}' } },
      ],
    });
    expect(out[2]).toEqual({ role: "tool", tool_call_id: "A", content: '{"ok":1}' });
    expect(out[4]).toEqual({ role: "assistant", content: "✓ fait" });
  });
});

describe("AnthropicProvider (getLlm par défaut)", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    delete process.env["LLM_PROVIDER"];
    delete process.env["LLM_MODEL"];
  });

  it("envoie outils, système et historique ; extrait texte et appels d'outils", async () => {
    h.anthropicCreate.mockResolvedValue({
      content: [
        { type: "text", text: "Je vérifie " },
        { type: "text", text: "le stock." },
        { type: "tool_use", id: "tu_1", name: "updateStock", input: { qty: 2 } },
      ],
    });
    const { getLlm } = await import("@/lib/llm/provider");
    const llm = getLlm();
    const res = await llm.chat({ system: "SYS", messages: [{ role: "user", content: "yo" }], tools: [TOOL] });

    expect(res).toEqual({ text: "Je vérifie \nle stock.", toolCalls: [{ id: "tu_1", name: "updateStock", input: { qty: 2 } }] });
    expect(h.anthropicCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        system: "SYS",
        tools: [{ name: "updateStock", description: "maj stock", input_schema: TOOL.parameters }],
        messages: [{ role: "user", content: "yo" }],
      })
    );
    expect(llm.model).toMatch(/claude/);
  });

  it("complete() renvoie le texte du premier bloc", async () => {
    h.anthropicCreate.mockResolvedValue({ content: [{ type: "text", text: "{}" }] });
    const { getLlm } = await import("@/lib/llm/provider");
    expect(await getLlm().complete("prompt")).toBe("{}");
  });
});

describe("OpenAICompatProvider (LLM_PROVIDER=openai_compat → Hermes via Ollama/vLLM)", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    h.openaiOpts.length = 0;
    process.env["LLM_PROVIDER"] = "openai_compat";
    process.env["LLM_BASE_URL"] = "http://gpu-local:11434/v1";
    delete process.env["LLM_MODEL"];
  });

  it("cible l'endpoint local, modèle Hermes par défaut, température basse, système en 1er message", async () => {
    h.openaiCreate.mockResolvedValue({ choices: [{ message: { content: "ok", tool_calls: [] } }] });
    const { getLlm } = await import("@/lib/llm/provider");
    const llm = getLlm();
    await llm.chat({ system: "SYS", messages: [{ role: "user", content: "yo" }], tools: [TOOL] });

    expect(h.openaiOpts[0]).toMatchObject({ baseURL: "http://gpu-local:11434/v1" });
    expect(llm.model).toBe("hermes3");
    const arg = h.openaiCreate.mock.calls[0]![0];
    expect(arg).toMatchObject({
      model: "hermes3",
      temperature: 0.1,
      tools: [{ type: "function", function: { name: "updateStock", description: "maj stock", parameters: TOOL.parameters } }],
    });
    expect(arg.messages[0]).toEqual({ role: "system", content: "SYS" });
    expect(arg.messages[1]).toEqual({ role: "user", content: "yo" });
  });

  it("parse les tool_calls (arguments JSON) en appels d'outils", async () => {
    h.openaiCreate.mockResolvedValue({
      choices: [{ message: { content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "updateStock", arguments: '{"qty":3}' } }] } }],
    });
    const { getLlm } = await import("@/lib/llm/provider");
    const res = await getLlm().chat({ system: "s", messages: [], tools: [TOOL] });
    expect(res).toEqual({ text: "", toolCalls: [{ id: "c1", name: "updateStock", input: { qty: 3 } }] });
  });

  it.each([
    ["JSON malformé (modèle local imprécis)", '{"qty": 3'],
    ["tableau au lieu d'un objet", "[1,2]"],
    ["null", "null"],
    ["chaîne vide", ""],
  ])("arguments %s → input vide, Zod rejettera proprement l'appel", async (_l, args) => {
    h.openaiCreate.mockResolvedValue({
      choices: [{ message: { content: "", tool_calls: [{ id: "c1", type: "function", function: { name: "updateStock", arguments: args } }] } }],
    });
    const { getLlm } = await import("@/lib/llm/provider");
    const res = await getLlm().chat({ system: "s", messages: [], tools: [TOOL] });
    expect(res.toolCalls[0]!.input).toEqual({});
  });

  it("respecte LLM_MODEL (ex: hermes-3-llama-3.1-8b)", async () => {
    process.env["LLM_MODEL"] = "hermes-3-llama-3.1-8b";
    const { getLlm } = await import("@/lib/llm/provider");
    expect(getLlm().model).toBe("hermes-3-llama-3.1-8b");
  });
});
