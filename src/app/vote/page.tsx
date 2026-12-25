import { getAwards, getMyVotes, getParticipant, getParticipants, getSetting } from "@/lib/data";
import { ABSTAIN } from "@/lib/ballot";
import { getSessionId } from "@/lib/session";
import LoginPicker from "./LoginPicker";
import Ballot from "./Ballot";
import { logout } from "./actions";
import PhotoUploader from "./PhotoUploader";

export const metadata = { title: "Voter · FriendAwards 2026" };

export default async function VotePage({ searchParams }: PageProps<"/vote">) {
  const sessionId = await getSessionId();
  const me = sessionId ? await getParticipant(sessionId) : null;

  if (!me) {
    const participants = await getParticipants();
    return (
      <Shell title="Qui es-tu ?" subtitle="Clique sur ton nom, puis entre ton code secret.">
        <LoginPicker participants={participants} />
      </Shell>
    );
  }

  const [myVotes, open, awards, participants, allowSelf, { modifier }] = await Promise.all([
    getMyVotes(me.id),
    getSetting("voting_open", true),
    getAwards(),
    getParticipants(),
    getSetting("allow_self_vote", false),
    searchParams,
  ]);
  const nominees = allowSelf ? participants : participants.filter((p) => p.id !== me.id);
  // Keep only the votes that still fit the ballot (e.g. not a self-vote once that is forbidden).
  const nomineeIds = new Set([...nominees.map((n) => n.id), ABSTAIN]);
  const current = Object.fromEntries(
    awards.filter((a) => nomineeIds.has(myVotes[a.id])).map((a) => [a.id, myVotes[a.id]]),
  );
  const voted = Object.keys(myVotes).length > 0;
  const missing = awards.filter((a) => !current[a.id]);

  // Who is logged in, their photo and a clear way out, on every logged-in screen.
  const userBar = (
    <div className="flex flex-col items-center gap-3">
      <p className="text-sm text-white/60">
        Connecté en tant que <strong className="text-gold">{me.name}</strong>
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <PhotoUploader name={me.name} photoUrl={me.photo_url} />
        <form action={logout}>
          <button className="glass rounded-full px-4 py-2.5 text-sm transition hover:border-rose-400/60 hover:text-rose-200">
            ⏻ Se déconnecter
          </button>
        </form>
      </div>
    </div>
  );

  if (!open) {
    return (
      <Shell title="Les votes sont fermés" subtitle="Trop tard ! Place au spectacle.">
        {userBar}
      </Shell>
    );
  }

  // Ballot complete: thank them, and let them change their mind while voting is open.
  if (voted && missing.length === 0 && modifier === undefined) {
    return (
      <Shell title="Tu as déjà voté" subtitle={`Merci ${me.name}. Rendez-vous le 31 pour la cérémonie 🍾`}>
        <a
          href="/vote?modifier"
          className="glass rounded-full px-6 py-3 font-bold text-gold transition hover:border-gold/60"
        >
          ✏️ Modifier mes votes
        </a>
        {userBar}
      </Shell>
    );
  }

  // Someone who voted before new awards were added starts on the first one they missed.
  const firstMissing = awards.findIndex((a) => !current[a.id]);
  const startStep = voted ? (firstMissing === -1 ? awards.length : firstMissing) : 0;

  return (
    <main className="flex flex-1 flex-col items-center px-4 py-10">
      <div className="mb-8">{userBar}</div>
      {voted && missing.length > 0 && (
        <p className="glass mb-8 max-w-3xl rounded-2xl border-gold/50! px-5 py-3 text-center text-sm">
          {missing.length === 1
            ? "Un nouvel award est arrivé depuis ton vote : il te reste juste celui-là."
            : `${missing.length} nouveaux awards sont arrivés depuis ton vote : il te reste juste ceux-là.`}{" "}
          Tes anciens votes sont gardés et tu peux encore les changer.
        </p>
      )}
      <Ballot
        awards={awards}
        nominees={nominees}
        initialChoices={current}
        startStep={startStep}
        editing={voted}
      />
    </main>
  );
}

function Shell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 px-4 py-12 text-center">
      <div className="space-y-3">
        <h1 className="font-display text-4xl font-black text-foil sm:text-6xl">{title}</h1>
        <p className="text-white/70">{subtitle}</p>
      </div>
      {children}
    </main>
  );
}
