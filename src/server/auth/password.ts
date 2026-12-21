import bcrypt from "bcryptjs";
import { DomainError } from "../errors";

export const hashPassword = (p: string) => bcrypt.hash(p, 10);
export const verifyPassword = (p: string, hash: string) => bcrypt.compare(p, hash);

export function assertPasswordPolicy(p: string): void {
  if (typeof p !== "string" || p.length < 6) throw new DomainError("VALIDATION", "كلمة المرور 6 أحرف على الأقل");
}
