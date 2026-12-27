import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth", () => ({ authenticate: vi.fn() }));
vi.mock("@/lib/rateLimit", () => ({ checkRateLimit: vi.fn() }));
vi.mock("@/lib/agent/orchestrator", () => ({ runAgentLoop: vi.fn() }));
vi.mock("@/lib/utils/whisper", () => ({ transcribeAudioWithWhisper: vi.fn() }));

import { authenticate } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";
import { runAgentLoop } from "@/lib/agent/orchestrator";
import { transcribeAudioWithWhisper } from "@/lib/utils/whisper";
import { GET, POST } from "@/app/api/agent/chat/route";

const AUTH = { role: "employe" as const, tenantId: "11111111-1111-4111-8111-111111111111", userId: "22222222-2222-4222-8222-222222222222" };
const mAuth = vi.mocked(authenticate);
const mLimit = vi.mocked(checkRateLimit);
const mRun = vi.mocked(runAgentLoop);
const mWhisper = vi.mocked(transcribeAudioWithWhisper);

const jsonReq = (body: unknown, raw = false) =>
  new NextRequest("http://localhost/api/agent/chat", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer t" },
    body: raw ? (body as string) : JSON.stringify(body),
  });
const formReq = (fields: Record<string, string | File>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  return new NextRequest("http://localhost/api/agent/chat", { method: "POST", headers: { authorization: "Bearer t" }, body: fd });
};
const audio = (bytes = 100) => new File([new Uint8Array(bytes).fill(1)], "a.webm", { type: "audio/webm" });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mAuth.mockResolvedValue(AUTH);
  mLimit.mockResolvedValue({ allowed: true });
  mRun.mockResolvedValue({ success: true, ai_response: "✓ fait", actions_executed: [], session_key: "s1" });
});

