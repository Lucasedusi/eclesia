import "server-only";

import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { after } from "next/server";
import { headers } from "next/headers";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { recoveryOrigin } from "@/lib/email/auth-email";

// This per-instance guard supplements Supabase's shared account and project limits.
const attempts = new Map<string, { count: number; until: number }>();
function allowRequest(ip: string) {
  const key = createHash("sha256").update(ip).digest("hex");
  const now = Date.now();
  const entry = attempts.get(key);
  if (entry && entry.until > now) {
    if (entry.count >= 8) return false;
    entry.count++;
    return true;
  }
  if (attempts.size >= 4096) {
    for (const [id, value] of attempts) if (value.until <= now) attempts.delete(id);
    if (attempts.size >= 4096) return false;
  }
  attempts.set(key, { count: 1, until: now + 5 * 60_000 });
  return true;
}

async function requestLink(email: string, useHook: boolean) {
  try {
    const origin = recoveryOrigin();
    // Hash verification works across devices. The legacy PKCE flow needs SSR cookies.
    const client = useHook
      ? createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        })
      : await createClient();
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: origin + (useHook ? "/auth/callback" : "/auth/callback?next=/redefinir-senha"),
    });
    if (error) {
      const reason = error.status === 429 ? "RATE_LIMITED" : "AUTH_REJECTED";
      console.error("[auth-email]", { stage: "recovery", reason });
    }
  } catch {
    console.error("[auth-email]", { stage: "recovery", reason: "REQUEST_FAILED" });
  }
}

export async function requestPasswordRecovery(email: string) {
  const requestHeaders = await headers();
  const ip = requestHeaders.get("x-vercel-forwarded-for")?.split(",")[0].trim()
    ?? requestHeaders.get("x-forwarded-for")?.split(",")[0].trim();
  if (ip && isIP(ip) && !allowRequest(ip)) return;
  if (process.env.SEND_EMAIL_HOOK_SECRET) {
    // Do not reveal whether an account exists through the provider's response time.
    after(() => requestLink(email, true));
    return;
  }
  await requestLink(email, false);
}
