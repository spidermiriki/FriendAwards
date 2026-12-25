"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import confetti from "canvas-confetti";
import Avatar from "@/components/Avatar";
import Presenter, { type PresenterHandle } from "@/components/Presenter";
import { setStageLights } from "@/components/StageLights";
import type { Participant } from "@/lib/data";
import type { AwardResult, Nominee } from "@/lib/results";
import { crash, drumroll, fanfare } from "@/lib/sfx";
import { SCRIPT, awardAudio, nameAudio } from "./script";

type Step =
  | { kind: "lobby" }
  | { kind: "speech"; src: string }
  | { kind: "voters" }
  | { kind: "award"; result: AwardResult; index: number }
  | { kind: "reveal"; result: AwardResult; index: number }
  | { kind: "finale" };

const GOLD = ["#f3c969", "#fff4cf", "#b8862b", "#ffffff"];

/** True if an optional recording exists (Next answers 404 pages in HTML). */
async function audioExists(url: string) {
  try {
    const res = await fetch(url, { method: "HEAD" });
    return res.ok && (res.headers.get("content-type") ?? "").startsWith("audio");
  } catch {
    return false;
  }
}

function burst(big = false) {
  const base = { colors: GOLD, disableForReducedMotion: false, zIndex: 50 };
  confetti({ ...base, particleCount: big ? 220 : 120, spread: big ? 120 : 80, startVelocity: 55, origin: { y: 0.65 } });
  confetti({ ...base, particleCount: 80, angle: 60, spread: 60, origin: { x: 0, y: 0.8 } });
  confetti({ ...base, particleCount: 80, angle: 120, spread: 60, origin: { x: 1, y: 0.8 } });
}

