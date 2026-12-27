import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { v4 as uuidv4 } from "uuid";
import { authenticate } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";
import { audioRules, chatRules, rateLimitResponse } from "@/lib/rateLimitRules";
import { runAgentLoop } from "@/lib/agent/orchestrator";
import { transcribeAudioWithWhisper } from "@/lib/utils/whisper";
import type { AgentChatResponse } from "@/types/agent";

const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 Mo (Whisper accepte 25 Mo ; on reste prudent sur mobile)
const MAX_MESSAGE_CHARS = 10_000; // aligné sur draftVoiceQuote.raw_transcription

// ─── Request schema ───────────────────────────────────────────────────────────

const ChatRequestSchema = z.object({
  user_message: z
    .string()
    .min(1, "Le message ne peut pas être vide")
    .max(MAX_MESSAGE_CHARS)
    .optional(),
  session_key: z.string().regex(/^[\w-]{1,128}$/, "session_key invalide").optional(),
});

// ─── POST /api/agent/chat ─────────────────────────────────────────────────────

export async function POST(req: NextRequest): Promise<NextResponse> {
  const startTime = Date.now();

  try {
    // Identité et tenant viennent du JWT — jamais du corps de la requête.
    const auth = await authenticate(req);
    if (!auth) {
      return NextResponse.json(
        { success: false, error: "Non authentifié." },
        { status: 401 }
      );
    }

    // Limitation de débit AVANT tout travail coûteux (lecture du corps, Whisper, LLM).
    const limited = rateLimitResponse(await checkRateLimit(chatRules(auth)));
    if (limited) return limited;

    const contentType = req.headers.get("content-type") ?? "";
    let rawBody: Record<string, unknown>;
    let audioBuffer: Buffer | undefined;
    let audioMimeType: string | undefined;

    // ── Parse body: JSON or multipart (with audio) ──────────────────────────
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const audioFile = formData.get("audio_file");

      if (audioFile instanceof File) {
        if (audioFile.size === 0) {
          return NextResponse.json({ success: false, error: "Fichier audio vide." }, { status: 400 });
        }
        if (audioFile.size > MAX_AUDIO_BYTES) {
          return NextResponse.json(
            { success: false, error: "Audio trop volumineux (10 Mo max)." },
            { status: 413 }
          );
        }
        const audioLimited = rateLimitResponse(await checkRateLimit(audioRules(auth)));
        if (audioLimited) return audioLimited;
        audioBuffer = Buffer.from(await audioFile.arrayBuffer());
        audioMimeType = audioFile.type || "audio/webm";
      }

      rawBody = {
        user_message: formData.get("user_message") ?? undefined,
        session_key: formData.get("session_key") ?? undefined,
      };
    } else {
      try {
        rawBody = (await req.json()) as Record<string, unknown>;
      } catch {
        return NextResponse.json({ success: false, error: "Corps JSON invalide." }, { status: 400 });
      }
    }

    // ── Validate ──────────────────────────────────────────────────────────────
    const parsed = ChatRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Requête invalide",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { tenantId: tenant_id, userId: user_id } = auth;
    let { user_message, session_key } = parsed.data;

    // Auto-generate session_key if not provided
    session_key = session_key ?? uuidv4();

    // ── Transcribe audio if present ───────────────────────────────────────────
    if (audioBuffer) {
      try {
        const transcribed = await transcribeAudioWithWhisper(
          audioBuffer,
          audioMimeType ?? "audio/webm"
        );
        // Audio transcription overrides or supplements text message
        user_message = transcribed;
      } catch (whisperErr) {
        // Détail uniquement dans les logs serveur : il peut contenir des infos d'API.
        console.error("[/api/agent/chat] Whisper error:", whisperErr);
        return NextResponse.json(
          { success: false, error: "Erreur de transcription audio. Réessaie ou tape ton message." },
          { status: 422 }
        );
      }
      if (user_message.length > MAX_MESSAGE_CHARS) {
        return NextResponse.json(
          { success: false, error: "Dictée trop longue. Découpe-la en plusieurs messages." },
          { status: 413 }
        );
      }
    }

    if (!user_message || user_message.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: "Message vide — parle ou écris quelque chose." },
        { status: 400 }
      );
    }

    // ── Run agent ──────────────────────────────────────────────────────────────
    const result: AgentChatResponse = await runAgentLoop({
      user_message: user_message.trim(),
      session_key,
      tenant_id,
      user_id,
    });

    return NextResponse.json(
      {
        ...result,
        meta: {
          duration_ms: Date.now() - startTime,
          tools_invoked: result.actions_executed.length,
        },
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("[/api/agent/chat] Unhandled error:", err);

    return NextResponse.json(
      {
        success: false,
        error: "Erreur interne. Reparle dans un instant.",
        debug:
          process.env.NODE_ENV === "development" && err instanceof Error
            ? err.message
            : undefined,
      },
      { status: 500 }
    );
  }
}

// Health check
export async function GET(): Promise<NextResponse> {
  return NextResponse.json({ status: "ok", agent: "JARVIS — Forge Field" });
}
