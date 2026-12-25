"use client";

import { AnimatePresence, motion } from "motion/react";
import Avatar from "@/components/Avatar";
import type { Participant } from "@/lib/data";
import type { AwardResult } from "@/lib/results";

export type GoatEntry = { person: Participant; awards: string[] };
export type GoatRanking = { top: GoatEntry[]; rest: GoatEntry[] };

/** Who won the most awards (ties share the GOAT title), then the next four. */
export function goatRanking(results: AwardResult[]): GoatRanking | null {
  const byId = new Map<string, GoatEntry>();
  for (const r of results) {
    for (const w of r.winners) {
      const entry = byId.get(w.id) ?? { person: { id: w.id, name: w.name, photo_url: w.photo_url }, awards: [] };
      entry.awards.push(r.title);
      byId.set(w.id, entry);
    }
  }
  const all = [...byId.values()].sort(
    (a, b) => b.awards.length - a.awards.length || a.person.name.localeCompare(b.person.name),
  );
  if (all.length === 0) return null;
  const best = all[0].awards.length;
  return { top: all.filter((e) => e.awards.length === best), rest: all.filter((e) => e.awards.length < best).slice(0, 4) };
}

const plural = (n: number) => `${n} award${n > 1 ? "s" : ""}`;

/**
 * Final award, not voted: the ranking climbs from 5th to 2nd (one row per phase),
 * then the GOAT is revealed once phase passes rest.length.
 */
export default function Goat({ ranking, phase }: { ranking: GoatRanking; phase: number }) {
  const { top, rest } = ranking;
  const revealed = phase > rest.length;
  // Several GOATs (tie): smaller cards so they all fit on the TV.
  const crowd = top.length > 2;
  const size = top.length > 4 ? 80 : crowd ? 110 : 150;

  return (
    <div>
      <p className="text-sm uppercase tracking-[0.5em] text-gold/80">L&apos;award ultime</p>
      <motion.h2
        className="mt-3 font-display text-6xl font-black leading-tight text-foil sm:text-7xl"
        initial={{ scale: 2, opacity: 0, filter: "blur(12px)" }}
        animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
        transition={{ duration: 0.9, ease: [0.2, 0.9, 0.2, 1] }}
      >
        GOAT de l&apos;année 🐐
      </motion.h2>
      <p className="mt-3 text-lg text-white/60">Celui ou celle qui a raflé le plus d&apos;awards</p>

      <div className="mt-10 flex min-h-[16rem] items-center justify-center">
        <AnimatePresence mode="wait">
          {!revealed ? (
            <motion.p
              key="suspense"
              className="font-display text-8xl font-black text-foil"
              animate={{ scale: [1, 1.1, 1], opacity: [0.6, 1, 0.6] }}
              transition={{ duration: 0.8, repeat: Infinity }}
              exit={{ opacity: 0, scale: 0.5, transition: { duration: 0.25 } }}
            >
              ?
            </motion.p>
          ) : (
            <motion.ul key="goat" className={`flex flex-wrap justify-center ${crowd ? "gap-8" : "gap-14"}`}>
              {top.map((e, i) => (
                <motion.li
                  key={e.person.id}
                  className="flex max-w-md flex-col items-center gap-4"
                  initial={{ scale: 0, rotate: -12 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ delay: i * 0.25, type: "spring", stiffness: 160, damping: 11 }}
                >
                  <div className="drop-shadow-[0_0_50px_rgba(243,201,105,0.7)]">
                    <Avatar name={e.person.name} photoUrl={e.person.photo_url} size={size} />
                  </div>
                  <span className={`font-display font-black text-foil ${crowd ? "text-4xl" : "text-6xl sm:text-7xl"}`}>
                    {e.person.name}
                  </span>
                  <span className="text-xl font-bold text-gold">{plural(e.awards.length)}</span>
                  {!crowd && (
                    <ul className="flex flex-wrap justify-center gap-2">
                      {e.awards.map((title) => (
                        <li key={title} className="rounded-full border border-gold/30 px-3 py-1 text-sm text-white/75">
                          {title}
                        </li>
                      ))}
                    </ul>
                  )}
                </motion.li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>

      {/* Runners-up, revealed from the bottom of the ranking upwards. */}
      {/* Hidden once the GOAT is out: the screen is theirs. */}
      {rest.length > 0 && !revealed && (
        <ol className="mx-auto mt-8 max-w-xl space-y-2 text-left">
          {rest.map((e, idx) => (
            <motion.li
              key={e.person.id}
              className="glass flex items-center gap-4 rounded-2xl px-4 py-2"
              initial={false}
              animate={idx >= rest.length - phase ? { opacity: 1, x: 0 } : { opacity: 0, x: -40 }}
              transition={{ type: "spring", stiffness: 140, damping: 16 }}
            >
              {/* Same number of awards, same rank. */}
              <span className="w-8 font-display text-2xl font-black text-gold">
                {top.length + rest.filter((o) => o.awards.length > e.awards.length).length + 1}
              </span>
              <Avatar name={e.person.name} photoUrl={e.person.photo_url} size={36} />
              <span className="flex-1 font-display text-xl font-bold">{e.person.name}</span>
              <span className="text-white/60">{plural(e.awards.length)}</span>
            </motion.li>
          ))}
        </ol>
      )}
    </div>
  );
}
