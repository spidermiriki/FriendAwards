"use client";

import { useRef, useState } from "react";
import Presenter, { type PresenterHandle } from "@/components/Presenter";

/** Test bench for the puppet: talk into the mic or play an audio file. */
export default function PresenterBench({ forceOpen }: { forceOpen?: number }) {
  const presenter = useRef<PresenterHandle>(null);
  const stopMic = useRef<(() => void) | null>(null);
  const [mode, setMode] = useState<"idle" | "mic" | "file">("idle");
  const [error, setError] = useState<string | null>(null);

  const toggleMic = async () => {
    setError(null);
    if (stopMic.current) {
      stopMic.current();
      stopMic.current = null;
      setMode("idle");
      return;
    }
    try {
      stopMic.current = await presenter.current!.listenToMicrophone();
      setMode("mic");
    } catch {
      setError("Micro refusé ou indisponible.");
    }
  };

  const playFile = async (file: File) => {
    setError(null);
    stopMic.current = null;
    const url = URL.createObjectURL(file);
    setMode("file");
    try {
      await presenter.current!.speak(url);
    } catch {
      setError("Impossible de lire ce fichier.");
    } finally {
      URL.revokeObjectURL(url);
      setMode("idle");
    }
  };

  return (
    <main className="flex flex-1 flex-col items-center gap-8 px-4 py-10">
      <h1 className="font-display text-3xl font-black text-foil sm:text-5xl">Test du présentateur</h1>

      <Presenter ref={presenter} forceOpen={forceOpen} className="w-full max-w-md drop-shadow-[0_0_60px_rgba(243,201,105,0.25)]" />

      <div className="flex flex-wrap justify-center gap-4">
        <button
          onClick={toggleMic}
          className="rounded-full bg-gold px-6 py-3 font-bold text-black transition hover:bg-[#ffe08f]"
        >
          {mode === "mic" ? "⏹ Couper le micro" : "🎙 Parler au micro"}
        </button>
        <label className="glass cursor-pointer rounded-full px-6 py-3 font-bold transition hover:border-gold/60">
          🔊 Lire un audio
          <input
            type="file"
            accept="audio/*"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void playFile(f);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {error && <p className="text-sm text-rose-400">{error}</p>}
    </main>
  );
}
