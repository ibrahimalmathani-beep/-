"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_DAYS, getActorFromToken, login, logout } from "@/server/auth/session";
import { changeOwnPassword } from "@/server/services/users";
import { DomainError } from "@/server/errors";
import { run, str, type FormState } from "./form";

const secure = () => process.env.SESSION_SECURE !== "false" && process.env.NODE_ENV === "production";

export async function loginAction(_: FormState, f: FormData): Promise<FormState> {
  let dest = "/home";
  const res = await run(async () => {
    const { token, user } = await login(str(f, "phone"), String(f.get("password") ?? ""));
    (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: secure(), path: "/", maxAge: SESSION_DAYS * 86400 });
    if (user.mustChangePassword) dest = "/change-password";
  });
  if (res?.error) return res;
  redirect(dest);
}

export async function logoutAction(): Promise<void> {
  const jar = await cookies();
  const t = jar.get(SESSION_COOKIE)?.value;
  if (t) await logout(t);
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}

export async function changePasswordAction(_: FormState, f: FormData): Promise<FormState> {
  const res = await run(async () => {
    const actor = await getActorFromToken((await cookies()).get(SESSION_COOKIE)?.value);
    if (!actor) throw new DomainError("INVALID_CREDENTIALS");
    const next = String(f.get("next") ?? "");
    if (next !== String(f.get("confirm") ?? "")) throw new DomainError("VALIDATION", "كلمتا المرور غير متطابقتين");
    await changeOwnPassword(actor.id, String(f.get("current") ?? ""), next);
  });
  if (res?.error) return res;
  redirect("/home");
}
