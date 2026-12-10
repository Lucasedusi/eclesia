import "server-only";

import { cookies } from "next/headers";
import type { createClient } from "@/lib/supabase/server";
import { ACTIVITY_COOKIE, sessionWindow } from "./session-window";

export async function activeSession(client: Awaited<ReturnType<typeof createClient>>) {
  const { data, error } = await client.auth.getClaims();
  if (error || !data?.claims) return null;
  return sessionWindow(data.claims, (await cookies()).get(ACTIVITY_COOKIE)?.value);
}
