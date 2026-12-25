import { getAwards, getParticipant, getParticipants, getSetting, hasVoted } from "@/lib/data";
import { getSessionId } from "@/lib/session";
import LoginPicker from "./LoginPicker";
import Ballot from "./Ballot";
import { logout } from "./actions";
import PhotoUploader from "./PhotoUploader";

export const metadata = { title: "Voter · FriendAwards 2026" };

export default async function VotePage() {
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

  const [voted, open] = await Promise.all([hasVoted(me.id), getSetting("voting_open", true)]);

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

  if (voted) {
    return (
      <Shell title="Tu as déjà voté" subtitle={`Merci ${me.name}. Rendez-vous le 31 pour la cérémonie 🍾`}>
        {userBar}
      </Shell>
    );
  }

  if (!open) {
    return (
      <Shell title="Les votes sont fermés" subtitle="Trop tard ! Place au spectacle.">
        {userBar}
      </Shell>
    );
  }

  const [awards, participants, allowSelf] = await Promise.all([
    getAwards(),
    getParticipants(),
    getSetting("allow_self_vote", false),
  ]);
  const nominees = allowSelf ? participants : participants.filter((p) => p.id !== me.id);

  return (
    <main className="flex flex-1 flex-col items-center px-4 py-10">
      <div className="mb-8">{userBar}</div>
      <Ballot awards={awards} nominees={nominees} />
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
