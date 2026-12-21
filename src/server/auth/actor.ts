import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, getActorFromToken, type SessionActor } from "./session";

/** Current signed-in actor for server components/actions; redirects to /login when absent. */
export async function getActor(opts: { allowPasswordChange?: boolean } = {}): Promise<SessionActor> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const actor = await getActorFromToken(token);
  if (!actor) redirect("/login");
  if (actor.mustChangePassword && !opts.allowPasswordChange) redirect("/change-password");
  return actor;
}
