// Faux LLM scripté : chaque appel à chat() consomme une étape du scénario.
// Permet de tester toute la boucle de raisonnement sans réseau ni modèle.

import type { LlmChatResult, LlmProvider, LlmToolCall } from "@/lib/llm/provider";

type ChatArgs = Parameters<LlmProvider["chat"]>[0];

export interface StepSpec {
  text?: string;
  toolCalls?: Array<{ name: string; input: Record<string, unknown>; id?: string }>;
}
export type Step = StepSpec | ((args: ChatArgs) => StepSpec);

export class ScriptedLlm implements LlmProvider {
  readonly model = "fake-llm";
  /** Copie profonde des arguments de chaque appel (l'orchestrateur mute le tableau de messages). */
  readonly calls: ChatArgs[] = [];
  readonly prompts: string[] = [];
  private n = 0;

  constructor(
    private steps: Step[] = [],
    private completions: string[] = []
  ) {}

  async chat(args: ChatArgs): Promise<LlmChatResult> {
    this.calls.push(structuredClone(args));
    const step = this.steps.shift();
    if (!step) throw new Error("ScriptedLlm: scénario épuisé (appel chat() non prévu)");
    const spec = typeof step === "function" ? step(args) : step;
    const toolCalls: LlmToolCall[] = (spec.toolCalls ?? []).map((c) => ({
      id: c.id ?? `call_${++this.n}`,
      name: c.name,
      input: c.input,
    }));
    return { text: spec.text ?? "", toolCalls };
  }

  async complete(prompt: string): Promise<string> {
    this.prompts.push(prompt);
    const out = this.completions.shift();
    if (out === undefined) throw new Error("ScriptedLlm: aucune complétion prévue");
    return out;
  }
}

/** Point d'injection partagé avec vi.mock("@/lib/llm/provider"). */
export const llmHolder: { current: LlmProvider } = { current: new ScriptedLlm() };
