"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type PttState = "idle" | "recording" | "denied" | "unsupported";

const MAX_MS = 60_000; // coupe automatiquement après 1 min
const MIN_MS = 400; // en dessous : appui accidentel, on ignore

/** Choisit un format que le navigateur sait enregistrer (webm sur Chrome/Android, mp4 sur Safari/iOS). */
function pickMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((m) =>
    MediaRecorder.isTypeSupported(m)
  );
}

/**
 * Push-to-talk : start() au début de l'appui, stop() au relâchement → onAudio(blob).
 * Le micro est libéré dès l'arrêt (pas de voyant micro qui reste allumé).
 */
export function usePushToTalk(onAudio: (blob: Blob) => void) {
  const [state, setState] = useState<PttState>(
    typeof window !== "undefined" && (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined")
      ? "unsupported"
      : "idle"
  );
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wantStop = useRef(false);
  const cb = useRef(onAudio);
  cb.current = onAudio;

  const release = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    rec.current?.stream.getTracks().forEach((t) => t.stop());
    rec.current = null;
  }, []);

  const stop = useCallback(() => {
    wantStop.current = true; // l'utilisateur a relâché, même si le micro n'est pas encore prêt
    if (rec.current && rec.current.state === "recording") rec.current.stop();
  }, []);

  const start = useCallback(async () => {
    if (rec.current || state === "unsupported") return;
    wantStop.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (wantStop.current) {
        // relâché pendant la demande de permission
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const mimeType = pickMime();
      const r = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size > 0 && chunks.current.push(e.data);
      r.onstop = () => {
        const long = Date.now() - startedAt.current >= MIN_MS;
        const blob = new Blob(chunks.current, { type: r.mimeType || mimeType || "audio/webm" });
        release();
        setState("idle");
        if (long && blob.size > 0) cb.current(blob);
      };
      rec.current = r;
      startedAt.current = Date.now();
      r.start();
      setState("recording");
      timer.current = setTimeout(stop, MAX_MS);
    } catch (e) {
      release();
      setState(e instanceof DOMException && e.name === "NotAllowedError" ? "denied" : "unsupported");
    }
  }, [release, state, stop]);

  useEffect(() => release, [release]);

  return { state, start, stop };
}
