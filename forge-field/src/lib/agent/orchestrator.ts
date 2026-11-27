import { supabaseAdmin } from "@/lib/db/supabaseClient";
import { getLlm, type LlmMessage } from "@/lib/llm/provider";
import { buildSystemPrompt } from "./systemPrompt";
import { AGENT_TOOLS } from "./toolSchemas";
import {
  getSessionState,
  updateSessionState,
  getActiveChantiers,
} from "./sessionState";
import {
  searchCatalog,
  updateStock,
  createExpense,
  draftVoiceQuote,
  generateLocalSEOPost,
} from "./agentTools";
import type {
  AgentChatRequest,
  AgentChatResponse,
  ChatTurn,
  ExecutedAction,
  ToolResult,
  UUID,
} from "@/types/agent";

const MAX_TOOL_ITERATIONS = 8; // plafond de sécurité de la boucle de raisonnement
const MAX_HISTORY_TURNS = 8; // 4 échanges user/assistant conservés

// ─── Dispatch des outils ──────────────────────────────────────────────────────

async function dispatchTool(
  toolName: string,
  toolInput: Record<string, unknown>,
  tenantId: UUID,
  userId: UUID
): Promise<ToolResult> {
  try {
    switch (toolName) {
      case "searchCatalog":
        return await searchCatalog(toolInput, tenantId);
      case "updateStock":
        return await updateStock(toolInput, tenantId, userId);
      case "createExpense":
        return await createExpense(toolInput, tenantId, userId);
      case "draftVoiceQuote":
        return await draftVoiceQuote(toolInput, tenantId, userId);
      case "generateLocalSEOPost":
        return await generateLocalSEOPost(toolInput, tenantId);
      default:
        return { success: false, error: `Outil inconnu : ${toolName}` };
    }
  } catch (err) {
    // Une exception d'outil ne doit jamais casser la boucle : le LLM reçoit l'erreur et la reformule.
    console.error(`[agent] tool ${toolName} threw:`, err);
    return { success: false, error: "Erreur interne de l'outil." };
  }
}

/** Retire le HTML volumineux avant de renvoyer le résultat au LLM (économie de tokens). */
function resultForLlm(result: ToolResult): string {
  const data = result.data as Record<string, unknown> | undefined;
  if (data && typeof data === "object" && "html_preview" in data) {
    const { html_preview: _omit, ...rest } = data;
    return JSON.stringify({ ...result, data: rest });
  }
  if (data && typeof data === "object" && "markdown_content" in data) {
    const { markdown_content: _omit, ...rest } = data;
    return JSON.stringify({ ...result, data: rest });
  }
  return JSON.stringify(result);
}

// ─── Boucle de raisonnement ───────────────────────────────────────────────────

export async function runAgentLoop(req: AgentChatRequest): Promise<AgentChatResponse> {
  const startTime = Date.now();
  const { user_message, tenant_id, user_id } = req;
  // La clé de session est scopée tenant+user : impossible de lire la session d'un autre.
  const sessionKey = `${tenant_id}:${user_id}:${req.session_key}`;
  const llm = getLlm();

  const [session, activeChantiers] = await Promise.all([
    getSessionState(sessionKey, tenant_id, user_id),
    getActiveChantiers(tenant_id),
  ]);

  const system = buildSystemPrompt({
    session,
    activeChantiers,
    currentDate: new Date().toISOString().split("T")[0]!,
  });

  const history: ChatTurn[] = session.context.history ?? [];
  const messages: LlmMessage[] = [
    ...history.map((t): LlmMessage => ({ role: t.role, content: t.content })),
    { role: "user", content: user_message },
  ];

  const actionsExecuted: ExecutedAction[] = [];
  let finalResponse = "";

  for (let i = 0; i < MAX_TOOL_ITERATIONS; i++) {
    const res = await llm.chat({ system, messages, tools: AGENT_TOOLS });

    if (res.toolCalls.length === 0) {
      finalResponse = res.text;
      break;
    }

    messages.push({ role: "assistant", content: res.text, toolCalls: res.toolCalls });

    // Appels indépendants du même tour exécutés en parallèle (ex: 2 dépenses) ;
    // l'ordre des résultats est conservé.
    const results = await Promise.all(
      res.toolCalls.map(async (call) => {
        const t0 = Date.now();
        const result = await dispatchTool(call.name, call.input, tenant_id, user_id);
        return { call, result, duration_ms: Date.now() - t0 };
      })
    );

    for (const { call, result, duration_ms } of results) {
      actionsExecuted.push({ tool: call.name, input: call.input, result, duration_ms });

      // On mémorise le chantier seulement si l'outil a réussi (donc chantier validé côté tenant).
      const cid = call.input["chantier_id"];
      if (result.success && typeof cid === "string") {
        await updateSessionState(sessionKey, { last_chantier_id: cid });
      }

      messages.push({ role: "tool", toolCallId: call.id, content: resultForLlm(result) });
    }
  }

  if (!finalResponse) {
    finalResponse = actionsExecuted.length
      ? "Actions exécutées — vérifie le détail."
      : "Je n'ai pas compris. Reformule ?";
  }

  // Historique texte uniquement (pas les blocs d'outils) pour garder le contexte léger.
  const newHistory: ChatTurn[] = [
    ...history,
    { role: "user" as const, content: user_message },
    { role: "assistant" as const, content: finalResponse },
  ].slice(-MAX_HISTORY_TURNS);
  await updateSessionState(sessionKey, { context: { history: newHistory } });

  // Le journal ne doit jamais faire échouer une action déjà commitée.
  const { error: logErr } = await supabaseAdmin.from("agent_actions_log").insert({
    tenant_id,
    user_id,
    session_key: sessionKey,
    user_message,
    ai_response: finalResponse,
    tools_called: actionsExecuted.map((a) => a.tool),
    actions_executed: actionsExecuted,
    model_used: llm.model,
    duration_ms: Date.now() - startTime,
  });
  if (logErr) console.error("[agent] log insert failed:", logErr.message);

  return {
    success: true,
    ai_response: finalResponse,
    actions_executed: actionsExecuted,
    session_key: req.session_key,
  };
}
