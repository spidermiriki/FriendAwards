"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import Avatar from "@/components/Avatar";
import Portal from "@/components/Portal";
import { usePresenterVoice } from "@/components/SitePresenter";
import type { Participant } from "@/lib/data";
import { login } from "./actions";
import { PHOTO_PROMPT } from "./PhotoUploader";

export default function LoginPicker({ participants }: { participants: Participant[] }) {
  const [selected, setSelected] = useState<Participant | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { unlock } = usePresenterVoice();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    unlock(); // this tap lets the presenter speak once the ballot appears
    setError(null);
    startTransition(async () => {
      const res = await login(selected.id, pin);
      if (!res.ok) {
        setError(res.error);
        setPin("");
      } else if (!selected.photo_url) {
        // Fresh login without a photo: the photo window opens right away.
        sessionStorage.setItem(PHOTO_PROMPT, "1");
      }
    });
  };

  return (
    <>
      <ul className="grid w-full max-w-2xl grid-cols-2 gap-4 sm:grid-cols-3">
        {participants.map((p) => (
          <li key={p.id}>
            <button
              onClick={() => {
                setSelected(p);
                setPin("");
                setError(null);
              }}
              className="glass group flex w-full flex-col items-center gap-3 rounded-2xl p-5 transition hover:-translate-y-1 hover:border-gold/60 hover:shadow-[0_0_40px_-8px_rgba(243,201,105,0.6)]"
            >
              <Avatar name={p.name} photoUrl={p.photo_url} />
              <span className="font-display text-lg font-bold">{p.name}</span>
            </button>
          </li>
        ))}
      </ul>

      <Portal>
      <AnimatePresence>
        {selected && (
          <motion.div
            className="fixed inset-0 z-50 grid place-items-center bg-black/85 px-4 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelected(null)}
          >
            <motion.form
              onSubmit={submit}
              onClick={(e) => e.stopPropagation()}
              className="glass flex w-full max-w-sm flex-col items-center gap-5 rounded-3xl p-8"
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
            >
              <Avatar name={selected.name} photoUrl={selected.photo_url} size={88} />
              <h2 className="font-display text-2xl font-bold">Salut {selected.name}</h2>
              <label className="w-full space-y-2 text-sm text-white/70">
                <span>Ton code secret</span>
                <input
                  autoFocus
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                  className="w-full rounded-xl border border-gold/30 bg-black/60 py-3 text-center font-display text-3xl tracking-[0.6em] text-gold outline-none focus:border-gold"
                />
              </label>
              {error && (
                <p role="alert" className="text-sm text-rose-400">
                  {error}
                </p>
              )}
              <button
                disabled={pin.length !== 4 || pending}
                className="w-full rounded-full bg-gold py-3 font-bold text-black transition hover:bg-[#ffe08f] disabled:opacity-40"
              >
                {pending ? "Vérification…" : "Entrer"}
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
      </Portal>
    </>
  );
}
