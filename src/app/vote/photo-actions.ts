"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase";
import { getSessionId } from "@/lib/session";

export type PhotoResult = { ok: true; url: string | null } | { ok: false; error: string };

const BUCKET = "photos";
const TYPES: Record<string, string> = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" };
const MAX_BYTES = 1024 * 1024;

/** Deletes every stored photo of a participant except `keep`. */
async function cleanUp(participantId: string, keep?: string) {
  const { data } = await db().storage.from(BUCKET).list(participantId);
  const old = (data ?? []).map((f) => `${participantId}/${f.name}`).filter((p) => p !== keep);
  if (old.length) await db().storage.from(BUCKET).remove(old);
}

/** The logged-in voter sets their own profile photo (already cut out in the browser). */
export async function uploadPhoto(form: FormData): Promise<PhotoResult> {
  const id = await getSessionId();
  if (!id) return { ok: false, error: "Session expirée, reconnecte-toi." };

  const file = form.get("photo");
  if (!(file instanceof File)) return { ok: false, error: "Aucune photo reçue." };
  const ext = TYPES[file.type];
  if (!ext) return { ok: false, error: "Format non accepté." };
  if (file.size > MAX_BYTES) return { ok: false, error: "Photo trop lourde (1 Mo maximum)." };

  const path = `${id}/${Date.now()}.${ext}`;
  const { error } = await db().storage.from(BUCKET).upload(path, file, { contentType: file.type });
  if (error) return { ok: false, error: "Impossible d'enregistrer la photo." };

  const url = db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  const { error: dbError } = await db().from("participants").update({ photo_url: url }).eq("id", id);
  if (dbError) return { ok: false, error: "Impossible d'enregistrer la photo." };

  await cleanUp(id, path);
  revalidatePath("/vote");
  return { ok: true, url };
}

export async function removePhoto(): Promise<PhotoResult> {
  const id = await getSessionId();
  if (!id) return { ok: false, error: "Session expirée, reconnecte-toi." };
  const { error } = await db().from("participants").update({ photo_url: null }).eq("id", id);
  if (error) return { ok: false, error: "Impossible de retirer la photo." };
  await cleanUp(id);
  revalidatePath("/vote");
  return { ok: true, url: null };
}
