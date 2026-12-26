"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from "react";

/**
 * Cut-out puppet presenter: the photo is split at the lips and the top of the head
 * lifts with the loudness of the audio, like a paper cut-out cartoon: no mouth
 * interior, the gap just shows whatever is behind.
 *
 * Geometry is in % of the photo (public/presenter.png is 1525 x 2047):
 *  - lips seam at y = 835 px
 */
const PHOTO = "/presenter.webp";
const ASPECT = 1525 / 2047;
const CUT = (835 / 2047) * 100;
const MAX_OPEN = (110 / 2047) * 100;
/** Voice gain before the limiter, so it stays above the music (more only adds distortion). */
const VOICE_BOOST = 2.2;

export type PresenterHandle = {
  /** Plays an audio file and animates the mouth; resolves when it ends or is stopped. */
  speak: (src: string) => Promise<void>;
  /**
   * Call inside a click/keypress handler: lets later speak() calls play without a
   * gesture (Safari / iPhone block audio that does not start from a tap).
   */
  unlock: () => void;
  /** Drives the mouth live from the microphone. Returns a stop function. */
  listenToMicrophone: () => Promise<() => void>;
  stop: () => void;
  /** Pauses the current audio without ending its speak() promise. */
  pause: () => void;
  /** Resumes audio paused by pause(). */
  resume: () => void;
};

type Props = {
  className?: string;
  /** Freezes the mouth at an opening between 0 and 1 (for previews and tests). */
  forceOpen?: number;
  /** Told when an audio starts and stops playing. */
  onSpeakingChange?: (speaking: boolean) => void;
};

/** 0.1 s of silence, used to unlock the audio element during a gesture. */
function silentWav() {
  const rate = 8000;
  const samples = rate / 10;
  const buf = new ArrayBuffer(44 + samples);
  const v = new DataView(buf);
  const str = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + samples, true);
  str(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true); // 8-bit
  str(36, "data");
  v.setUint32(40, samples, true);
  for (let i = 0; i < samples; i++) v.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}

const Presenter = forwardRef<PresenterHandle, Props>(function Presenter(
  { className, forceOpen, onSpeakingChange },
  ref,
) {
  const rootRef = useRef<HTMLDivElement>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const boostRef = useRef<GainNode | null>(null);
  // One audio element for the whole life of the component: once unlocked by a
  // gesture, iOS lets it play any later source.
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pendingRef = useRef<(() => void) | null>(null);
  const micRef = useRef<MediaStream | null>(null);
  const forceRef = useRef(forceOpen);
  const speakingRef = useRef(onSpeakingChange);

  useEffect(() => {
    forceRef.current = forceOpen;
    speakingRef.current = onSpeakingChange;
  }, [forceOpen, onSpeakingChange]);

  const ensureAudio = useCallback(() => {
    if (!ctxRef.current) {
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.2;
      // The voice is boosted so it stays above the music, with a limiter so the
      // loud bits do not crackle.
      const boost = ctx.createGain();
      boost.gain.value = VOICE_BOOST;
      const limiter = ctx.createDynamicsCompressor();
      // Only the peaks are held back (measured: about +4.5 dB louder overall, no clipping).
      limiter.threshold.value = -3;
      limiter.knee.value = 1;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.001;
      limiter.release.value = 0.1;
      boost.connect(limiter).connect(ctx.destination);
      ctxRef.current = ctx;
      analyserRef.current = analyser;
      boostRef.current = boost;
    }
    const ctx = ctxRef.current;
    const analyser = analyserRef.current!;
    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = "auto";
      audio.setAttribute("playsinline", "");
      ctx.createMediaElementSource(audio).connect(analyser);
      audioRef.current = audio;
    }
    analyser.connect(boostRef.current!);
    ctx.resume().catch(() => {});
    return { ctx, analyser, audio: audioRef.current };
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

  const finish = useCallback(() => {
    const resolve = pendingRef.current;
    pendingRef.current = null;
    if (resolve) {
      speakingRef.current?.(false);
      resolve();
    }
  }, []);

  const stop = useCallback(() => {
    audioRef.current?.pause();
    finish();
    micRef.current?.getTracks().forEach((t) => t.stop());
    micRef.current = null;
  }, [finish]);

  useImperativeHandle(
    ref,
    () => ({
      speak(src) {
        stop();
        const { audio } = ensureAudio();
        return new Promise<void>((resolve, reject) => {
          pendingRef.current = resolve;
          audio.onended = finish;
          audio.onerror = () => {
            pendingRef.current = null;
            speakingRef.current?.(false);
            reject(new Error(`Impossible de lire ${src}`));
          };
          audio.src = src;
          audio
            .play()
            .then(() => speakingRef.current?.(true))
            .catch((e) => {
              pendingRef.current = null;
              reject(e);
            });
        });
      },
      unlock() {
        const { audio } = ensureAudio();
        if (pendingRef.current) return; // already talking
        audio.onended = null;
        audio.onerror = null;
        audio.src = silentWav();
        audio.play().catch(() => {});
      },
      async listenToMicrophone() {
        stop();
        const { ctx, analyser } = ensureAudio();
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
      pause() {
        if (pendingRef.current) audioRef.current?.pause();
      },
      resume() {
        if (pendingRef.current) audioRef.current?.play().catch(() => {});
      },
    }),
    [ensureAudio, finish, stop],
  );

  useEffect(
    () => () => {
      stop();
      void ctxRef.current?.close();
      ctxRef.current = null;
      analyserRef.current = null;
      boostRef.current = null;
      audioRef.current = null;
    },
    [stop],
  );

  const layer = "absolute inset-0 h-full w-full select-none bg-contain bg-no-repeat";

  return (
    <div
      ref={rootRef}
      className={`relative ${className ?? ""}`}
      style={{ aspectRatio: ASPECT, ["--open" as string]: 0 }}
    >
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
