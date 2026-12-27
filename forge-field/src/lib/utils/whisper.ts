// Transcription audio via Whisper.
// Défaut : API OpenAI hébergée. Souverain : pointer WHISPER_BASE_URL vers un serveur compatible
// (ex. faster-whisper-server : https://github.com/fedirz/faster-whisper-server).

import OpenAI from "openai";

const openai = new OpenAI({
  // Clé factice si absente : un serveur Whisper local n'en exige pas (le SDK refuse sinon de démarrer).
  apiKey: process.env.OPENAI_API_KEY ?? "local",
  baseURL: process.env.WHISPER_BASE_URL ?? undefined,
});

/**
 * Whisper déduit le format de l'EXTENSION du nom de fichier, pas du type MIME.
 * Chrome/Android enregistrent en webm, Safari/iOS en mp4 : un nom fixe « audio.webm » fait échouer iPhone.
 */
export function audioExtensionFor(mimeType: string): string {
  const base = (mimeType.split(";")[0] ?? "").trim().toLowerCase();
  const map: Record<string, string> = {
    "audio/webm": "webm",
    "video/webm": "webm",
    "audio/mp4": "mp4",
    "video/mp4": "mp4",
    "audio/x-m4a": "m4a",
    "audio/m4a": "m4a",
    "audio/aac": "m4a",
    "audio/ogg": "ogg",
    "audio/opus": "ogg",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/wave": "wav",
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
  };
  return map[base] ?? "webm";
}

export async function transcribeAudioWithWhisper(
  audioBuffer: Buffer,
  mimeType: string = "audio/webm"
): Promise<string> {
  const file = new File([new Uint8Array(audioBuffer)], `audio.${audioExtensionFor(mimeType)}`, { type: mimeType });

  const transcription = await openai.audio.transcriptions.create({
    file,
    model: process.env.WHISPER_MODEL ?? "whisper-1",
    language: "fr",
    prompt:
      "Transcription de terrain pour un artisan BTP. " +
      "Termes techniques : IPN, HEA, DN50, boulon de 12, plein de gasoil, vanne, tuyauterie.",
  });

  return transcription.text.trim();
}
