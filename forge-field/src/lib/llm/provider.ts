// Couche d'abstraction LLM : le reste du code ne connaît ni Anthropic ni OpenAI.
//   LLM_PROVIDER=anthropic      → API Claude (défaut, dev)
//   LLM_PROVIDER=openai_compat  → tout endpoint OpenAI-compatible : Ollama / vLLM / LM Studio
//                                 avec Hermes 3 (function calling natif) → souveraineté totale.

import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";

export interface LlmToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export type LlmMessage =
  | { role: "user"; content: string }
  | { role: "assistant"; content: string; toolCalls?: LlmToolCall[] }
  | { role: "tool"; toolCallId: string; content: string };

export interface LlmTool {
  name: string;
  description: string;
  /** JSON Schema de l'objet d'entrée. */
  parameters: Record<string, unknown>;
}

export interface LlmChatResult {
  text: string;
  toolCalls: LlmToolCall[];
}

export interface LlmProvider {
  readonly model: string;
  chat(args: {
    system: string;
    messages: LlmMessage[];
    tools: LlmTool[];
    maxTokens?: number;
  }): Promise<LlmChatResult>;
  /** Complétion simple sans outils (extraction de devis, rédaction SEO). */
  complete(prompt: string, maxTokens?: number): Promise<string>;
}

// ─── Anthropic ────────────────────────────────────────────────────────────────

class AnthropicProvider implements LlmProvider {
  readonly model = process.env.LLM_MODEL ?? "claude-haiku-4-5-20251001";
  private client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  async chat({ system, messages, tools, maxTokens = 1024 }: Parameters<LlmProvider["chat"]>[0]) {
    const res = await this.client.messages.create({
      model: this.model,
      max_tokens: maxTokens,
      system,
      tools: tools.map((t) => ({
        name: t.name,
        description: t.description,
        input_schema: t.parameters as Anthropic.Tool.InputSchema,
      })),
      messages: toAnthropicMessages(messages),
    });

    const text = res.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();
    const toolCalls = res.content
      .filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use")
      .map((b) => ({ id: b.id, name: b.name, input: (b.input ?? {}) as Record<string, unknown> }));
    return { text, toolCalls };
  }

  async complete(prompt: string, maxTokens = 2048) {
    const res = await this.client.messages.create({
      model: this.model,
      max_tokens: maxTokens,
      messages: [{ role: "user", content: prompt }],
    });
    const first = res.content[0];
    return first?.type === "text" ? first.text : "";
  }
}

// ─── OpenAI-compatible (Hermes via Ollama / vLLM) ─────────────────────────────

class OpenAICompatProvider implements LlmProvider {
  readonly model = process.env.LLM_MODEL ?? "hermes3";
  private client = new OpenAI({
    baseURL: process.env.LLM_BASE_URL ?? "http://localhost:11434/v1",
    apiKey: process.env.LLM_API_KEY ?? "ollama",
  });

  async chat({ system, messages, tools, maxTokens = 1024 }: Parameters<LlmProvider["chat"]>[0]) {
    const res = await this.client.chat.completions.create({
      model: this.model,
      max_tokens: maxTokens,
      temperature: 0.1, // outils : on veut du déterministe
      tools: tools.map((t) => ({
        type: "function" as const,
        function: { name: t.name, description: t.description, parameters: t.parameters },
      })),
      messages: [{ role: "system", content: system }, ...toOpenAIMessages(messages)],
    });

    const msg = res.choices[0]?.message;
    const toolCalls: LlmToolCall[] = [];
    for (const c of msg?.tool_calls ?? []) {
      if (c.type !== "function") continue;
      let input: Record<string, unknown> = {};
      try {
        const parsed: unknown = JSON.parse(c.function.arguments || "{}");
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          input = parsed as Record<string, unknown>;
        }
      } catch {
        // Arguments malformés : on laisse input vide, Zod rejettera proprement.
      }
      toolCalls.push({ id: c.id, name: c.function.name, input });
    }
    let text = (msg?.content ?? "").trim();
    // Hermes servi par Ollama/vLLM sans parseur d'outils natif écrit ses appels en texte <tool_call>…</tool_call>.
    if (toolCalls.length === 0) {
      const parsed = parseHermesToolCalls(text);
      toolCalls.push(...parsed.toolCalls);
      text = parsed.text;
    }
    return { text, toolCalls };
  }

  async complete(prompt: string, maxTokens = 2048) {
    const res = await this.client.chat.completions.create({
      model: this.model,
      max_tokens: maxTokens,
      messages: [{ role: "user", content: prompt }],
    });
    return res.choices[0]?.message?.content ?? "";
  }
}

