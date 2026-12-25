"use client";

import { useRef, type RefObject } from "react";
import { AnimatePresence, motion } from "motion/react";
import confetti from "canvas-confetti";
import Avatar from "@/components/Avatar";
import type { Participant } from "@/lib/data";
import { useMusicBeat } from "./Interlude";

/**
 * Presentation of the candidates, one by one: each walks in from the right to the
 * centre (next to the presenter) under a following spotlight, dances while their
 * name is said, with fireworks, then leaves to the left for the next one.
 */
export type ParadeStage = "intro" | "enter" | "dance" | "exit";
export type DanceMove = "twerk";

const FIREWORK_COLORS = ["#f3c969", "#fff4cf", "#f472b6", "#60a5fa", "#a78bfa", "#ffffff"];

/** One firework burst somewhere in the sky. */
export function fireworkBurst() {
  confetti({
    particleCount: 70,
    spread: 360,
    startVelocity: 28,
    gravity: 0.7,
    ticks: 110,
    scalar: 0.9,
    colors: FIREWORK_COLORS,
    origin: { x: 0.15 + Math.random() * 0.7, y: 0.12 + Math.random() * 0.3 },
    disableForReducedMotion: false,
    zIndex: 4,
  });
}

// Everyone gets one of these (by position in the list), unless they have a special move.
const DANCES = [
  { y: ["0%", "-7%", "0%"], rotate: [-6, 6, -6], transition: { duration: 0.5 } },
  { x: ["-8%", "8%", "-8%"], rotate: [-10, 10, -10], transition: { duration: 0.9 } },
  { y: ["0%", "-14%", "0%", "0%"], rotateY: [0, 180, 360, 360], transition: { duration: 1.2 } },
  { rotate: [0, -12, 0, 12, 0], scaleY: [1, 0.92, 1, 0.92, 1], transition: { duration: 0.8 } },
];

