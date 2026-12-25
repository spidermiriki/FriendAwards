"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Avatar from "@/components/Avatar";
import type { Award, Participant } from "@/lib/data";
import {
  addParticipant,
  adminLogout,
  moveAward,
  regeneratePin,
  removeAward,
  removeParticipant,
  resetVotes,
  saveAward,
  setSetting,
  type AdminResult,
} from "./actions";

export type Tally = { awardId: string; rows: { name: string; count: number }[] };
/** votes: how many awards they voted on (fewer than the awards = incomplete ballot). */
type Row = Participant & { votes: number };

export default function AdminDashboard({
  participants,
  awards,
  tallies,
  settings,
}: {
  participants: Row[];
  awards: Award[];
  tallies: Tally[];
  settings: { votingOpen: boolean; allowSelfVote: boolean };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [pinNotice, setPinNotice] = useState<{ name: string; pin: string } | null>(null);
  const [showResults, setShowResults] = useState(false);

  // Live view of who has voted.
  useEffect(() => {
    const id = setInterval(() => router.refresh(), 10_000);
    return () => clearInterval(id);
  }, [router]);

  const run = (action: () => Promise<AdminResult>, onPin?: (pin: string) => void) => {
    setError(null);
    startTransition(async () => {
      const res = await action();
      if (!res.ok) setError(res.error);
      else if (res.pin && onPin) onPin(res.pin);
    });
  };

  const votedCount = participants.filter((p) => p.votes > 0).length;

  return (
    <main className="mx-auto w-full max-w-4xl space-y-8 px-4 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.4em] text-gold/70">FriendAwards 2026</p>
          <h1 className="font-display text-4xl font-black text-foil">Régie</h1>
        </div>
        <div className="flex items-center gap-4">
          <a
            href="/ceremonie"
            className="rounded-full bg-gold px-5 py-2.5 font-bold text-black shadow-[0_0_40px_-8px_rgba(243,201,105,0.9)] transition hover:bg-[#ffe08f]"
          >
            Lancer la cérémonie 🎬
          </a>
          <form action={adminLogout}>
            <button className="text-sm text-white/50 hover:text-white">Se déconnecter</button>
          </form>
        </div>
      </header>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-4 py-3 text-sm text-rose-300">
          {error}
        </p>
      )}

      {pinNotice && (
        <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-2xl border-gold/60! p-5">
          <p>
            PIN de <strong>{pinNotice.name}</strong> :{" "}
            <span className="font-display text-3xl font-black tracking-[0.3em] text-gold">{pinNotice.pin}</span>
            <span className="block text-xs text-white/50">Note-le maintenant : il ne sera plus affiché.</span>
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => navigator.clipboard.writeText(pinNotice.pin)}
              className="rounded-full bg-gold px-4 py-2 text-sm font-bold text-black"
            >
              Copier
            </button>
            <button onClick={() => setPinNotice(null)} className="rounded-full px-4 py-2 text-sm text-white/60 hover:text-white">
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* Overview & settings */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="glass rounded-2xl p-5">
          <p className="text-sm text-white/60">Ont voté</p>
          <p className="font-display text-4xl font-black text-gold">
            {votedCount}
            <span className="text-xl text-white/40"> / {participants.length}</span>
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-gold transition-all"
              style={{ width: `${participants.length ? (votedCount / participants.length) * 100 : 0}%` }}
            />
          </div>
        </div>
        <Toggle
          label="Votes ouverts"
          hint={settings.votingOpen ? "Tout le monde peut voter" : "Plus personne ne peut voter"}
          checked={settings.votingOpen}
          disabled={pending}
          onChange={(v) => run(() => setSetting("voting_open", v))}
        />
        <Toggle
          label="Voter pour soi"
          hint={settings.allowSelfVote ? "Autorisé" : "Interdit"}
          checked={settings.allowSelfVote}
          disabled={pending}
          onChange={(v) => run(() => setSetting("allow_self_vote", v))}
        />
      </section>

      {/* Participants */}
      <section className="glass rounded-3xl p-6">
        <h2 className="font-display text-2xl font-bold">Participants</h2>
        <ul className="mt-4 divide-y divide-white/10">
          {participants.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
              <Avatar name={p.name} photoUrl={p.photo_url} size={40} />
              <span className="font-bold">{p.name}</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  p.votes >= awards.length
                    ? "bg-emerald-400/15 text-emerald-300"
                    : p.votes > 0
                      ? "bg-amber-400/15 text-amber-300"
                      : "bg-white/10 text-white/50"
                }`}
              >
                {p.votes >= awards.length ? "A voté" : p.votes > 0 ? `Incomplet ${p.votes}/${awards.length}` : "En attente"}
              </span>
              <div className="ml-auto flex flex-wrap gap-1">
                {p.votes > 0 && (
                  <SmallButton
                    disabled={pending}
                    onClick={() =>
                      confirm(`Effacer le vote de ${p.name} ? Il ou elle pourra revoter.`) &&
                      run(() => resetVotes(p.id))
                    }
                  >
                    Réinitialiser le vote
                  </SmallButton>
                )}
                <SmallButton
                  disabled={pending}
                  onClick={() =>
                    confirm(`Générer un nouveau PIN pour ${p.name} ? L'ancien ne marchera plus.`) &&
                    run(() => regeneratePin(p.id), (pin) => setPinNotice({ name: p.name, pin }))
                  }
                >
                  Nouveau PIN
                </SmallButton>
                <SmallButton
                  danger
                  disabled={pending}
                  onClick={() =>
                    confirm(`Supprimer ${p.name} ? Son vote et les votes reçus seront effacés.`) &&
                    run(() => removeParticipant(p.id))
                  }
                >
                  Supprimer
                </SmallButton>
              </div>
            </li>
          ))}
        </ul>
        <InlineForm
          placeholder="Prénom du nouveau participant"
          button="Ajouter"
          disabled={pending}
          onSubmit={(name) => run(() => addParticipant(name), (pin) => setPinNotice({ name: name.trim(), pin }))}
        />
      </section>

      {/* Awards */}
      <section className="glass rounded-3xl p-6">
        <h2 className="font-display text-2xl font-bold">Awards</h2>
        <p className="mt-1 text-sm text-white/50">
          L&apos;ordre ici est l&apos;ordre de la cérémonie. Un award ajouté après coup n&apos;aura pas les votes de
          ceux qui ont déjà voté.
        </p>
        <ol className="mt-4 divide-y divide-white/10">
          {awards.map((a, i) => (
            <AwardRow
              key={a.id}
              award={a}
              first={i === 0}
              last={i === awards.length - 1}
              disabled={pending}
              onMove={(dir) => run(() => moveAward(a.id, dir))}
              onSave={(title, description) => run(() => saveAward({ id: a.id, title, description }))}
              onDelete={() =>
                confirm(`Supprimer « ${a.title} » et ses votes ?`) && run(() => removeAward(a.id))
              }
            />
          ))}
        </ol>
        <InlineForm
          placeholder="Titre du nouvel award"
          button="Ajouter"
          disabled={pending}
          onSubmit={(title) => run(() => saveAward({ title, description: "" }))}
        />
      </section>

      {/* Results */}
      <section className="glass rounded-3xl p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-bold">Résultats</h2>
          <SmallButton onClick={() => setShowResults((s) => !s)}>
            {showResults ? "Cacher" : "Afficher (spoiler !)"}
          </SmallButton>
        </div>
        {showResults && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {awards.map((a) => {
              const rows = tallies.find((t) => t.awardId === a.id)?.rows ?? [];
              const max = rows[0]?.count ?? 0;
              return (
                <div key={a.id} className="rounded-2xl bg-black/40 p-4">
                  <h3 className="font-bold text-gold">{a.title}</h3>
                  {rows.length === 0 ? (
                    <p className="mt-2 text-sm text-white/40">Aucun vote.</p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-sm">
                      {rows.map((r) => (
                        <li key={r.name} className="flex items-center gap-2">
                          <span className="w-24 truncate">{r.name}</span>
                          <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                            <span
                              className={`block h-full ${r.count === max ? "bg-gold" : "bg-white/40"}`}
                              style={{ width: `${(r.count / max) * 100}%` }}
                            />
                          </span>
                          <span className="w-6 text-right tabular-nums">{r.count}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

function Toggle({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="glass flex items-center justify-between gap-4 rounded-2xl p-5 text-left transition hover:border-gold/50 disabled:opacity-60"
    >
      <span>
        <span className="block font-bold">{label}</span>
        <span className="text-sm text-white/50">{hint}</span>
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? "bg-gold" : "bg-white/15"}`}>
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-black transition-all ${checked ? "left-6" : "left-1"}`}
        />
      </span>
    </button>
  );
}

function SmallButton({
  children,
  danger,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { danger?: boolean }) {
  return (
    <button
      {...props}
      className={`rounded-full border px-3 py-1.5 text-xs font-bold transition disabled:opacity-40 ${
        danger
          ? "border-rose-500/40 text-rose-300 hover:bg-rose-500/15"
          : "border-white/15 text-white/80 hover:border-gold/60 hover:text-gold"
      }`}
    >
      {children}
    </button>
  );
}

function InlineForm({
  placeholder,
  button,
  disabled,
  onSubmit,
}: {
  placeholder: string;
  button: string;
  disabled?: boolean;
  onSubmit: (value: string) => void;
}) {
  const [value, setValue] = useState("");
  return (
    <form
      className="mt-4 flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!value.trim()) return;
        onSubmit(value);
        setValue("");
      }}
    >
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/50 px-4 py-2 outline-none focus:border-gold"
      />
      <button
        disabled={disabled || !value.trim()}
        className="rounded-full bg-gold px-5 py-2 font-bold text-black transition hover:bg-[#ffe08f] disabled:opacity-40"
      >
        {button}
      </button>
    </form>
  );
}

function AwardRow({
  award,
  first,
  last,
  disabled,
  onMove,
  onSave,
  onDelete,
}: {
  award: Award;
  first: boolean;
  last: boolean;
  disabled: boolean;
  onMove: (dir: -1 | 1) => void;
  onSave: (title: string, description: string) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(award.title);
  const [description, setDescription] = useState(award.description ?? "");

  if (editing) {
    return (
      <li className="space-y-2 py-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-label="Titre"
          className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 outline-none focus:border-gold"
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (facultative)"
          aria-label="Description"
          className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-sm outline-none focus:border-gold"
        />
        <div className="flex gap-2">
          <SmallButton
            disabled={disabled || !title.trim()}
            onClick={() => {
              onSave(title, description);
              setEditing(false);
            }}
          >
            Enregistrer
          </SmallButton>
          <SmallButton onClick={() => setEditing(false)}>Annuler</SmallButton>
        </div>
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <div className="flex flex-col">
        <button
          aria-label="Monter"
          disabled={first || disabled}
          onClick={() => onMove(-1)}
          className="text-white/50 hover:text-gold disabled:opacity-20"
        >
          ▲
        </button>
        <button
          aria-label="Descendre"
          disabled={last || disabled}
          onClick={() => onMove(1)}
          className="text-white/50 hover:text-gold disabled:opacity-20"
        >
          ▼
        </button>
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-bold">{award.title}</p>
        {award.description && <p className="truncate text-sm text-white/50">{award.description}</p>}
      </div>
      <div className="flex gap-1">
        <SmallButton disabled={disabled} onClick={() => setEditing(true)}>
          Modifier
        </SmallButton>
        <SmallButton danger disabled={disabled} onClick={onDelete}>
          Supprimer
        </SmallButton>
      </div>
    </li>
  );
}