// ─── Conversions de messages (pures, testées) ────────────────────────────────

// Anthropic exige que tous les tool_result d'un tour soient dans UN seul message user.
export function toAnthropicMessages(messages: LlmMessage[]): Anthropic.MessageParam[] {
  const out: Anthropic.MessageParam[] = [];
  for (const m of messages) {
    if (m.role === "user") {
      out.push({ role: "user", content: m.content });
    } else if (m.role === "assistant") {
      const blocks: Anthropic.ContentBlockParam[] = [];
      if (m.content) blocks.push({ type: "text", text: m.content });
      for (const c of m.toolCalls ?? []) {
        blocks.push({ type: "tool_use", id: c.id, name: c.name, input: c.input });
      }
      out.push({ role: "assistant", content: blocks });
    } else {
      const block: Anthropic.ToolResultBlockParam = {
        type: "tool_result",
        tool_use_id: m.toolCallId,
        content: m.content,
      };
      const last = out[out.length - 1];
      if (last && last.role === "user" && Array.isArray(last.content)) {
        (last.content as Anthropic.ToolResultBlockParam[]).push(block);
      } else {
        out.push({ role: "user", content: [block] });
      }
    }
  }
  return out;
}

export function toOpenAIMessages(messages: LlmMessage[]): OpenAI.Chat.ChatCompletionMessageParam[] {
  return messages.map((m): OpenAI.Chat.ChatCompletionMessageParam => {
    if (m.role === "user") return { role: "user", content: m.content };
    if (m.role === "tool") return { role: "tool", tool_call_id: m.toolCallId, content: m.content };
    return {
      role: "assistant",
      content: m.content || null,
      ...(m.toolCalls?.length
        ? {
            tool_calls: m.toolCalls.map((c) => ({
              id: c.id,
              type: "function" as const,
              function: { name: c.name, arguments: JSON.stringify(c.input) },
            })),
          }
        : {}),
    };
  });
}

/**
 * Extrait les appels d'outils au format Hermes : <tool_call>{"name": "...", "arguments": {...}}</tool_call>.
 * Tolère `arguments` sous forme de chaîne JSON ; ignore silencieusement les blocs illisibles
 * (le LLM verra alors qu'aucun outil n'a tourné). Retourne le texte sans les balises.
 */
export function parseHermesToolCalls(content: string): LlmChatResult {
  const toolCalls: LlmToolCall[] = [];
  const re = /<tool_call>\s*([\s\S]*?)\s*<\/tool_call>/g;
  let i = 0;
  for (const m of content.matchAll(re)) {
    try {
      const obj: unknown = JSON.parse(m[1] ?? "");
      if (!obj || typeof obj !== "object") continue;
      const { name, arguments: rawArgs } = obj as { name?: unknown; arguments?: unknown };
      if (typeof name !== "string" || name.length === 0) continue;
      let input: unknown = rawArgs ?? {};
      if (typeof input === "string") input = JSON.parse(input || "{}");
      if (!input || typeof input !== "object" || Array.isArray(input)) input = {};
      toolCalls.push({ id: `hermes_${i++}`, name, input: input as Record<string, unknown> });
    } catch {
      // bloc malformé : ignoré
    }
  }
  return { text: content.replace(re, "").trim(), toolCalls };
}

// ─── Factory ──────────────────────────────────────────────────────────────────

let instance: LlmProvider | null = null;

export function getLlm(): LlmProvider {
  if (!instance) {
    instance =
      process.env.LLM_PROVIDER === "openai_compat"
        ? new OpenAICompatProvider()
        : new AnthropicProvider();
  }
  return instance;
}
