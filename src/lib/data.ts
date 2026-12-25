import "server-only";
import { db } from "./supabase";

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

export async function hasVoted(voterId: string): Promise<boolean> {
  const { count, error } = await db()
    .from("votes")
    .select("id", { count: "exact", head: true })
    .eq("voter_id", voterId);
  if (error) throw error;
  return (count ?? 0) > 0;
}

export type VoteRow = { voter_id: string; award_id: string; nominee_id: string };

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
