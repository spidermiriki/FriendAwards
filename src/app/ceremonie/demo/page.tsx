import { getParticipants, type Participant } from "@/lib/data";
import type { AwardResult } from "@/lib/results";
import Ceremony from "../Ceremony";

export const metadata = { title: "Répétition · FriendAwards 2026", robots: { index: false } };

/** Used only if the database cannot be reached. */
const FALLBACK: Participant[] = ["Rania", "Victor", "Homero"].map((name, i) => ({
  id: `demo-${i}`,
  name,
  photo_url: null,
}));

/** Fake votes over the real people (so their photos show), nothing real revealed. */
function award(people: Participant[], position: number, title: string, description: string): AwardResult {
  const nominees = people
    .map((p, i) => ({ ...p, votes: (i + position) % people.length })) // a different winner each award
    .filter((n) => n.votes > 0)
    .sort((a, b) => b.votes - a.votes);
  const top = nominees[0]?.votes ?? 0;
  return {
    id: `award-${position}`,
    position,
    title,
    description,
    nominees,
    winners: nominees.filter((n) => n.votes === top && top > 0),
    totalVotes: nominees.reduce((sum, n) => sum + n.votes, 0),
  };
}

export default async function DemoPage({ searchParams }: PageProps<"/ceremonie/demo">) {
  const [{ etape }, people] = await Promise.all([searchParams, getParticipants().catch(() => FALLBACK)]);
  const results = [
    award(people, 1, "Award de démonstration", "Les votes de cette répétition sont inventés."),
    award(people, 2, "Deuxième award", "Pour vérifier les photos, la voix et le tambour."),
  ];
  return <Ceremony voters={people} results={results} startAt={Number(etape) || 0} />;
}