export default function Parade({
  people,
  who,
  stage,
  specialMoves,
  analyser,
}: {
  people: Participant[];
  /** Index of the person on stage, -1 during the intro. */
  who: number;
  stage: ParadeStage;
  specialMoves: Record<string, DanceMove>;
  analyser: RefObject<AnalyserNode | null>;
}) {
  const root = useRef<HTMLDivElement>(null);
  useMusicBeat(root, analyser);
  const person = who >= 0 ? people[who] : null;

  return (
    <div ref={root} className="pointer-events-none absolute inset-0 overflow-hidden" style={{ ["--beat" as string]: 0 }}>
      {/* Title: big during the intro, small at the top afterwards. */}
      {/* Centred on the stage right of the presenter (who stands on the left). */}
      <motion.div
        className="absolute left-[38vw] right-0 text-center"
        initial={{ top: "38%" }}
        animate={person ? { top: "4%" } : { top: "38%" }}
        transition={{ type: "spring", stiffness: 80, damping: 16 }}
      >
        <p className="text-sm uppercase tracking-[0.5em] text-gold/80">
          Place aux stars{person && ` · ${who + 1} / ${people.length}`}
        </p>
        <motion.h2
          className="mt-2 font-display font-black text-foil"
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: person ? 0.6 : 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 90, damping: 14 }}
          style={{ fontSize: "min(7vw, 6rem)" }}
        >
          Les candidats
        </motion.h2>
      </motion.div>

      <AnimatePresence>
        {person && (
          <motion.div
            key={person.id}
            className="absolute bottom-[4vh]"
            style={{ x: "-50%" }}
            initial={{ left: "120vw" }}
            animate={stage === "exit" ? { left: "-35vw" } : { left: "60vw" }}
            exit={{ opacity: 0 }}
            transition={
              stage === "exit" ? { duration: 0.9, ease: "easeIn" } : { type: "spring", stiffness: 55, damping: 14 }
            }
          >
            <Spotlight />
            <Dancer
              person={person}
              dancing={stage === "dance"}
              bared={stage === "dance" || stage === "exit"}
              move={specialMoves[person.name]}
              style={who % DANCES.length}
            />
            {/* Name above the head, popping in when they start dancing. */}
            <motion.p
              className="absolute inset-x-0 bottom-full mb-[2vh] whitespace-nowrap text-center font-display font-black text-foil"
              style={{ fontSize: "min(7vw, 5.5rem)" }}
              initial={{ scale: 0, opacity: 0 }}
              animate={stage === "dance" ? { scale: 1, opacity: 1 } : { scale: 0.6, opacity: 0 }}
              transition={{ type: "spring", stiffness: 200, damping: 12 }}
            >
              {person.name}
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** A cone of light from above plus a pool on the floor; moves with its parent. */
function Spotlight() {
  return (
    <>
      <div
        className="absolute bottom-[8%] left-1/2 h-[120vh] w-[70vh] -translate-x-1/2 mix-blend-screen"
        style={{
          background: "linear-gradient(to top, rgba(255,236,190,0.30), rgba(255,236,190,0.04) 70%, transparent)",
          clipPath: "polygon(46% 0, 54% 0, 100% 100%, 0 100%)",
          filter: "blur(6px)",
        }}
      />
      <div
        className="absolute -bottom-[3vh] left-1/2 h-[10vh] w-[55vh] -translate-x-1/2 rounded-[50%] mix-blend-screen"
        style={{ background: "radial-gradient(closest-side, rgba(255,236,190,0.45), transparent)" }}
      />
    </>
  );
}

function Dancer({
  person,
  dancing,
  bared,
  move,
  style,
}: {
  person: Participant;
  dancing: boolean;
  /** Twerk: the jeans are on (from the start of the dance until they are gone). */
  bared: boolean;
  move?: DanceMove;
  style: number;
}) {
  const figure = <Avatar name={person.name} photoUrl={person.photo_url} fill />;
  const box = "relative h-[56vh] w-[42vh]";

  if (move === "twerk") {
    // Walks in like everyone else; when the dance starts, a big cartoon behind in
    // jeans pops up in front of the photo and twerks, hiding most of it: only
    // the top of the head still shows. It stays on while walking off.
    return (
      <div className={box}>
        <motion.div
          className="h-full w-full"
          style={{ transformOrigin: "50% 100%" }}
          animate={dancing ? { y: ["0%", "2%", "0%"] } : { y: "0%" }}
          transition={dancing ? { duration: 0.32, repeat: Infinity } : { duration: 0.3 }}
        >
          {figure}
        </motion.div>
        <AnimatePresence>
          {bared && (
            <motion.div
              key="pants"
              className="absolute bottom-0 left-1/2 z-10 h-[42vh] w-[52vh]"
              style={{ x: "-50%", transformOrigin: "50% 100%" }}
              initial={{ scale: 0, y: "30%" }}
              animate={{ scale: 1, y: "0%" }}
              exit={{ scale: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 13 }}
            >
              <Pants shaking={dancing} />
            </motion.div>
          )}
        </AnimatePresence>
        {dancing && <Peaches />}
      </div>
    );
  }

  const dance = DANCES[style];
  return (
    <motion.div
      className={box}
      style={{ transformOrigin: "50% 100%" }}
      animate={dancing ? { ...dance, transition: undefined } : { x: "0%", y: "0%", rotate: 0, rotateY: 0, scaleY: 1 }}
      transition={dancing ? { ...dance.transition, repeat: Infinity, ease: "easeInOut" } : { duration: 0.3 }}
    >
      <div className="h-full w-full" style={{ transform: "scale(calc(1 + var(--beat) * 0.07))", transformOrigin: "50% 100%" }}>
        {figure}
      </div>
    </motion.div>
  );
}

/**
 * Cartoon jeans seen from behind: waistband with belt loops, two back pockets with
 * orange stitching, a centre seam. Each half bounces on its own when shaking.
 */
function Pants({ shaking }: { shaking: boolean }) {
  const half = (side: -1 | 1) => (
    <motion.g
      style={{ transformOrigin: `${100 + side * 40}px 40px`, transformBox: "view-box" }}
      animate={shaking ? { y: [0, -7, 0], rotate: [0, side * 4, 0] } : { y: 0, rotate: 0 }}
      transition={shaking ? { duration: 0.16, repeat: Infinity, delay: side > 0 ? 0.08 : 0 } : { duration: 0.2 }}
    >
      {/* Cheek and thigh in one shape. */}
      <path
        d={
          side < 0
            ? "M100 34 C70 30 26 36 20 78 C16 108 28 126 34 160 L96 160 L100 128 Z"
            : "M100 34 C130 30 174 36 180 78 C184 108 172 126 166 160 L104 160 L100 128 Z"
        }
        fill="url(#denim)"
        stroke="#1e2f55"
        strokeWidth="2.5"
      />
      {/* Highlight on the curve. */}
      <path
        d={side < 0 ? "M44 58 C34 70 32 86 38 98" : "M156 58 C166 70 168 86 162 98"}
        stroke="rgba(255,255,255,0.25)"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
      {/* Back pocket with stitching. */}
      <path
        d={side < 0 ? "M48 52 L86 50 L84 86 L67 96 L50 86 Z" : "M152 52 L114 50 L116 86 L133 96 L150 86 Z"}
        fill="#33528f"
        stroke="#e8a13a"
        strokeWidth="1.8"
        strokeDasharray="4 3"
      />
      <path
        d={side < 0 ? "M54 64 C62 70 72 70 80 63" : "M146 64 C138 70 128 70 120 63"}
        stroke="#e8a13a"
        strokeWidth="1.6"
        strokeDasharray="4 3"
        fill="none"
      />
    </motion.g>
  );

  return (
    <motion.svg
      viewBox="0 0 200 160"
      className="h-full w-full overflow-visible drop-shadow-[0_6px_14px_rgba(0,0,0,0.6)]"
      style={{ transformOrigin: "50% 20%" }}
      animate={shaking ? { rotate: [-7, 7, -7] } : { rotate: 0 }}
      transition={shaking ? { duration: 0.32, repeat: Infinity } : { duration: 0.2 }}
      aria-hidden
    >
      <defs>
        <linearGradient id="denim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a6fb5" />
          <stop offset="1" stopColor="#2b4677" />
        </linearGradient>
      </defs>
      {half(-1)}
      {half(1)}
      {/* Centre seam. */}
      <path d="M100 36 L100 130" stroke="#e8a13a" strokeWidth="1.8" strokeDasharray="4 3" />
      {/* Waistband and belt loops. */}
      <rect x="22" y="20" width="156" height="18" rx="5" fill="#2b4677" stroke="#1e2f55" strokeWidth="2.5" />
      <path d="M26 33 L174 33" stroke="#e8a13a" strokeWidth="1.5" strokeDasharray="4 3" />
      {[40, 100, 160].map((x) => (
        <rect key={x} x={x - 4} y="16" width="8" height="24" rx="2" fill="#3b5d9e" stroke="#1e2f55" strokeWidth="2" />
      ))}
      {/* A bit of boxer showing, for the look. */}
      <path d="M40 20 C70 12 130 12 160 20 Z" fill="#e2464f" stroke="#a52a33" strokeWidth="2" />
    </motion.svg>
  );
}

/** A few peaches floating up around the twerk. */
function Peaches() {
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <motion.span
          key={i}
          className="absolute bottom-[30%] text-[6vh]"
          style={{ left: `${10 + i * 20}%` }}
          initial={{ y: 0, opacity: 0 }}
          animate={{ y: "-40vh", opacity: [0, 1, 0], rotate: i % 2 ? 25 : -25 }}
          transition={{ duration: 2.2, delay: i * 0.35, repeat: Infinity }}
        >
          🍑
        </motion.span>
      ))}
    </>
  );
}
