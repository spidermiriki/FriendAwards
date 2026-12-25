import Link from "next/link";
import { isAdmin } from "@/lib/session";
import { getCeremonyData } from "@/lib/results";
import Ceremony from "./Ceremony";

export const metadata = { title: "La cérémonie · FriendAwards 2026", robots: { index: false } };

export default async function CeremonyPage({ searchParams }: PageProps<"/ceremonie">) {
  // The ceremony reveals the results: presenter only.
  if (!(await isAdmin())) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 text-center">
        <h1 className="font-display text-4xl font-black text-foil">Patience…</h1>
        <p className="text-white/70">La cérémonie se lance depuis la régie.</p>
        <Link href="/admin" className="rounded-full bg-gold px-6 py-3 font-bold text-black">
          Aller à la régie
        </Link>
      </main>
    );
  }

  const [{ participants, voters, results }, { etape }] = await Promise.all([getCeremonyData(), searchParams]);
  return <Ceremony participants={participants} voters={voters} results={results} startAt={Number(etape) || 0} />;
}
