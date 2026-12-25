"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase";
import { checkAdminPassword, clearAdminSession, isAdmin, setAdminSession } from "@/lib/session";

export type AdminResult = { ok: true; pin?: string } | { ok: false; error: string };

const fail = (error: string): AdminResult => ({ ok: false, error });

async function guard(): Promise<AdminResult | null> {
  return (await isAdmin()) ? null : fail("Session admin expirée, reconnecte-toi.");
}

function done(extra: { pin?: string } = {}): AdminResult {
  revalidatePath("/admin");
  revalidatePath("/vote");
  return { ok: true, ...extra };
}

const newPin = () => randomInt(0, 10000).toString().padStart(4, "0");

/* ---------- Session ---------- */

export async function adminLogin(password: string): Promise<AdminResult> {
  if (!checkAdminPassword(password)) {
    await new Promise((r) => setTimeout(r, 1000)); // slows down guessing
    return fail("Mauvais mot de passe.");
  }
  await setAdminSession();
  return done();
}

export async function adminLogout() {
  await clearAdminSession();
  revalidatePath("/admin");
}

/* ---------- Votes & settings ---------- */

export async function resetVotes(participantId: string): Promise<AdminResult> {
  const denied = await guard();
  if (denied) return denied;
  const { error } = await db().from("votes").delete().eq("voter_id", participantId);
  return error ? fail("Impossible de réinitialiser ce vote.") : done();
}

export async function setSetting(key: "voting_open" | "allow_self_vote", value: boolean): Promise<AdminResult> {
  const denied = await guard();
  if (denied) return denied;
  const { error } = await db().from("settings").upsert({ key, value });
  return error ? fail("Impossible d'enregistrer le réglage.") : done();
}

/* ---------- Participants ---------- */

async function applyPin(participantId: string, pin: string) {
  const { data, error } = await db().from("participants").select("name").eq("id", participantId).single();
  if (error) return error;
  return (await db().rpc("set_pin", { p_name: data.name, p_pin: pin })).error;
}

export async function regeneratePin(participantId: string): Promise<AdminResult> {
  const denied = await guard();
  if (denied) return denied;
  const pin = newPin();
  return (await applyPin(participantId, pin)) ? fail("Impossible de changer le PIN.") : done({ pin });
}

export async function addParticipant(rawName: string): Promise<AdminResult> {
  const denied = await guard();
  if (denied) return denied;
  const name = rawName.trim();
  if (!name || name.length > 40) return fail("Nom invalide.");

  // Inserted with an empty hash, then the PIN is set with bcrypt by set_pin().
  const { data, error } = await db().from("participants").insert({ name, pin_hash: "" }).select("id").single();
  if (error) return fail(error.code === "23505" ? `${name} existe déjà.` : "Impossible d'ajouter ce participant.");

  const pin = newPin();
  if (await applyPin(data.id, pin)) {
    await db().from("participants").delete().eq("id", data.id);
    return fail("Impossible de créer le PIN.");
  }
  return done({ pin });
}

export async function removeParticipant(participantId: string): Promise<AdminResult> {
  const denied = await guard();
  if (denied) return denied;
  const { error } = await db().from("participants").delete().eq("id", participantId);
  return error ? fail("Impossible de supprimer ce participant.") : done();
}

/* ---------- Awards ---------- */

export async function saveAward(input: { id?: string; title: string; description: string }): Promise<AdminResult> {
  const denied = await guard();
  if (denied) return denied;
  const title = input.title.trim();
  const description = input.description.trim() || null;
  if (!title || title.length > 80) return fail("Titre invalide.");

  if (input.id) {
    const { error } = await db().from("awards").update({ title, description }).eq("id", input.id);
    return error ? fail("Impossible de modifier cet award.") : done();
  }

  const { data: last } = await db()
    .from("awards")
    .select("position")
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await db()
    .from("awards")
    .insert({ title, description, position: (last?.position ?? 0) + 1 });
  return error ? fail("Impossible d'ajouter cet award.") : done();
}

export async function removeAward(awardId: string): Promise<AdminResult> {
  const denied = await guard();
  if (denied) return denied;
  const { error } = await db().from("awards").delete().eq("id", awardId);
  return error ? fail("Impossible de supprimer cet award.") : done();
}

/** Swaps an award with its neighbour in the ceremony order. */
export async function moveAward(awardId: string, direction: -1 | 1): Promise<AdminResult> {
  const denied = await guard();
  if (denied) return denied;
  const { data: awards, error } = await db().from("awards").select("id, position").order("position");
  if (error) return fail("Impossible de déplacer cet award.");

  const i = awards.findIndex((a) => a.id === awardId);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= awards.length) return done();

  // Renumber everything 1..n with the two swapped, so equal positions can't stick.
  [awards[i], awards[j]] = [awards[j], awards[i]];
  const results = await Promise.all(
    awards.map((a, k) => db().from("awards").update({ position: k + 1 }).eq("id", a.id)),
  );
  return results.some((r) => r.error) ? fail("Impossible de déplacer cet award.") : done();
}
