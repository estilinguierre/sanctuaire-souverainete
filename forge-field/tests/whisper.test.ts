import { beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.hoisted(() => vi.fn());
vi.mock("openai", () => ({
  default: class {
    audio = { transcriptions: { create } };
  },
}));

import { audioExtensionFor, transcribeAudioWithWhisper } from "@/lib/utils/whisper";

beforeEach(() => {
  vi.clearAllMocks();
  create.mockResolvedValue({ text: "  3 vannes DN50  " });
});

describe("audioExtensionFor", () => {
  it.each([
    ["audio/webm", "webm"],
    ["audio/webm;codecs=opus", "webm"],
    ["Audio/WebM; codecs=opus", "webm"],
    ["audio/mp4", "mp4"], // Safari / iOS
    ["audio/x-m4a", "m4a"],
    ["audio/ogg;codecs=opus", "ogg"],
    ["audio/wav", "wav"],
    ["audio/mpeg", "mp3"],
    ["application/x-evil", "webm"],
    ["", "webm"],
  ])("%s → .%s", (mime, ext) => expect(audioExtensionFor(mime)).toBe(ext));
});

describe("transcribeAudioWithWhisper", () => {
  it("nomme le fichier d'après le format réel (iPhone = mp4) et force le français", async () => {
    const text = await transcribeAudioWithWhisper(Buffer.from([1, 2, 3]), "audio/mp4");
    expect(text).toBe("3 vannes DN50"); // espaces retirés
    const arg = create.mock.calls[0]![0];
    expect(arg.file.name).toBe("audio.mp4");
    expect(arg.file.type).toBe("audio/mp4");
    expect(arg).toMatchObject({ model: "whisper-1", language: "fr" });
    expect(arg.prompt).toContain("IPN");
  });

  it("propage l'erreur du service (la route la masque au client)", async () => {
    create.mockRejectedValue(new Error("boom"));
    await expect(transcribeAudioWithWhisper(Buffer.from([1]))).rejects.toThrow("boom");
  });
});
