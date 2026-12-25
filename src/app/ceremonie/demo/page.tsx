import { getAwards, getParticipants, type Participant } from "@/lib/data";
import type { AwardResult } from "@/lib/results";
import Ceremony from "../Ceremony";

export const metadata = { title: "Répétition · FriendAwards 2026", robots: { index: false } };

/** Used only if the database cannot be reached. */
const FALLBACK: Participant[] = ["Rania", "Victor", "Homero"].map((name, i) => ({
  id: `demo-${i}`,
  name,
  photo_url: null,
}));

type AwardInfo = { id: string; title: string; description: string | null; position: number };

const FALLBACK_AWARDS: AwardInfo[] = [
  { id: "demo-a1", title: "Award de démonstration", description: "Les votes de cette répétition sont inventés.", position: 1 },
  { id: "demo-a2", title: "Deuxième award", description: null, position: 2 },
];

/** Deterministic pseudo-random number in [0, 1). */
function rand(a: number, b: number) {
  const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * The real awards and people (so their photos and award recordings play) with
 * made-up votes: nothing real is revealed. Like the real thing, everyone casts one
 * vote per award (never for themselves), so an award never has more votes than voters.
 * Each award favours a few people, so winners vary and the GOAT ranking has something to show.
 */
function fakeResult(people: Participant[], award: AwardInfo): AwardResult {
  const weight = people.map((_, i) => 0.2 + rand(i, award.position) ** 3 * 6);
  const votes = new Array<number>(people.length).fill(0);
  people.forEach((_, voter) => {
    const total = weight.reduce((s, w, i) => (i === voter ? s : s + w), 0);
    let r = rand(voter + 101, award.position * 7 + 3) * total;
    const pick = weight.findIndex((w, i) => i !== voter && (r -= w) < 0);
    if (pick >= 0) votes[pick]++;
  });
  const nominees = people
    .map((p, i) => ({ ...p, votes: votes[i] }))
    .filter((n) => n.votes > 0)
    .sort((a, b) => b.votes - a.votes);
  const top = nominees[0]?.votes ?? 0;
  return {
    id: award.id,
    position: award.position,
    title: award.title,
    description: award.description,
    nominees,
    winners: nominees.filter((n) => n.votes === top && top > 0),
    totalVotes: nominees.reduce((sum, n) => sum + n.votes, 0),
  };
}

export default async function DemoPage({ searchParams }: PageProps<"/ceremonie/demo">) {
  const [{ etape }, people, awards] = await Promise.all([
    searchParams,
    getParticipants().catch(() => FALLBACK),
    getAwards().catch(() => FALLBACK_AWARDS),
  ]);
  const results = (awards.length ? awards : FALLBACK_AWARDS).map((a) => fakeResult(people, a));
  return <Ceremony participants={people} voters={people} results={results} startAt={Number(etape) || 0} />;
}
