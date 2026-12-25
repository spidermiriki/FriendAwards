import "server-only";
import { db } from "./supabase";
import { ABSTAIN } from "./ballot";

export type Participant = { id: string; name: string; photo_url: string | null };
export type Award = { id: string; title: string; description: string | null; position: number };

export async function getParticipants(): Promise<Participant[]> {
  const { data, error } = await db().from("participants").select("id, name, photo_url").order("name");
  if (error) throw error;
  return data;
}

export async function getParticipant(id: string): Promise<Participant | null> {
  const { data, error } = await db().from("participants").select("id, name, photo_url").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function getAwards(): Promise<Award[]> {
  const { data, error } = await db().from("awards").select("id, title, description, position").order("position");
  if (error) throw error;
  return data;
}

/** Someone's current ballot: awardId -> nomineeId or ABSTAIN (empty if they have not voted yet). */
export async function getMyVotes(voterId: string): Promise<Record<string, string>> {
  const { data, error } = await db().from("votes").select("award_id, nominee_id").eq("voter_id", voterId);
  if (error) throw error;
  return Object.fromEntries(data.map((v) => [v.award_id, v.nominee_id ?? ABSTAIN]));
}

/** nominee_id is null when the voter abstained on that award. */
export type VoteRow = { voter_id: string; award_id: string; nominee_id: string | null };

export async function getAllVotes(): Promise<VoteRow[]> {
  const { data, error } = await db().from("votes").select("voter_id, award_id, nominee_id");
  if (error) throw error;
  return data;
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const { data, error } = await db().from("settings").select("value").eq("key", key).maybeSingle();
  if (error) throw error;
  return (data?.value as T) ?? fallback;
}
