"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

/**
 * Records the ceremony tab (picture + every sound of the page: voice, music, sfx)
 * with the browser's screen capture, then hands the video over as a download.
 * Everything stays on this computer: nothing is uploaded.
 */

export type RecorderState =
  | { kind: "idle" }
  | { kind: "recording"; since: number; withSound: boolean }
  | { kind: "done"; url: string; name: string; size: number }
  | { kind: "error"; message: string };

// MP4 first (plays everywhere, Chrome/Edge support it), WebM otherwise.
const TYPES = [
  "video/mp4;codecs=avc1.640028,mp4a.40.2",
  "video/mp4;codecs=avc1,mp4a",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

export function useRecorder() {
  const [state, setState] = useState<RecorderState>({ kind: "idle" });
  const recorder = useRef<MediaRecorder | null>(null);

  const stop = useCallback(() => {
    const r = recorder.current;
    if (r && r.state !== "inactive") r.stop();
  }, []);

  // Must run inside a click or key press: the browser then asks what to share
  // (choose "this tab" and keep "share tab audio" ticked).
  const start = useCallback(async () => {
    if (recorder.current) return;
    if (!navigator.mediaDevices?.getDisplayMedia || typeof MediaRecorder === "undefined") {
      setState({ kind: "error", message: "Ce navigateur ne sait pas enregistrer : utilise Chrome ou Edge." });
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30, width: { ideal: 1920 }, height: { ideal: 1080 }, cursor: "never" },
        audio: { suppressLocalAudioPlayback: false, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        preferCurrentTab: true,
        selfBrowserSurface: "include",
        surfaceSwitching: "exclude",
      } as DisplayMediaStreamOptions);
    } catch {
      setState({ kind: "idle" }); // cancelled in the browser's dialog
      return;
    }

    const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
    const r = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000, audioBitsPerSecond: 192_000 });
    const chunks: Blob[] = [];
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    r.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      recorder.current = null;
      const type = r.mimeType || mimeType || "video/webm";
      const blob = new Blob(chunks, { type });
      const d = new Date();
      const two = (n: number) => String(n).padStart(2, "0");
      const stamp = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}_${two(d.getHours())}h${two(d.getMinutes())}`;
      const name = `FriendAwards-ceremonie-${stamp}.${type.includes("mp4") ? "mp4" : "webm"}`;
      // No automatic download: the button shows up at the end of the show.
      setState({ kind: "done", url: URL.createObjectURL(blob), name, size: blob.size });
    };
    // Sharing stopped from the browser's own bar: keep what was recorded.
    stream.getVideoTracks()[0]?.addEventListener("ended", () => r.state !== "inactive" && r.stop());

    r.start(1000);
    recorder.current = r;
    setState({ kind: "recording", since: Date.now(), withSound: stream.getAudioTracks().length > 0 });
  }, []);

  // Follows the ceremony's pause, so the pause screen is not in the video.
  const pause = useCallback(() => recorder.current?.state === "recording" && recorder.current.pause(), []);
  const resume = useCallback(() => recorder.current?.state === "paused" && recorder.current.resume(), []);

  // Warn before closing the tab mid-recording: the video would be lost.
  useEffect(() => {
    if (state.kind !== "recording") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [state.kind]);

  useEffect(() => () => recorder.current?.stop(), []);

  return { state, start, stop, pause, resume, dismiss: () => setState({ kind: "idle" }) };
}

const stopClick = (e: React.MouseEvent) => e.stopPropagation();

/** Lobby button to start recording (not shown once the show has started). */
export function RecordButton({ state, onStart }: { state: RecorderState; onStart: () => void }) {
  if (state.kind === "recording") {
    return (
      <p className="flex items-center justify-center gap-2 text-sm text-rose-300" onClick={stopClick}>
        ✓ La cérémonie sera filmée{state.withSound ? "" : " (mais sans le son !)"} : la vidéo sera à télécharger à la
        fin
      </p>
    );
  }
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        e.currentTarget.blur(); // so Space still lifts the curtain afterwards
        onStart();
      }}
      className="glass rounded-full px-5 py-2.5 text-sm transition hover:border-rose-400/60 hover:text-rose-200"
    >
      🔴 Enregistrer la vidéo de la cérémonie
    </button>
  );
}

/**
 * Nothing while recording. Once the video has stopped (end of the show, or R),
 * the download button: it is never in the video itself.
 */
export function RecorderPanel({ state, onDismiss }: { state: RecorderState; onDismiss: () => void }) {
  const mb = state.kind === "done" ? Math.max(1, Math.round(state.size / 1e6)) : 0;
  return (
    <AnimatePresence>
      {(state.kind === "done" || state.kind === "error") && (
        <motion.div
          key="done"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          onClick={stopClick}
          className="glass absolute bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-4 rounded-full py-2.5 pl-6 pr-2.5 text-sm"
        >
          {state.kind === "done" ? (
            <>
              <span>🎬 La vidéo de la cérémonie est prête ({mb} Mo)</span>
              <a
                href={state.url}
                download={state.name}
                className="rounded-full bg-gold px-5 py-2.5 font-bold text-black hover:bg-[#ffe08f]"
              >
                Télécharger la vidéo
              </a>
            </>
          ) : (
            <span className="text-rose-300">{state.message}</span>
          )}
          <button onClick={onDismiss} aria-label="Fermer" className="px-2 text-white/50 hover:text-white">
            ✕
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
