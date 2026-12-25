"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import Avatar from "@/components/Avatar";
import { VOICE, usePresenterVoice } from "@/components/SitePresenter";
import type { Award, Participant } from "@/lib/data";
import { ABSTAIN } from "@/lib/ballot";
import { submitBallot } from "./actions";

export default function Ballot({
  awards,
  nominees,
  initialChoices = {},
  startStep = 0,
  editing = false,
}: {
  awards: Award[];
  nominees: Participant[];
  /** Votes already cast, to finish or change a ballot. */
  initialChoices?: Record<string, string>;
  startStep?: number;
  /** They voted before: no opening speech again. */
  editing?: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState(startStep);
  const [choices, setChoices] = useState<Record<string, string>>(initialChoices);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { say, unlock } = usePresenterVoice();
  const greeted = useRef(false);

  // The presenter opens the vote as soon as the ballot appears (first time only).
  useEffect(() => {
    if (greeted.current || editing) return;
    greeted.current = true;
    say(VOICE.startVote);
  }, [say, editing]);

  if (awards.length === 0) {
    return <p className="text-white/70">Aucun award pour l&apos;instant.</p>;
  }

  const isRecap = step === awards.length;
  const award = awards[step];
  const nameOf = (id: string) =>
    id === ABSTAIN ? "Abstention" : (nominees.find((n) => n.id === id)?.name ?? "?");

  const choose = (nomineeId: string) => {
    setChoices((c) => ({ ...c, [award.id]: nomineeId }));
    setTimeout(() => setStep((s) => s + 1), 350);
  };

  const submit = () => {
    unlock();
    setError(null);
    startTransition(async () => {
      const res = await submitBallot(choices);
      if (!res.ok) return setError(res.error);
      say(VOICE.endVote);
      router.replace("/vote");
    });
  };

  return (
    <div className="w-full max-w-3xl">
      {/* Progress */}
      <div className="mb-8 flex gap-1.5">
        {awards.map((a, i) => (
          <button
            key={a.id}
            aria-label={`Aller à ${a.title}`}
            onClick={() => (choices[a.id] || i <= step ? setStep(i) : undefined)}
            className={`h-1.5 flex-1 rounded-full transition ${
              i === step ? "bg-gold" : choices[a.id] ? "bg-gold/50" : "bg-white/15"
            }`}
          />
        ))}
      </div>

      <AnimatePresence mode="wait">
        {!isRecap ? (
          <motion.section
            key={award.id}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            className="text-center"
          >
            <p className="text-xs uppercase tracking-[0.4em] text-gold/70">
              Award {step + 1} / {awards.length}
            </p>
            <h1 className="mt-3 font-display text-4xl font-black text-foil sm:text-5xl">{award.title}</h1>
            {award.description && <p className="mt-3 text-white/60">{award.description}</p>}

            <ul className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3">
              {nominees.map((n) => {
                const picked = choices[award.id] === n.id;
                return (
                  <li key={n.id}>
                    <button
                      onClick={() => choose(n.id)}
                      aria-pressed={picked}
                      className={`glass flex w-full flex-col items-center gap-3 rounded-2xl p-5 transition hover:-translate-y-1 hover:border-gold/60 ${
                        picked ? "border-gold! shadow-[0_0_50px_-6px_rgba(243,201,105,0.8)]" : ""
                      }`}
                    >
                      <Avatar name={n.name} photoUrl={n.photo_url} />
                      <span className="font-display text-lg font-bold">{n.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {/* Not sure who deserves it: answer without giving anyone a point. */}
            <button
              onClick={() => choose(ABSTAIN)}
              aria-pressed={choices[award.id] === ABSTAIN}
              className={`glass mt-6 w-full rounded-2xl px-5 py-4 text-white/70 transition hover:border-white/40 hover:text-white ${
                choices[award.id] === ABSTAIN ? "border-gold! text-gold!" : ""
              }`}
            >
              🤷 Je ne sais pas, je m&apos;abstiens
            </button>

            {step > 0 && (
              <button onClick={() => setStep(step - 1)} className="mt-8 text-sm text-white/50 hover:text-white">
                ← Award précédent
              </button>
            )}
          </motion.section>
        ) : (
          <motion.section
            key="recap"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-3xl p-8 text-center"
          >
            <h1 className="font-display text-3xl font-black text-foil sm:text-4xl">Ton bulletin</h1>
            <p className="mt-2 text-sm text-white/60">
              Touche un nom pour le changer. Tu pourras encore modifier tes votes tant que les votes sont ouverts.
            </p>
            <ul className="mt-8 divide-y divide-white/10 text-left">
              {awards.map((a, i) => (
                <li key={a.id} className="flex items-center justify-between gap-4 py-3">
                  <span className="text-white/80">{a.title}</span>
                  <button onClick={() => setStep(i)} className="font-display font-bold text-gold hover:underline">
                    {choices[a.id] ? nameOf(choices[a.id]) : "—"}
                  </button>
                </li>
              ))}
            </ul>
            {error && (
              <p role="alert" className="mt-6 text-sm text-rose-400">
                {error}
              </p>
            )}
            <button
              onClick={submit}
              disabled={pending || awards.some((a) => !choices[a.id])}
              className="mt-8 w-full rounded-full bg-gold py-4 text-lg font-bold text-black transition hover:bg-[#ffe08f] disabled:opacity-40"
            >
              {pending ? "Envoi…" : editing ? "Enregistrer mes votes 🏆" : "Envoyer mes votes 🏆"}
            </button>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