describe("POST /api/agent/chat", () => {
  it("renvoie { success, ai_response, actions_executed } + meta", async () => {
    const res = await POST(jsonReq({ user_message: "salut", session_key: "s1" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true, ai_response: "✓ fait", actions_executed: [], session_key: "s1", meta: { tools_invoked: 0 } });
  });

  it("401 sans identité valide, sans exécuter l'agent", async () => {
    mAuth.mockResolvedValue(null);
    const res = await POST(jsonReq({ user_message: "salut" }));
    expect(res.status).toBe(401);
    expect(mRun).not.toHaveBeenCalled();
  });

  it("tenant et user viennent de l'authentification : ceux du corps (usurpation) sont ignorés", async () => {
    await POST(jsonReq({ user_message: "salut", tenant_id: "99999999-9999-4999-8999-999999999999", user_id: "88888888-8888-4888-8888-888888888888" }));
    expect(mRun).toHaveBeenCalledWith(expect.objectContaining({ tenant_id: AUTH.tenantId, user_id: AUTH.userId }));
  });

  it("génère une session_key si absente et nettoie les espaces du message", async () => {
    await POST(jsonReq({ user_message: "  3 vannes  " }));
    const arg = mRun.mock.calls[0]![0];
    expect(arg.user_message).toBe("3 vannes");
    expect(arg.session_key).toMatch(/^[0-9a-f-]{36}$/);
  });

  it.each([
    ["message vide", { user_message: "" }],
    ["message absent", {}],
    ["message espaces", { user_message: "   " }],
    ["message trop long", { user_message: "x".repeat(10_001) }],
    ["message non-texte", { user_message: 42 }],
    ["session_key avec caractères dangereux", { user_message: "a", session_key: "a:b'; --" }],
    ["corps = tableau", [1, 2]],
  ])("400 : %s", async (_l, body) => {
    const res = await POST(jsonReq(body));
    expect(res.status).toBe(400);
    expect((await res.json()).success).toBe(false);
    expect(mRun).not.toHaveBeenCalled();
  });

  it("400 (et non 500) pour un JSON malformé", async () => {
    const res = await POST(jsonReq("{pas du json", true));
    expect(res.status).toBe(400);
  });

  it("500 générique : le détail de l'erreur interne ne fuit pas", async () => {
    mRun.mockRejectedValue(new Error("password=hunter2 host=db.internal"));
    const res = await POST(jsonReq({ user_message: "salut" }));
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toMatch(/hunter2|db\.internal/);
  });
});

describe("POST /api/agent/chat — audio", () => {
  it("transcrit l'audio (Whisper) et passe la transcription à l'agent", async () => {
    mWhisper.mockResolvedValue("J'ai rentré 3 vannes");
    const res = await POST(formReq({ audio_file: audio(), session_key: "s1" }));
    expect(res.status).toBe(200);
    expect(mWhisper).toHaveBeenCalledWith(expect.any(Buffer), "audio/webm");
    expect(mRun).toHaveBeenCalledWith(expect.objectContaining({ user_message: "J'ai rentré 3 vannes", session_key: "s1" }));
  });

  it("l'audio prévaut sur un texte envoyé en même temps", async () => {
    mWhisper.mockResolvedValue("texte dicté");
    await POST(formReq({ audio_file: audio(), user_message: "texte tapé" }));
    expect(mRun).toHaveBeenCalledWith(expect.objectContaining({ user_message: "texte dicté" }));
  });

  it("accepte un message texte en multipart sans audio", async () => {
    await POST(formReq({ user_message: "salut" }));
    expect(mWhisper).not.toHaveBeenCalled();
    expect(mRun).toHaveBeenCalledWith(expect.objectContaining({ user_message: "salut" }));
  });

  it("422 si Whisper échoue, sans divulguer l'erreur", async () => {
    mWhisper.mockRejectedValue(new Error("401 Incorrect API key sk-live-SECRET"));
    const res = await POST(formReq({ audio_file: audio() }));
    expect(res.status).toBe(422);
    expect(JSON.stringify(await res.json())).not.toContain("SECRET");
    expect(mRun).not.toHaveBeenCalled();
  });

  it("400 si la transcription est vide (silence)", async () => {
    mWhisper.mockResolvedValue("");
    expect((await POST(formReq({ audio_file: audio() }))).status).toBe(400);
    expect(mRun).not.toHaveBeenCalled();
  });

  it("413 si l'audio dépasse 10 Mo (avant tout appel Whisper)", async () => {
    const res = await POST(formReq({ audio_file: audio(10 * 1024 * 1024 + 1) }));
    expect(res.status).toBe(413);
    expect(mWhisper).not.toHaveBeenCalled();
  });

  it("400 si le fichier audio est vide", async () => {
    expect((await POST(formReq({ audio_file: audio(0) }))).status).toBe(400);
    expect(mWhisper).not.toHaveBeenCalled();
  });

  it("413 si la dictée transcrite est démesurée", async () => {
    mWhisper.mockResolvedValue("a".repeat(10_001));
    expect((await POST(formReq({ audio_file: audio() }))).status).toBe(413);
    expect(mRun).not.toHaveBeenCalled();
  });
});

describe("GET /api/agent/chat", () => {
  it("health check", async () => {
    expect((await GET()).status).toBe(200);
  });
});

describe("POST /api/agent/chat — limitation de débit", () => {
  it("applique les règles de chat de l'utilisateur authentifié (clés liées à son identité)", async () => {
    await POST(jsonReq({ user_message: "salut" }));
    expect(mLimit).toHaveBeenCalledTimes(1);
    expect(mLimit.mock.calls[0]![0].map((r) => r.key)).toEqual([
      `chat:min:user:${AUTH.userId}`, `chat:day:user:${AUTH.userId}`, `chat:day:tenant:${AUTH.tenantId}`,
    ]);
  });

  it("429 + Retry-After : ni lecture du corps, ni Whisper, ni LLM", async () => {
    mLimit.mockResolvedValue({ allowed: false, reason: "limited", retryAfter: 23, label: "chat/min" });
    const res = await POST(jsonReq({ user_message: "salut" }));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("23");
    expect(mRun).not.toHaveBeenCalled();
    expect(mWhisper).not.toHaveBeenCalled();
  });

  it("503 si le limiteur est indisponible (fail-closed) : le LLM n'est pas appelé", async () => {
    mLimit.mockResolvedValue({ allowed: false, reason: "unavailable" });
    expect((await POST(jsonReq({ user_message: "salut" }))).status).toBe(503);
    expect(mRun).not.toHaveBeenCalled();
  });

  it("l'authentification passe avant la limitation (un anonyme ne consomme aucun quota)", async () => {
    mAuth.mockResolvedValue(null);
    expect((await POST(jsonReq({ user_message: "salut" }))).status).toBe(401);
    expect(mLimit).not.toHaveBeenCalled();
  });

  it("une dictée passe aussi par le compteur audio, évalué avant Whisper", async () => {
    mWhisper.mockResolvedValue("ok");
    await POST(formReq({ audio_file: audio() }));
    expect(mLimit).toHaveBeenCalledTimes(2);
    expect(mLimit.mock.calls[1]![0].map((r) => r.label)).toEqual(["audio/min"]);
  });

  it("audio bloqué par le compteur audio : 429 sans appeler Whisper", async () => {
    mLimit.mockResolvedValueOnce({ allowed: true }).mockResolvedValueOnce({ allowed: false, reason: "limited", retryAfter: 9, label: "audio/min" });
    const res = await POST(formReq({ audio_file: audio() }));
    expect(res.status).toBe(429);
    expect(mWhisper).not.toHaveBeenCalled();
    expect(mRun).not.toHaveBeenCalled();
  });

  it("un message texte ne consomme pas le compteur audio", async () => {
    await POST(formReq({ user_message: "salut" }));
    expect(mLimit).toHaveBeenCalledTimes(1);
  });
});
