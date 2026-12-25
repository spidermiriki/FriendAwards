"use client";

import { useRef, type ReactNode, type RefObject } from "react";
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
  move,
  style,
}: {
  person: Participant;
  dancing: boolean;
  move?: DanceMove;
  style: number;
}) {
  const figure = <Avatar name={person.name} photoUrl={person.photo_url} fill />;
  const box = "relative h-[56vh] w-[42vh]";

  if (move === "twerk") {
    // Split at the waist: the top leans forward, the bottom shakes fast.
    return (
      <motion.div
        className={box}
        animate={dancing ? { y: "4%" } : { y: "0%" }}
        transition={{ type: "spring", stiffness: 120, damping: 12 }}
      >
        <Layer clip="inset(0 0 44.5% 0)">
          <motion.div
            className="h-full w-full"
            style={{ transformOrigin: "50% 55%" }}
            animate={dancing ? { rotate: [-9, -6, -9] } : { rotate: 0 }}
            transition={dancing ? { duration: 0.32, repeat: Infinity } : {}}
          >
            {figure}
          </motion.div>
        </Layer>
        <Layer clip="inset(55% 0 0 0)">
          <motion.div
            className="h-full w-full"
            style={{ transformOrigin: "50% 55%" }}
            animate={dancing ? { rotate: [-7, 7, -7], y: ["0%", "1.5%", "0%"] } : { rotate: 0, y: "0%" }}
            transition={dancing ? { duration: 0.16, repeat: Infinity } : {}}
          >
            {figure}
          </motion.div>
        </Layer>
        {dancing && <Peaches />}
      </motion.div>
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

function Layer({ clip, children }: { clip: string; children: ReactNode }) {
  return (
    <div className="absolute inset-0" style={{ clipPath: clip }}>
      {children}
    </div>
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
