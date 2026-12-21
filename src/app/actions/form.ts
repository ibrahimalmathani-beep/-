import { DomainError } from "@/server/errors";
import { ERROR_MESSAGES } from "@/lib/error-messages";

export type FormState = { ok?: string; error?: string; at?: number } | null;

/** Run a server-action body; DomainErrors become an Arabic error message, everything else (incl. redirects) propagates. */
export async function run(fn: () => Promise<string | void>): Promise<FormState> {
  try {
    const ok = await fn();
    return { ok: ok ?? "تم الحفظ", at: Date.now() };
  } catch (e) {
    if (e instanceof DomainError) {
      const generic = ERROR_MESSAGES[e.code];
      const specific = e.message && e.message !== e.code && /[\u0600-\u06FF]/.test(e.message) ? e.message : null;
      return { error: specific ?? generic, at: Date.now() };
    }
    throw e;
  }
}

export const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
