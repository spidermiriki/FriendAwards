"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from "react";

/**
 * Cut-out puppet presenter: the photo is split at the lips and the top of the head
 * lifts with the loudness of the audio, like a paper cut-out cartoon.
 *
 * Geometry is in % of the photo (public/presenter.png is 1525 x 2047):
 *  - lips seam at y = 835 px
 *  - face spans x = 480..1085 px at that height
 */
const PHOTO = "/presenter.webp";
const ASPECT = 1525 / 2047;
const CUT = (835 / 2047) * 100;
const MOUTH_LEFT = (480 / 1525) * 100;
const MOUTH_WIDTH = ((1085 - 480) / 1525) * 100;
const MAX_OPEN = (110 / 2047) * 100;

export type PresenterHandle = {
  /** Plays an audio file and animates the mouth; resolves when it ends. */
  speak: (src: string) => Promise<void>;
  /** Drives the mouth live from the microphone. Returns a stop function. */
  listenToMicrophone: () => Promise<() => void>;
  stop: () => void;
};

type Props = {
  className?: string;
  /** Freezes the mouth at an opening between 0 and 1 (for previews and tests). */
  forceOpen?: number;
};

const Presenter = forwardRef<PresenterHandle, Props>(function Presenter({ className, forceOpen }, ref) {
  const rootRef = useRef<HTMLDivElement>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const micRef = useRef<MediaStream | null>(null);
  const forceRef = useRef(forceOpen);

  useEffect(() => {
    forceRef.current = forceOpen;
  }, [forceOpen]);

  const ensureAnalyser = useCallback(() => {
    if (!ctxRef.current) {
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.2;
      ctxRef.current = ctx;
      analyserRef.current = analyser;
    }
    void ctxRef.current.resume();
    return { ctx: ctxRef.current, analyser: analyserRef.current! };
  }, []);

  // Animation loop: loudness -> mouth opening, written to a CSS variable (no re-render).
  useEffect(() => {
    let frame = 0;
    let open = 0;
    const buf = new Float32Array(1024);
    const tick = () => {
      const analyser = analyserRef.current;
      let target = 0;
      if (analyser) {
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length);
        // Noise gate, then a curve that snaps open on syllables.
        target = Math.min(1, Math.max(0, (rms - 0.015) * 7));
        target = Math.pow(target, 0.7);
      }
      // Fast attack, quick release: the choppy "flap" of a cut-out puppet.
      open += (target - open) * (target > open ? 0.6 : 0.35);
      if (open < 0.02) open = 0;
      if (forceRef.current !== undefined) open = forceRef.current;
      rootRef.current?.style.setProperty("--open", open.toFixed(3));
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, []);

  const stop = useCallback(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    micRef.current?.getTracks().forEach((t) => t.stop());
    micRef.current = null;
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      speak(src) {
        stop();
        const { ctx, analyser } = ensureAnalyser();
        const audio = new Audio(src);
        audio.crossOrigin = "anonymous";
        audioRef.current = audio;
        const source = ctx.createMediaElementSource(audio);
        source.connect(analyser);
        analyser.connect(ctx.destination);
        return new Promise<void>((resolve, reject) => {
          audio.onended = () => {
            source.disconnect();
            resolve();
          };
          audio.onerror = () => reject(new Error(`Impossible de lire ${src}`));
          audio.play().catch(reject);
        });
      },
      async listenToMicrophone() {
        stop();
        const { ctx, analyser } = ensureAnalyser();
        analyser.disconnect(); // never play the mic back through the speakers (feedback)
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        micRef.current = stream;
        const source = ctx.createMediaStreamSource(stream);
        source.connect(analyser);
        return () => {
          source.disconnect();
          stop();
        };
      },
      stop,
    }),
    [ensureAnalyser, stop],
  );

  useEffect(() => () => {
    stop();
    void ctxRef.current?.close();
  }, [stop]);

  const layer = "absolute inset-0 h-full w-full select-none bg-contain bg-no-repeat";

  return (
    <div
      ref={rootRef}
      className={`relative ${className ?? ""}`}
      style={{ aspectRatio: ASPECT, ["--open" as string]: 0 }}
    >
      {/* Inside of the mouth, revealed when the head lifts. */}
      <div
        aria-hidden
        className="absolute overflow-hidden rounded-[30%/50%] bg-[#2a040a]"
        style={{
          left: `${MOUTH_LEFT}%`,
          width: `${MOUTH_WIDTH}%`,
          top: `calc(${CUT}% - var(--open) * ${MAX_OPEN}% - 1%)`,
          height: `calc(var(--open) * ${MAX_OPEN}% + 1.5%)`,
        }}
      >
        <div className="absolute bottom-0 left-1/2 h-[70%] w-[45%] -translate-x-1/2 translate-y-1/3 rounded-[50%] bg-[#9a2a3f]" />
      </div>

      {/* Jaw and body: stays still. */}
      <div
        aria-hidden
        className={layer}
        style={{ backgroundImage: `url(${PHOTO})`, clipPath: `inset(${CUT - 0.4}% 0 0 0)` }}
      />

      {/* Top of the head: lifts with the voice, with a tiny tilt for character. */}
      <div
        role="img"
        aria-label="Le présentateur"
        className={layer}
        style={{
          backgroundImage: `url(${PHOTO})`,
          clipPath: `inset(0 0 ${100 - CUT}% 0)`,
          transform: `translateY(calc(var(--open) * -${MAX_OPEN}%)) rotate(calc(var(--open) * -1.5deg))`,
          transformOrigin: `50% ${CUT}%`,
        }}
      />
    </div>
  );
});

export default Presenter;
