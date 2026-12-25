"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { AnimatePresence, motion } from "motion/react";
import { setStageLights } from "@/components/StageLights";

/**
 * Between the two opening speeches: "FriendAwards" dances to the music, then a 7
 * barges in, fights the 6 of 2026, knocks it out and takes its place: 2027.
 *
 * Driven by `phase`, advanced by the ceremony (so Space pauses it too):
 *  0 title dances · 1 the 7 arrives and taunts · 2-5 the fight (one hit each)
 *  6 knockout, the 6 flies away · 7 the 7 lands: 2027
 */
export const INTERLUDE_HITS = 4;
const KO = 2 + INTERLUDE_HITS;
const LANDED = KO + 1;
const TITLE = "FriendAwards";
const HIT_WORDS = ["PAF !", "BAM !", "POW !", "BOUM !", "K.O. !"];

/**
 * Beat follower: bass energy of the music -> CSS variable --beat (0..1) on `root`,
 * also pulses the stage lights. Falls back to a 120 bpm pulse without an analyser.
 */
export function useMusicBeat(root: RefObject<HTMLElement | null>, analyser: RefObject<AnalyserNode | null>) {
  useEffect(() => {
    let frame = 0;
    let beat = 0;
    let avg = -1;
    let spread = 0.02;
    const data = new Uint8Array(64);
    const t0 = performance.now();
    const tick = () => {
      const a = analyser.current;
      let level: number;
      if (a) {
        a.getByteFrequencyData(data);
        const bass = (data[0] + data[1] + data[2]) / 3 / 255;
        // Kicks stand out from the recent average by more than its usual spread.
        if (avg < 0) avg = bass;
        avg += (bass - avg) * 0.04;
        spread += (Math.abs(bass - avg) - spread) * 0.04;
        level = Math.min(1, Math.max(0, (bass - avg) / Math.max(0.01, spread * 2.5)));
      } else {
        level = Math.pow(1 - (((performance.now() - t0) / 500) % 1), 3); // 120 bpm fallback
      }
      beat += (level - beat) * (level > beat ? 0.7 : 0.15);
      root.current?.style.setProperty("--beat", beat.toFixed(3));
      setStageLights(1 + beat * 0.9);
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [root, analyser]);
}

export default function Interlude({ phase, analyser }: { phase: number; analyser: RefObject<AnalyserNode | null> }) {
  const root = useRef<HTMLDivElement>(null);
  useMusicBeat(root, analyser);

  const hit = phase >= 2 && phase <= KO ? phase - 2 : -1;
  const sevenAttacks = hit >= 0 && hit % 2 === 0;
  const fighting = hit >= 0;

  // The 6 sits at 0, the 7 just to its right (in em of the year's font size).
  const six =
    phase === KO
      ? { x: "-6em", y: "-3em", rotate: -900, opacity: 0, scale: 0.4 }
      : fighting && sevenAttacks
        ? { x: ["0em", "-0.35em", "0em"], y: "0em", rotate: [0, -18, 0], opacity: 1, scale: 1 }
        : fighting
          ? { x: ["0em", "0.4em", "0em"], y: "0em", rotate: [0, 10, 0], opacity: 1, scale: 1 }
          : phase > KO
            ? { opacity: 0 }
            : { x: "0em", y: "0em", rotate: 0, opacity: 1, scale: 1 };
  const seven =
    phase === 0
      ? { x: "5em", rotate: 0, opacity: 0, scale: 1 }
      : phase === 1
        ? { x: "0.95em", rotate: [0, -14, 12, -10, 8, 0], opacity: 1, scale: 1 }
        : fighting && sevenAttacks
          ? { x: ["0.95em", "0.45em", "0.95em"], rotate: [0, -10, 0], opacity: 1, scale: 1 }
          : fighting
            ? { x: ["0.95em", "1.35em", "0.95em"], rotate: [0, 18, 0], opacity: 1, scale: 1 }
            : { x: "0em", rotate: 0, opacity: 1, scale: [1.4, 1] };

  return (
    <div ref={root} className="flex flex-col items-center" style={{ ["--beat" as string]: 0 }}>
      <motion.div
        className="font-display text-[11vh] font-black leading-none"
        initial={{ scale: 0.2, opacity: 0, rotate: -8 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 120, damping: 9 }}
      >
        {TITLE.split("").map((c, i) => (
          <Dancer key={i} i={i}>
            {c}
          </Dancer>
        ))}
      </motion.div>

      {/* Shakes on every hit (the alternating sign makes each hit re-trigger it). */}
      <motion.div
        className="relative mt-[2vh] flex items-end font-display text-[30vh] font-black leading-none"
        initial={{ y: "40vh", opacity: 0 }}
        animate={
          fighting
            ? { y: 0, opacity: 1, x: [0, hit % 2 ? 18 : -18, hit % 2 ? -12 : 12, 0] }
            : phase === LANDED
              ? { y: 0, opacity: 1, x: 0, scale: [1, 1.18, 1] }
              : { y: 0, opacity: 1, x: 0 }
        }
        transition={{ type: "spring", stiffness: 90, damping: 14, delay: phase === 0 ? 0.6 : 0 }}
      >
        {"202".split("").map((d, i) => (
          <Dancer key={i} i={i + TITLE.length}>
            {d}
          </Dancer>
        ))}
        <span className="relative inline-block" style={{ width: "0.68em", height: "1em" }}>
          <motion.span
            className="absolute bottom-0 left-0 text-foil"
            animate={six}
            transition={phase === KO ? { duration: 1.1, ease: "easeIn" } : { duration: 0.35 }}
          >
            6
          </motion.span>
          <motion.span
            className={`absolute bottom-0 left-0 ${
              phase >= LANDED
                ? "text-foil"
                : "bg-linear-to-b from-orange-200 via-orange-500 to-red-600 bg-clip-text text-transparent"
            }`}
            initial={{ x: "5em", opacity: 0 }}
            animate={seven}
            transition={
              phase === 1
                ? { x: { type: "spring", stiffness: 140, damping: 13 }, rotate: { duration: 1, delay: 0.3 } }
                : phase >= KO
                  ? { type: "spring", stiffness: 160, damping: 10 }
                  : { duration: 0.35 }
            }
          >
            7
          </motion.span>

          {/* Comic hit words. */}
          <AnimatePresence>
            {(fighting || phase === KO) && (
              <motion.span
                key={phase}
                className="pointer-events-none absolute -top-[0.35em] left-[0.5em] whitespace-nowrap font-display text-[0.28em] font-black text-yellow-300 [-webkit-text-stroke:0.04em_#000]"
                initial={{ scale: 0, rotate: -25, opacity: 1 }}
                animate={{ scale: [0, 1.35, 1], rotate: hit % 2 ? 12 : -12, opacity: 1 }}
                exit={{ opacity: 0, scale: 1.6, transition: { duration: 0.2 } }}
                transition={{ duration: 0.3 }}
              >
                {HIT_WORDS[Math.min(hit < 0 ? HIT_WORDS.length - 1 : hit, HIT_WORDS.length - 1)]}
              </motion.span>
            )}
          </AnimatePresence>
        </span>
      </motion.div>

      <AnimatePresence>
        {phase === KO && (
          <motion.p
            className="mt-2 font-display text-3xl text-white/70"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            Adieu 2026 !
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

/** A letter that bobs in a wave and swells on the beat of the music. */
function Dancer({ i, children }: { i: number; children: ReactNode }) {
  return (
    <motion.span
      className="inline-block"
      animate={{ y: ["0em", "-0.12em", "0em"], rotate: [0, i % 2 ? 5 : -5, 0] }}
      transition={{ duration: 0.5, repeat: Infinity, delay: i * 0.05, ease: "easeInOut" }}
    >
      <span className="inline-block text-foil" style={{ transform: "scale(calc(1 + var(--beat) * 0.22))" }}>
        {children}
      </span>
    </motion.span>
  );
}
