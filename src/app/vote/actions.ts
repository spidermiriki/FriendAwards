"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase";
import { clearSession, getSessionId, setSession } from "@/lib/session";
import { getAwards, getParticipants, getSetting, hasVoted } from "@/lib/data";

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function login(participantId: string, pin: string): Promise<ActionResult> {
  if (!/^\d{4}$/.test(pin)) return { ok: false, error: "Le code fait 4 chiffres." };

  const { data, error } = await db().rpc("login_attempt", { p_participant: participantId, p_pin: pin });
  if (error) return { ok: false, error: "Erreur serveur, réessaie." };
  if (data === "locked") return { ok: false, error: "Trop d'essais. Réessaie dans 10 minutes." };
  if (data !== "ok") return { ok: false, error: "Mauvais code. Tu essaies de voter pour quelqu'un d'autre ? 👀" };

  await setSession(participantId);
  revalidatePath("/vote");
  return { ok: true };
}

export async function logout() {
  await clearSession();
  revalidatePath("/vote");
}

/** choices: awardId -> nomineeId. The whole ballot is inserted in one statement. */
export async function submitBallot(choices: Record<string, string>): Promise<ActionResult> {
  const voterId = await getSessionId();
  if (!voterId) return { ok: false, error: "Session expirée, reconnecte-toi." };

  if (!(await getSetting("voting_open", true))) return { ok: false, error: "Les votes sont fermés." };
  if (await hasVoted(voterId)) return { ok: false, error: "Tu as déjà voté." };

  const [awards, participants, allowSelf] = await Promise.all([
    getAwards(),
    getParticipants(),
    getSetting("allow_self_vote", false),
  ]);
  const validIds = new Set(participants.map((p) => p.id));

  const rows = [];
  for (const award of awards) {
    const nominee = choices[award.id];
    if (!nominee || !validIds.has(nominee)) {
      return { ok: false, error: `Il manque ton choix pour « ${award.title} ».` };
    }
    if (!allowSelf && nominee === voterId) {
      return { ok: false, error: "Voter pour soi-même, c'est interdit." };
    }
    rows.push({ voter_id: voterId, award_id: award.id, nominee_id: nominee });
  }

  const { error } = await db().from("votes").insert(rows);
  if (error) {
    // 23505 = unique violation: a ballot already exists (double submit).
    if (error.code === "23505") return { ok: false, error: "Tu as déjà voté." };
    return { ok: false, error: "Erreur serveur, réessaie." };
  }

  revalidatePath("/vote");
  return { ok: true };
}
