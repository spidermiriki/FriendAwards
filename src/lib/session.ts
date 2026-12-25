import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const VOTER_COOKIE = "fa_session";
const ADMIN_COOKIE = "fa_admin";
const VOTER_MAX_AGE = 60 * 60 * 24 * 30;
const ADMIN_MAX_AGE = 60 * 60 * 24 * 7;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET manquant ou trop court (voir .env.example).");
  return s;
}

function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge,
});

/* ---------- Voters ---------- */

/** Signed cookie "participantId.signature": the browser cannot forge another identity. */
export async function setSession(participantId: string) {
  (await cookies()).set(VOTER_COOKIE, `${participantId}.${sign(participantId)}`, cookieOptions(VOTER_MAX_AGE));
}

export async function clearSession() {
  (await cookies()).delete(VOTER_COOKIE);
}

/** The logged-in participant's id, or null. */
export async function getSessionId(): Promise<string | null> {
  const raw = (await cookies()).get(VOTER_COOKIE)?.value;
  if (!raw) return null;
  const dot = raw.lastIndexOf(".");
  if (dot < 0) return null;
  const id = raw.slice(0, dot);
  return safeEqual(raw.slice(dot + 1), sign(id)) ? id : null;
}

/* ---------- Admin ---------- */

function adminPassword() {
  const p = process.env.ADMIN_PASSWORD;
  if (!p || p.length < 8) throw new Error("ADMIN_PASSWORD manquant ou trop court (voir .env.example).");
  return p;
}

// Tied to the current password: changing ADMIN_PASSWORD logs every admin out.
const adminToken = () => sign(`admin|${createHash("sha256").update(adminPassword()).digest("hex")}`);

export function checkAdminPassword(given: string) {
  const hash = (s: string) => createHash("sha256").update(s).digest("hex");
  return safeEqual(hash(given), hash(adminPassword()));
}

export async function setAdminSession() {
  (await cookies()).set(ADMIN_COOKIE, adminToken(), cookieOptions(ADMIN_MAX_AGE));
}

export async function clearAdminSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const raw = (await cookies()).get(ADMIN_COOKIE)?.value;
  return !!raw && safeEqual(raw, adminToken());
}
