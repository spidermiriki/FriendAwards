import { getAllVotes, getAwards, getParticipants, getSetting } from "@/lib/data";
import { isAdmin } from "@/lib/session";
import AdminLogin from "./AdminLogin";
import AdminDashboard, { type Tally } from "./AdminDashboard";

export const metadata = { title: "Régie · FriendAwards 2026", robots: { index: false } };

export default async function AdminPage() {
  if (!(await isAdmin())) return <AdminLogin />;

  const [participants, awards, votes, votingOpen, allowSelfVote] = await Promise.all([
    getParticipants(),
    getAwards(),
    getAllVotes(),
    getSetting("voting_open", true),
    getSetting("allow_self_vote", false),
  ]);

  const voters = new Set(votes.map((v) => v.voter_id));

  // Results per award, most votes first.
  const tallies: Tally[] = awards.map((award) => {
    const counts = new Map<string, number>();
    for (const v of votes) if (v.award_id === award.id) counts.set(v.nominee_id, (counts.get(v.nominee_id) ?? 0) + 1);
    return {
      awardId: award.id,
      rows: [...counts.entries()]
        .map(([id, count]) => ({ name: participants.find((p) => p.id === id)?.name ?? "?", count }))
        .sort((a, b) => b.count - a.count),
    };
  });

  return (
    <AdminDashboard
      participants={participants.map((p) => ({ ...p, voted: voters.has(p.id) }))}
      awards={awards}
      tallies={tallies}
      settings={{ votingOpen, allowSelfVote }}
    />
  );
}
