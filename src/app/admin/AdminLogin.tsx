"use client";

import { useState, useTransition } from "react";
import { adminLogin } from "./actions";

export default function AdminLogin() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <main className="flex flex-1 items-center justify-center px-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          startTransition(async () => {
            const res = await adminLogin(password);
            if (!res.ok) setError(res.error);
          });
        }}
        className="glass flex w-full max-w-sm flex-col gap-5 rounded-3xl p-8 text-center"
      >
        <h1 className="font-display text-3xl font-black text-foil">Régie</h1>
        <p className="text-sm text-white/60">Accès réservé au présentateur.</p>
        <input
          type="password"
          autoFocus
          autoComplete="current-password"
          placeholder="Mot de passe"
          aria-label="Mot de passe admin"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded-xl border border-gold/30 bg-black/60 px-4 py-3 outline-none focus:border-gold"
        />
        {error && (
          <p role="alert" className="text-sm text-rose-400">
            {error}
          </p>
        )}
        <button
          disabled={!password || pending}
          className="rounded-full bg-gold py-3 font-bold text-black transition hover:bg-[#ffe08f] disabled:opacity-40"
        >
          {pending ? "…" : "Entrer"}
        </button>
      </form>
    </main>
  );
}
