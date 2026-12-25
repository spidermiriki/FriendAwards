import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
      <p className="text-sm uppercase tracking-[0.5em] text-gold/80">Nouvel An 2026</p>
      <h1 className="font-display text-5xl font-black leading-tight text-foil sm:text-7xl">
        FriendAwards
      </h1>
      <p className="max-w-md text-lg text-white/70">
        Une voix par personne, une seule chance. Prépare tes rancunes.
      </p>
      <Link
        href="/vote"
        className="mt-4 rounded-full bg-gold px-10 py-4 text-lg font-bold text-black shadow-[0_0_60px_-10px_rgba(243,201,105,0.9)] transition hover:scale-105 hover:bg-[#ffe08f]"
      >
        Voter
      </Link>
    </main>
  );
}
