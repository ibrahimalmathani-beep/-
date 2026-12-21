import { createHash, randomBytes } from "node:crypto";
import type { User } from "@prisma/client";
import { prisma } from "../db";
import { DomainError } from "../errors";
import { normalizePhone } from "@/lib/digits";
import { verifyPassword } from "./password";
import type { Actor, Permission } from "../permissions";

export const SESSION_COOKIE = "sahab_session";
export const SESSION_DAYS = 30;

const sha = (t: string) => createHash("sha256").update(t).digest("hex");

/** Brute-force guard, per phone number: MAX_FAILS wrong passwords within WINDOW lock that number for WINDOW.
 *  In memory: the web app runs as one process; a restart clears it. */
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60_000;
const attempts = new Map<string, { fails: number; firstAt: number; lockedUntil: number }>();

export function resetLoginThrottle(): void {
  attempts.clear();
}

export async function login(phone: string, password: string, now = Date.now()): Promise<{ token: string; user: User }> {
  const p = normalizePhone(phone);
  const key = p ?? phone.trim();
  const a = attempts.get(key);
  if (a && a.lockedUntil > now) throw new DomainError("TOO_MANY_ATTEMPTS");
  const user = p ? await prisma.user.findUnique({ where: { phone: p } }) : null;
  if (!user || !user.active || !(await verifyPassword(password, user.passwordHash))) {
    const cur = a && now - a.firstAt < WINDOW_MS && a.lockedUntil <= now ? a : { fails: 0, firstAt: now, lockedUntil: 0 };
    cur.fails += 1;
    if (cur.fails >= MAX_FAILS) cur.lockedUntil = now + WINDOW_MS;
    attempts.set(key, cur);
    throw new DomainError("INVALID_CREDENTIALS");
  }
  attempts.delete(key);
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: { tokenHash: sha(token), userId: user.id, expiresAt: new Date(Date.now() + SESSION_DAYS * 86_400_000) },
  });
  return { token, user };
}

export async function logout(token: string): Promise<void> {
  await prisma.session.deleteMany({ where: { tokenHash: sha(token) } });
}

export type SessionActor = Actor & { mustChangePassword: boolean; roleLabel: User["roleLabel"] };

export async function getActorFromToken(token: string | undefined): Promise<SessionActor | null> {
  if (!token) return null;
  const s = await prisma.session.findUnique({ where: { tokenHash: sha(token) }, include: { user: true } });
  if (!s || s.expiresAt < new Date() || !s.user.active) return null;
  return {
    id: s.user.id,
    name: s.user.name,
    permissions: s.user.permissions as Permission[],
    mustChangePassword: s.user.mustChangePassword,
    roleLabel: s.user.roleLabel,
  };
}
