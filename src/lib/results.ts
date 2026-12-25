import "server-only";
import { getAllVotes, getAwards, getParticipants, type Participant } from "./data";

export type Nominee = Participant & { votes: number };

export type AwardResult = {
  id: string;
  position: number;
  title: string;
  description: string | null;
  /** Everyone who got at least one vote, most votes first. */
  nominees: Nominee[];
  /** Top of the ranking; several people on a tie. Empty if nobody voted. */
  winners: Nominee[];
  totalVotes: number;
};

export async function getCeremonyData() {
  const [participants, awards, votes] = await Promise.all([getParticipants(), getAwards(), getAllVotes()]);

  const voterIds = new Set(votes.map((v) => v.voter_id));
  const voters = participants.filter((p) => voterIds.has(p.id));

  const results: AwardResult[] = awards.map((award) => {
    const counts = new Map<string, number>();
    for (const v of votes) {
      // Abstentions (no nominee) give nobody a point.
      if (v.award_id === award.id && v.nominee_id) counts.set(v.nominee_id, (counts.get(v.nominee_id) ?? 0) + 1);
    }
    const nominees = participants
      .map((p) => ({ ...p, votes: counts.get(p.id) ?? 0 }))
      .filter((n) => n.votes > 0)
      .sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name));
    const top = nominees[0]?.votes ?? 0;
    return {
      id: award.id,
      position: award.position,
      title: award.title,
      description: award.description,
      nominees,
      winners: nominees.filter((n) => n.votes === top && top > 0),
      totalVotes: [...counts.values()].reduce((a, b) => a + b, 0),
    };
  });

  return { participants, voters, results };
}
