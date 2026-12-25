import type { AwardResult } from "@/lib/results";
import Ceremony from "../Ceremony";

export const metadata = { title: "Répétition · FriendAwards 2026", robots: { index: false } };

/** Rehearsal with fake results: same show, no database, nothing real revealed. */
const people = ["Rania", "Victor", "Homero", "Inès", "Karim"].map((name, i) => ({
  id: `demo-${i}`,
  name,
  photo_url: null,
}));

const award = (position: number, title: string, description: string, votes: number[]): AwardResult => {
  const nominees = people
    .map((p, i) => ({ ...p, votes: votes[i] ?? 0 }))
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
    totalVotes: votes.reduce((a, b) => a + b, 0),
  };
};

const results = [
  award(1, "Le plus gros alcoolo", "Celui ou celle qui ne refuse jamais un dernier verre.", [1, 3, 0, 1, 0]),
  award(2, "Le plus gros baiseur", "Pas besoin d'explications.", [2, 0, 2, 1, 0]),
];

export default async function DemoPage({ searchParams }: PageProps<"/ceremonie/demo">) {
  const { etape } = await searchParams;
  return <Ceremony voters={people} results={results} startAt={Number(etape) || 0} />;
}
