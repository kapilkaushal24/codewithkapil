import "server-only";
import { createHmac, pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";

const ITERATIONS = 210_000;
export const SESSION_COOKIE = "cwk.admin";
export const SESSION_DAYS = 14;

export function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(password, salt, ITERATIONS, 32, "sha256");
  return `pbkdf2$${ITERATIONS}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export function verifyPassword(password: string, stored: string) {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const expected = Buffer.from(parts[3], "base64");
  const actual = pbkdf2Sync(password, Buffer.from(parts[2], "base64"), Number(parts[1]), expected.length, "sha256");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export interface Session { uid: number; email: string; exp: number }

const sign = (data: string, secret: string) => createHmac("sha256", secret).update(data).digest("base64url");

/** A signed, tamper-proof session value: base64url(json).signature */
export function createSession(user: { id: number; email: string }, secret: string) {
  const payload = Buffer.from(JSON.stringify({ uid: user.id, email: user.email, exp: Date.now() + SESSION_DAYS * 864e5 })).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

export function readSession(value: string | undefined | null, secret: string): Session | null {
  if (!value) return null;
  const [payload, sig] = value.split(".");
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload, secret));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const s = JSON.parse(Buffer.from(payload, "base64url").toString()) as Session;
    return s.exp > Date.now() ? s : null;
  } catch {
    return null;
  }
}

/** The session secret: SESSION_SECRET if set, otherwise a random one stored in the database on first run. */
export async function sessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const { ready } = await import("./db");
  return ready();
}