export default function Ceremony({
  voters,
  results,
  startAt = 0,
}: {
  voters: Participant[];
  results: AwardResult[];
  /** Step to start from (?etape=N), to rehearse or resume after a refresh. */
  startAt?: number;
}) {
  const steps = useMemo<Step[]>(
    () => [
      { kind: "lobby" },
      ...SCRIPT.opening.map((src) => ({ kind: "speech" as const, src })),
      { kind: "voters" },
      ...SCRIPT.beforeAwards.map((src) => ({ kind: "speech" as const, src })),
      ...results.flatMap((result, index) => [
        { kind: "award" as const, result, index },
        { kind: "reveal" as const, result, index },
      ]),
      ...SCRIPT.closing.map((src) => ({ kind: "speech" as const, src })),
      { kind: "finale" },
    ],
    [results],
  );

  const [index, setIndex] = useState(() => Math.min(Math.max(0, startAt), steps.length - 1));
  // Index of the reveal step whose winner is shown (so a new step starts hidden).
  const [revealedAt, setRevealedAt] = useState(-1);
  const presenter = useRef<PresenterHandle>(null);
  // Bumped on every step change so a skipped step's async work stops early.
  const epoch = useRef(0);
  const step = steps[index];

  const go = useCallback(
    (delta: number) => {
      setIndex((i) => Math.min(steps.length - 1, Math.max(0, i + delta)));
    },
    [steps.length],
  );

  // Run each step: speech, optional recordings, drumroll and reveal.
  useEffect(() => {
    const mine = ++epoch.current;
    const alive = () => epoch.current === mine;
    presenter.current?.stop();
    const reveal = () => setRevealedAt(index);

    const speak = async (src: string) => {
      try {
        await presenter.current?.speak(src);
      } catch {
        /* missing or unreadable file: carry on */
      }
    };

    (async () => {
      switch (step.kind) {
        case "lobby":
          setStageLights(0.7);
          break;
        case "speech":
          setStageLights(0.9);
          await speak(step.src);
          if (alive()) go(1);
          break;
        case "voters":
          setStageLights(1.1);
          await speak(SCRIPT.thanksVoters); // stays on screen afterwards: Space to go on
          break;
        case "award": {
          setStageLights(1);
          const src = awardAudio(step.result.position);
          if (await audioExists(src)) if (alive()) await speak(src);
          break;
        }
        case "reveal":
          if (step.result.winners.length === 0) {
            reveal();
            break;
          }
          // "Et celui qui remporte cet award est nul autre que…", drumroll,
          // then the name with the victory sound.
          setStageLights(0.6);
          await speak(SCRIPT.revealLine);
          if (!alive()) return;
          setStageLights(0.3);
          await drumroll(SCRIPT.drumrollSeconds);
          if (!alive()) return;
          crash();
          fanfare();
          burst();
          setStageLights(1.7);
          reveal();
          for (const w of step.result.winners) {
            const src = nameAudio(w.name);
            if (alive() && (await audioExists(src)) && alive()) await speak(src);
          }
          break;
        case "finale": {
          setStageLights(1.5);
          burst(true);
          const id = setInterval(() => (alive() ? burst() : clearInterval(id)), 2500);
          setTimeout(() => clearInterval(id), 15000);
          break;
        }
      }
    })();
  }, [step, index, go]);

  // Remote control: Space / Enter / → next, ← back, F fullscreen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter" || e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        go(-1);
      } else if (e.key.toLowerCase() === "f") {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  useEffect(() => () => setStageLights(1), []);

  const presenterMode = step.kind === "lobby" ? "hidden" : step.kind === "speech" ? "big" : "small";

  return (
    <div className="fixed inset-0 cursor-pointer select-none overflow-hidden" onClick={() => go(1)}>
      {/* Presenter: centre stage when speaking, in the corner otherwise. */}
      <motion.div
        className="pointer-events-none absolute bottom-0 z-10"
        initial={false}
        animate={
          presenterMode === "big"
            ? { left: "50%", x: "-50%", height: "92vh", opacity: 1 }
            : presenterMode === "small"
              ? { left: "1vw", x: "0%", height: "46vh", opacity: 1 }
              : { left: "50%", x: "-50%", height: "92vh", opacity: 0 }
        }
        transition={{ type: "spring", stiffness: 70, damping: 18 }}
      >
        <Presenter ref={presenter} className="h-full drop-shadow-[0_0_80px_rgba(243,201,105,0.35)]" />
      </motion.div>

      <div className="absolute inset-0 flex items-center justify-center px-8 lg:pl-[36vh]">
        <AnimatePresence mode="wait">
          <motion.div
            key={index}
            className="w-full max-w-5xl text-center"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.04 }}
            transition={{ duration: 0.5 }}
          >
            {step.kind === "lobby" && <Lobby />}
            {step.kind === "voters" && <Voters voters={voters} />}
            {step.kind === "award" && <AwardIntro result={step.result} index={step.index} total={results.length} />}
            {step.kind === "reveal" && <Reveal result={step.result} revealed={revealedAt === index} />}
            {step.kind === "finale" && <Finale results={results} />}
          </motion.div>
        </AnimatePresence>
      </div>

      <p className="pointer-events-none absolute bottom-3 right-4 text-xs text-white/25">
        Étape {index} · Espace : suivant · ← : retour · F : plein écran
      </p>
    </div>
  );
}

/* ---------- Scenes ---------- */

function Lobby() {
  return (
    <div className="space-y-6">
      <p className="text-sm uppercase tracking-[0.6em] text-gold/80">Nouvel An 2026</p>
      <h1 className="font-display text-6xl font-black leading-tight text-foil sm:text-8xl">FriendAwards</h1>
      <p className="font-display text-2xl text-white/80">La cérémonie</p>
      <motion.p
        className="pt-10 text-white/50"
        animate={{ opacity: [0.3, 1, 0.3] }}
        transition={{ duration: 2.4, repeat: Infinity }}
      >
        Appuie sur Espace pour lever le rideau
      </motion.p>
    </div>
  );
}

