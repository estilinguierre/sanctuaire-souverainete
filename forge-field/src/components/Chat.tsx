"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, ApiError } from "@/lib/apiClient";
import { usePushToTalk } from "@/hooks/usePushToTalk";

interface Action {
  tool: string;
  result: { success: boolean; error?: string; data?: { html_preview?: string } };
}
interface Msg {
  role: "user" | "assistant" | "error";
  text: string;
  actions?: Action[];
}
interface ChatResponse {
  ai_response: string;
  actions_executed: Action[];
}

const TOOL_LABELS: Record<string, string> = {
  searchCatalog: "Recherche catalogue",
  updateStock: "Stock",
  createExpense: "Dépense",
  draftVoiceQuote: "Devis",
  generateLocalSEOPost: "Article SEO",
};

function newSessionKey(): string {
  try {
    const saved = sessionStorage.getItem("ff_session");
    if (saved) return saved;
    const k = crypto.randomUUID();
    sessionStorage.setItem("ff_session", k);
    return k;
  } catch {
    return crypto.randomUUID();
  }
}

export function Chat({ token }: { token: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const session = useRef<string>("");
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    session.current = newSessionKey();
  }, []);
  useEffect(() => {
    // bloc { } : un effet ne doit rien retourner (sinon React tente d'appeler le résultat au démontage)
    bottom.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [msgs, busy]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function send(body: BodyInit, shownText: string) {
    setBusy(true);
    setMsgs((m) => [...m, { role: "user", text: shownText }]);
    try {
      const res = await api<ChatResponse>("/api/agent/chat", token, { method: "POST", body });
      setMsgs((m) => [...m, { role: "assistant", text: res.ai_response, actions: res.actions_executed }]);
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError("Erreur inattendue.", 0);
      if (err.status === 429 && err.retryAfter) setCooldown(err.retryAfter);
      setMsgs((m) => [...m, { role: "error", text: err.message }]);
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy || cooldown > 0) return;
    setText("");
    void send(JSON.stringify({ user_message: t, session_key: session.current }), t);
  }

  const ptt = usePushToTalk((blob) => {
    if (busy || cooldown > 0) return;
    const fd = new FormData();
    fd.append("audio_file", new File([blob], "dictee", { type: blob.type }));
    fd.append("session_key", session.current);
    void send(fd, "🎤 Dictée vocale…");
  });

  const blocked = busy || cooldown > 0;
  const pttLabel =
    ptt.state === "recording" ? "Relâche pour envoyer" : ptt.state === "denied" ? "Micro refusé" : ptt.state === "unsupported" ? "Micro indisponible" : "Maintiens pour parler";

  return (
    <section className="chat" aria-label="Conversation avec Jarvis">
      <ol className="msgs" aria-live="polite">
        {msgs.length === 0 && (
          <li className="muted empty">
            Dis ou écris par exemple : « J'ai déposé 3 vannes DN50 », « Plein de gasoil 85 € chez Total », « Devis pour Legrand… ».
          </li>
        )}
        {msgs.map((m, i) => (
          <li key={i} className={`msg ${m.role}`}>
            <p>{m.text}</p>
            {m.actions?.filter((a) => a.tool !== "searchCatalog").map((a, j) => (
              <span key={j} className={`chip ${a.result.success ? "ok" : "ko"}`} title={a.result.error}>
                {a.result.success ? "✓" : "✗"} {TOOL_LABELS[a.tool] ?? a.tool}
              </span>
            ))}
            {m.actions?.map((a, j) =>
              a.result.data?.html_preview ? (
                <details key={`q${j}`}>
                  <summary>Aperçu du devis</summary>
                  {/* sandbox vide : aucun script, aucun accès au site, même si le contenu était hostile */}
                  <iframe title="Aperçu du devis" sandbox="" srcDoc={a.result.data.html_preview} />
                </details>
              ) : null
            )}
          </li>
        ))}
        {busy && <li className="msg assistant muted">Jarvis réfléchit…</li>}
        <div ref={bottom} />
      </ol>

      {cooldown > 0 && <p role="status" className="muted center">Trop de messages — reprise dans {cooldown} s.</p>}

      <form className="composer" onSubmit={submit}>
        <button
          type="button"
          className={`ptt ${ptt.state}`}
          aria-label={pttLabel}
          disabled={blocked || ptt.state === "unsupported"}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            void ptt.start();
          }}
          onPointerUp={ptt.stop}
          onPointerCancel={ptt.stop}
          onKeyDown={(e) => (e.key === " " || e.key === "Enter") && !e.repeat && (e.preventDefault(), void ptt.start())}
          onKeyUp={(e) => (e.key === " " || e.key === "Enter") && ptt.stop()}
          onContextMenu={(e) => e.preventDefault()}
        >
          <span aria-hidden>{ptt.state === "recording" ? "●" : "🎤"}</span>
          <small>{pttLabel}</small>
        </button>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ou écris ici…"
          aria-label="Message"
          maxLength={10000}
          disabled={blocked}
        />
        <button className="primary" disabled={blocked || !text.trim()}>Envoyer</button>
      </form>
    </section>
  );
}