function Voters({ voters }: { voters: Participant[] }) {
  return (
    <div>
      <p className="text-sm uppercase tracking-[0.5em] text-gold/80">Merci à nos</p>
      <h2 className="mt-2 font-display text-5xl font-black text-foil sm:text-6xl">
        {voters.length} votant{voters.length > 1 ? "s" : ""}
      </h2>
      <ul className="mt-12 flex flex-wrap justify-center gap-8">
        {voters.map((v, i) => (
          <motion.li
            key={v.id}
            className="flex flex-col items-center gap-3"
            initial={{ opacity: 0, y: 40, scale: 0.6 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.4 + i * 0.35, type: "spring", stiffness: 180, damping: 14 }}
          >
            <Avatar name={v.name} photoUrl={v.photo_url} size={110} />
            <span className="font-display text-xl font-bold">{v.name}</span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

function AwardIntro({ result, index, total }: { result: AwardResult; index: number; total: number }) {
  // Top 5, shown in alphabetical order so the first name doesn't give the winner away.
  const shown = result.nominees.slice(0, 5).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div>
      <p className="text-sm uppercase tracking-[0.5em] text-gold/80">
        Award {index + 1} / {total}
      </p>
      <motion.h2
        className="mt-4 font-display text-5xl font-black leading-tight text-foil sm:text-7xl"
        initial={{ scale: 2.2, opacity: 0, filter: "blur(12px)" }}
        animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
        transition={{ duration: 0.9, ease: [0.2, 0.9, 0.2, 1] }}
      >
        {result.title}
      </motion.h2>
      {result.description && (
        <motion.p
          className="mt-4 text-xl text-white/70"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
        >
          {result.description}
        </motion.p>
      )}

      {shown.length > 0 ? (
        <>
          <motion.p
            className="mt-14 font-display text-2xl text-white/80"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.4 }}
          >
            Les nommés sont…
          </motion.p>
          <ul className="mt-8 flex flex-wrap justify-center gap-8">
            {shown.map((n, i) => (
              <motion.li
                key={n.id}
                className="flex flex-col items-center gap-3"
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.9 + i * 0.6 }}
              >
                <Avatar name={n.name} photoUrl={n.photo_url} size={96} />
                <span className="font-display text-lg font-bold">{n.name}</span>
              </motion.li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-14 text-xl text-white/60">Personne n&apos;a voté pour cet award…</p>
      )}
    </div>
  );
}

function Reveal({ result, revealed }: { result: AwardResult; revealed: boolean }) {
  const tie = result.winners.length > 1;
  return (
    <div>
      <p className="font-display text-2xl text-white/70">{result.title}</p>
      <AnimatePresence mode="wait">
        {!revealed ? (
          <motion.h2
            key="suspense"
            className="mt-10 font-display text-5xl font-black text-foil sm:text-7xl"
            animate={{ scale: [1, 1.04, 1] }}
            transition={{ duration: 0.6, repeat: Infinity }}
            // Own finite transition: the looping one above would never let the winner in.
            exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.25 } }}
          >
            Et l&apos;award revient à…
          </motion.h2>
        ) : result.winners.length === 0 ? (
          <motion.p key="none" className="mt-10 text-3xl text-white/70" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            Personne ! Vous êtes tous innocents.
          </motion.p>
        ) : (
          <motion.div key="winner" className="mt-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {tie && <p className="mb-6 font-display text-3xl font-black text-gold">Ex æquo !</p>}
            <ul className="flex flex-wrap justify-center gap-14">
              {result.winners.map((w, i) => (
                <Winner key={w.id} winner={w} delay={i * 0.25} total={result.totalVotes} />
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Winner({ winner, delay, total }: { winner: Nominee; delay: number; total: number }) {
  return (
    <motion.li
      className="flex flex-col items-center gap-5"
      initial={{ scale: 0, rotate: -12 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ delay, type: "spring", stiffness: 160, damping: 11 }}
    >
      <div className="rounded-full p-2 shadow-[0_0_120px_20px_rgba(243,201,105,0.55)]">
        <Avatar name={winner.name} photoUrl={winner.photo_url} size={200} />
      </div>
      <span className="font-display text-6xl font-black text-foil sm:text-8xl">{winner.name}</span>
      <span className="text-lg text-white/60">
        {winner.votes} vote{winner.votes > 1 ? "s" : ""} sur {total}
      </span>
    </motion.li>
  );
}

function Finale({ results }: { results: AwardResult[] }) {
  return (
    <div>
      <motion.h2
        className="font-display text-6xl font-black text-foil sm:text-8xl"
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 90, damping: 12 }}
      >
        Bonne année 2027 !
      </motion.h2>
      <ul className="mx-auto mt-12 max-w-2xl divide-y divide-white/10 text-left">
        {results.map((r, i) => (
          <motion.li
            key={r.id}
            className="flex items-center justify-between gap-6 py-3"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.8 + i * 0.15 }}
          >
            <span className="text-lg text-white/75">{r.title}</span>
            <span className="font-display text-xl font-bold text-gold">
              {r.winners.length ? r.winners.map((w) => w.name).join(" & ") : "—"}
            </span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
